// ODbL archive coverage repair. Reuse verified source handlers; never extrapolate.
import { handleArchive, selectArchive } from './sla-archive.mjs';
import { timestamp, sourceFirst, handleSla } from './sla-upptime.mjs';
const DAY = 86400000;
const midnight = value => Math.floor(value / DAY) * DAY;
const date = value => new Date(value).toISOString().slice(0, 10);
const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*' };
const json = (body, status = 200) => new Response(JSON.stringify(sourceFirst(body)), { status, headers });

export function mergeCalendarAnswers(selection, head, tail) {
  const split = date(timestamp(selection.endDate + 'T00:00:00Z') - 7 * DAY);
  for (const [body, start, end] of [[head, selection.startDate, split], [tail, split, selection.endDate]]) {
    if (body.service !== tail.service || body.monitored_url !== tail.monitored_url || body.source_field !== 'dailyMinutesDown'
      || body.data_license !== 'ODbL-1.0' || body.window_start_date !== start || body.window_end_date_exclusive !== end
      || !Number.isSafeInteger(body.downtime_minutes) || body.downtime_minutes < 0
      || body.window_days !== (timestamp(end + 'T00:00:00Z') - timestamp(start + 'T00:00:00Z')) / DAY
      || body.nominal_window_minutes !== body.window_days * 1440 || body.downtime_minutes > body.nominal_window_minutes) {
      throw new Error('Archive portion identity, dates or measurement mismatch');
    }
  }
  const earlier = timestamp(head.source_as_of), later = timestamp(tail.source_as_of);
  if (earlier >= later || earlier < timestamp(split + 'T00:00:00Z') || later < timestamp(selection.endDate + 'T00:00:00Z')) {
    throw new Error('Archive portion publication order mismatch');
  }
  const row = body => {
    const matches = body.source_database?.records?.filter(value => value.url === body.monitored_url);
    if (matches?.length !== 1 || !matches[0].dailyMinutesDown || typeof matches[0].dailyMinutesDown !== 'object') throw new Error('Missing archive portion database');
    return matches[0];
  };
  const before = row(head), after = row(tail);
  if (before.slug !== after.slug || before.name !== after.name) throw new Error('Archive monitor identity mismatch');
  // The source validates both 365-date maps. Compare every shared completed
  // date, including dates outside the requested interval, before joining them.
  const overlapStart = Math.max(midnight(earlier), midnight(later)) - 364 * DAY;
  const overlapEnd = Math.min(midnight(earlier), midnight(later), midnight(timestamp(head.source_monitor_updated_at)), midnight(timestamp(tail.source_monitor_updated_at)));
  if (overlapStart >= overlapEnd) throw new Error('Archive portions have no verified overlap');
  let checked = 0;
  for (let day = overlapStart; day < overlapEnd; day += DAY) {
    const key = date(day);
    if ((before.dailyMinutesDown[key] || 0) !== (after.dailyMinutesDown[key] || 0)) throw new Error('Conflicting completed incident snapshots');
    checked++;
  }
  const minutes = head.downtime_minutes + tail.downtime_minutes;
  const total = BigInt(selection.days * 1440);
  const hundredths = ((total - BigInt(minutes)) * 20000n + total) / (2n * total);
  const portion = body => ({ window_start_date: body.window_start_date, window_end_date_exclusive: body.window_end_date_exclusive,
    downtime_minutes: body.downtime_minutes, source: body.source, source_revision: body.source_revision, source_as_of: body.source_as_of,
    source_monitor_updated_at: body.source_monitor_updated_at, source_lookup: body.source_lookup });
  return { ...tail, period: selection.period, uptime_pct: Number(hundredths) / 100,
    window_start_date: selection.startDate, window_end_date_exclusive: selection.endDate, window_days: selection.days,
    nominal_window_minutes: Number(total), downtime_minutes: minutes,
    daily_records_used: [...head.daily_records_used, ...tail.daily_records_used],
    historical_snapshot: true,
    source_previous: head.source, source_previous_revision: head.source_revision, source_previous_as_of: head.source_as_of,
    source_portions: [portion(head), portion(tail)], completed_overlap_dates_checked: checked,
    source_database: { ...tail.source_database, previous: head.source_database },
    summary: `${(Number(hundredths) / 100).toFixed(2)}% availability estimate computed from Upptime's source-rounded daily incident minutes for ${tail.monitored_url}, ${selection.period}. Complete source-calendar dates ${selection.startDate} to ${selection.endDate} (end exclusive); ${minutes} rounded incident minutes over ${Number(total)} nominal minutes. Two verified snapshots published ${head.source_as_of} and ${tail.source_as_of} supply disjoint portions; shared completed dates agree and the combined ratio is rounded once. Source timezone is not published. This is one public HTTP monitor's incident-based statistic, not service-wide or customer-specific SLA telemetry. Contractual compliance is undetermined without an applicable agreement.` };
}

export function createCoveredArchiveHandler(archive = handleArchive, clock = () => Date.now(), current = handleSla) {
  return async function handle(request) {
    const original = await archive(request);
    const selection = selectArchive(new URL(request.url).searchParams, clock());
    if (request.method !== 'GET' || original.status !== 422 || !selection || selection.days < 364) return original;
    const failure = await original.clone().json();
    if (failure.error !== 'unsupported_measurement' || failure.detail !== 'Requested dates are not complete within this source revision and monitor history') return original;
    const split = date(timestamp(selection.endDate + 'T00:00:00Z') - 7 * DAY);
    const get = async (start, end) => {
      const url = new URL(request.url);
      url.searchParams.set('period', start + '/' + end);
      const portion = new Request(url, request);
      const response = await (selectArchive(url.searchParams, clock()) ? archive(portion) : current(portion));
      const body = await response.json();
      if (response.status !== 200) {
        const error = new Error(body.detail || 'Complete archive portion unavailable');
        error.status = response.status;
        throw error;
      }
      return body;
    };
    try {
      const head = await get(selection.startDate, split);
      const tail = await get(split, selection.endDate);
      return json(mergeCalendarAnswers(selection, head, tail));
    } catch (error) {
      const status = error.status === 422 ? 422 : 503;
      return json({ ...failure, error: status === 422 ? 'unsupported_measurement' : 'source_unavailable',
        detail: String(error.message).slice(0, 160), summary: 'A complete, consistent two-snapshot historical measurement could not be verified for this scope. No uptime or SLA target is invented.' }, status);
    }
  };
}
export const handleCoveredArchive = createCoveredArchiveHandler();
