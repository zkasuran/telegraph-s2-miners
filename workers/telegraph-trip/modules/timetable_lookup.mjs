// MIT. Official timetable context, independently implemented; never booking inference.
import {MBTA} from './mbta_reference.mjs';

const SOURCE = 'https://api-v3.mbta.com/schedules';
const TTL = 60000;
const BACKOFF = 15000;
const memo = new Map();
const pending = new Map();
const localParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: MBTA.agency_timezone, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', hourCycle: 'h23'
});
const FORMAT = 'MBTA route=<route-id> trip=<trip-id> stop=<stop-id> departure=<ISO8601-with-offset>';

// Explicit instants only. Never interpret an ambiguous local wall time as UTC.
export function instant(value) {
  if (typeof value !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(Z|[+-]\d{2}:\d{2})$/.exec(value);
  if (!m) return null;
  const [year, month, day, hour, minute, second] = m.slice(1, 7).map(Number);
  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31 ||
      hour > 23 || minute > 59 || second > 59) return null;
  const wall = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  if (wall.getUTCFullYear() !== year || wall.getUTCMonth() !== month - 1 || wall.getUTCDate() !== day) return null;
  let offset = 0;
  if (m[7] !== 'Z') {
    const oh = Number(m[7].slice(1, 3)), om = Number(m[7].slice(4));
    if (oh > 14 || om > 59 || (oh === 14 && om !== 0) || m[7] === '-00:00') return null;
    offset = (m[7][0] === '-' ? -1 : 1) * (oh * 60 + om) * 60000;
  }
  return wall.getTime() - offset;
}

export function parseReference(subject) {
  if (!/^\s*MBTA\b/i.test(subject)) return null;
  const fields = {};
  const tokens = subject.trim().split(/\s+/).slice(1);
  for (const token of tokens) {
    const m = /^(route|trip|stop|departure)=(.+)$/.exec(token);
    if (!m || Object.hasOwn(fields, m[1])) return {error: 'invalid_reference', expected_reference: FORMAT};
    fields[m[1]] = m[2];
  }
  if (Object.keys(fields).length !== 4 ||
      !['route', 'trip', 'stop'].every(k => /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(fields[k]))) {
    return {error: 'invalid_reference', expected_reference: FORMAT};
  }
  const epoch = instant(fields.departure);
  if (epoch === null) return {error: 'departure_requires_valid_explicit_offset', expected_reference: FORMAT};
  return {...fields, epoch};
}

export function serviceDates(epoch) {
  const parts = Object.fromEntries(localParts.formatToParts(new Date(epoch)).map(p => [p.type, p.value]));
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  const previous = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)) - 86400000)
    .toISOString().slice(0, 10);
  // Published MBTA rule: trips starting midnight–03:00 belong to the previous day.
  // Query both possible days if necessary: stop time alone is not a trip start time.
  return Number(parts.hour) < 3 ? [previous, date] : [date, previous];
}

const usable = entry => entry && Number.isFinite(entry.at) && Date.now() >= entry.at &&
  Date.now() - entry.at < (entry.error ? BACKOFF : TTL) &&
  (entry.error || (Array.isArray(entry.body?.data) && entry.body.data.length <= 100));

function remember(key, entry) {
  if (memo.size >= 128 && !memo.has(key)) memo.delete(memo.keys().next().value);
  memo.set(key, entry);
}

async function retrieve(url, fetcher, cache) {
  if (usable(memo.get(url))) return memo.get(url);
  if (pending.has(url)) return pending.get(url);
  const operation = (async () => {
    if (cache) {
      try {
        const hit = await cache.match(new Request(url));
        const entry = hit && await hit.json();
        if (usable(entry)) { remember(url, entry); return entry; }
      } catch { /* The Cache API is optional; no KV binding exists. */ }
    }
    let entry;
    try {
      const response = await fetcher(url, {headers: {
        'User-Agent': 'zkasuran-transit/18.0 (Telegraph; bounded official timetable context)',
        'Accept': 'application/vnd.api+json'
      }, signal: AbortSignal.timeout(1400)});
      if (!response.ok) throw new Error('schedule_http_' + response.status);
      const body = await response.json();
      if (!Array.isArray(body.data) || body.data.length > 100 ||
          (body.included !== undefined && !Array.isArray(body.included))) throw new Error('schedule_shape');
      entry = {body, at: Date.now(), fetched_at: new Date(Date.now()).toISOString()};
    } catch (exc) {
      entry = {at: Date.now(), error: exc.name === 'TimeoutError' ? 'schedule_timeout' :
        (/^schedule_/.test(exc.message) ? exc.message : 'schedule_unavailable')};
    }
    remember(url, entry);
    if (cache) {
      try {
        // This is caches.default, never Workers KV; reads never renew timestamps.
        await cache.put(new Request(url), new Response(JSON.stringify(entry), {headers: {
          'content-type': 'application/json', 'cache-control': `public, max-age=${entry.error ? 15 : 60}`
        }}));
      } catch { /* A cache failure does not change source facts. */ }
    }
    return entry;
  })();
  pending.set(url, operation);
  try { return await operation; } finally { pending.delete(url); }
}

export function selectSchedules(body, reference, date, sourceUrl, fetchedAt) {
  if (!Array.isArray(body?.data)) return [];
  const included = new Map((body.included || []).filter(r => r && typeof r.id === 'string')
    .map(r => [`${r.type}:${r.id}`, r]));
  const matches = [];
  for (const row of body.data) {
    const a = row?.attributes, rel = row?.relationships;
    if (row?.type !== 'schedule' || typeof row.id !== 'string' || !a ||
        rel?.route?.data?.id !== reference.route || rel?.trip?.data?.id !== reference.trip ||
        rel?.stop?.data?.id !== reference.stop || instant(a.departure_time) !== reference.epoch ||
        (a.arrival_time !== null && instant(a.arrival_time) === null) ||
        !Number.isInteger(a.stop_sequence) || ![0, 1].includes(a.direction_id) ||
        ![0, 1, 2, 3].includes(a.pickup_type) || ![0, 1, 2, 3].includes(a.drop_off_type) ||
        typeof a.timepoint !== 'boolean') continue;
    const stop = included.get('stop:' + reference.stop)?.attributes;
    const trip = included.get('trip:' + reference.trip)?.attributes;
    const route = included.get('route:' + reference.route)?.attributes;
    matches.push({schedule_id: row.id, route_id: reference.route, trip_id: reference.trip,
      stop_id: reference.stop, service_date: date, arrival_time: a.arrival_time,
      departure_time: a.departure_time, departure_utc: new Date(reference.epoch).toISOString(),
      stop_sequence: a.stop_sequence, direction_id: a.direction_id,
      pickup_type: a.pickup_type, drop_off_type: a.drop_off_type, timepoint: a.timepoint,
      precision: a.timepoint ? 'exact_scheduled_time' : 'approximate_scheduled_time',
      stop_name: typeof stop?.name === 'string' ? stop.name : null,
      trip_headsign: typeof trip?.headsign === 'string' ? trip.headsign : null,
      route_name: typeof route?.long_name === 'string' ? route.long_name : null,
      source_url: sourceUrl, fetched_at: fetchedAt});
  }
  return matches;
}

export async function readTimetable(subject, fetcher, cache) {
  const reference = parseReference(subject);
  if (!reference) return null;
  const base = {agency: MBTA.agency_name, agency_timezone: MBTA.agency_timezone,
    schedule_is_booking_evidence: false, realtime_checked: false,
    source_url: SOURCE, license_url: MBTA.license_url, queried_service_dates: [], matches: [], errors: []};
  if (reference.error) return {...base, status: 'invalid_reference', ...reference};
  base.request = {route_id: reference.route, trip_id: reference.trip, stop_id: reference.stop,
    departure: reference.departure, departure_utc: new Date(reference.epoch).toISOString()};
  let incomplete = false;
  for (const date of serviceDates(reference.epoch)) {
    const url = new URL(SOURCE);
    for (const [key, value] of Object.entries({
      // A stop filter supersedes the trip filter in observed V3 responses.
      // Fetch the trip only, then enforce route/stop/instant equality locally.
      'filter[trip]': reference.trip, 'filter[date]': date,
      'page[limit]': '100', include: 'stop,trip,route'
    })) url.searchParams.set(key, value);
    base.queried_service_dates.push(date);
    const entry = await retrieve(url.href, fetcher, cache);
    if (entry.error) base.errors.push({service_date: date, error: entry.error});
    else {
      incomplete ||= Boolean(entry.body.links?.next);
      base.matches.push(...selectSchedules(entry.body, reference, date, url.href, entry.fetched_at));
      if (base.matches.length) break;
    }
    // Sequential, at most two requests; never issue a route-wide polling loop.
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  return {...base, status: base.matches.length ? 'scheduled' :
    (base.errors.length || incomplete ? 'unavailable' : 'not_found_in_retrieved_schedule'),
    response_incomplete: incomplete};
}

export function timetableSummary(timetable) {
  if (timetable.status === 'scheduled') {
    const row = timetable.matches[0];
    return ` MassDOT/MBTA publishes ${row.route_name || row.route_id}, trip ${row.trip_id}, at ${row.stop_name || row.stop_id}: departure ${row.departure_time} (${row.departure_utc}), service date ${row.service_date}, ${row.timepoint ? 'exact' : 'approximate'} scheduled time. ` +
      (row.pickup_type === 1 ? 'No scheduled pickup is available at this stop. ' : '') +
      'This timetable is not a real-time operation check, seat reservation or fare lock.';
  }
  if (timetable.status === 'invalid_reference') return ` For official MBTA timetable context supply ${FORMAT}; the departure needs an explicit timezone offset.`;
  if (timetable.status === 'unavailable') return ' Official MBTA timetable context could not be established; source access was incomplete. No cancellation or reservation status is inferred.';
  return ' No exact route/trip/stop/departure match was found in the retrieved MBTA service dates. This does not establish cancellation, seat availability or reservation status.';
}
