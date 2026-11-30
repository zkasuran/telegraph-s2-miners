// Public monitoring facts only. Data: ODbL 1.0; see source.card.json and DATA-LICENSE.md.
import { createSourceCache } from './sla-source-cache.mjs';
import { selectService } from './sla-service.mjs';
export const REPO = "https://raw.githubusercontent.com/upptime/upptime/";
export const COMMITS = "https://github.com/upptime/upptime/commits/master/history/summary.json.atom";
export const SERVICES = Object.freeze({
  google: { name: "Google", service: "Google homepage", url: "https://www.google.com", aliases: ["google", "google homepage", "https://www.google.com", "www.google.com"] },
  wikipedia: { name: "Wikipedia", service: "English Wikipedia homepage", url: "https://en.wikipedia.org", aliases: ["wikipedia", "english wikipedia", "english wikipedia homepage", "https://en.wikipedia.org", "en.wikipedia.org"] },
  "hacker-news": { name: "Hacker News", service: "Hacker News homepage", url: "https://news.ycombinator.com", aliases: ["hacker news", "hacker news homepage", "https://news.ycombinator.com", "news.ycombinator.com"] },
});
const PERIODS = Object.freeze({
  "last 24 hours": { key: "uptimeDay", description: "Upptime reported rolling 24-hour window", seconds: 86400 },
  "last 7 days": { key: "uptimeWeek", description: "Upptime reported rolling 7-day window", seconds: 604800 },
  "last month": { key: "uptimeMonth", description: "Upptime reported calendar-month lookback with fixed 2628288-second denominator", seconds: 2678400 },
  "last year": { key: "uptimeYear", description: "Upptime reported calendar-year lookback with fixed 31536000-second denominator", seconds: 31622400 },
});
const UA = "Telegraph-S2-zkasuran-SLA/10.0 (public ODbL monitoring records; cached sequential GETs)";
const DAY = 86400000;
const dayStart = ms => Math.floor(ms / DAY) * DAY;
const dayLabel = ms => new Date(ms).toISOString().slice(0, 10);
const MAX_AGE = 36 * 3600000;
const TTL = 300000;
const FAILURE_TTL = 30000;
const LIMIT = 256 * 1024;

export function select(params) {
  // Explicit canonical inputs take precedence; duplicate keys cannot select a scope.
  if (params.getAll("service").length !== 1 || params.getAll("period").length !== 1) return null;
  const service = params.get("service").trim().toLowerCase().replace(/\s+/g, " ").replace(/\/$/, "");
  const period = params.get("period").trim().toLowerCase().replace(/\s+/g, " ");
  const slug = selectService(service, SERVICES);
  const fixed = /^last ([1-9]\d{0,2}) days?$/.exec(period);
  const days = fixed ? Number(fixed[1]) : null;
  const definition = PERIODS[period] || calendarDefinition(period) || elapsedDefinition(period) || (days && days <= 365 ? {
    key: "dailyMinutesDown", days, seconds: days * 86400,
    description: `Availability estimate from Upptime's rounded daily incident minutes over a fixed ${days}-day interval ending at source_as_of; partial first-day allocation is bounded, not guessed`,
  } : null);
  return slug && definition ? { slug, period, ...definition } : null;
}

// Explicit elapsed units need not be whole days: daily incident totals can
// bound their intersections without inventing the time of an outage. Keep the
// existing reported 24-hour/day-period paths. ISO days/hours/minutes/seconds
// are exact elapsed units; calendar months/years and fractions remain unsupported.
export function elapsedDefinition(period) {
  const natural = /^(?:last|past) ([1-9]\d{0,7}) (hours?|minutes?|seconds?)$/.exec(period);
  const iso = /^pt([1-9]\d{0,7})(h|m|s)$/.exec(period);
  const match = natural || iso;
  let seconds;
  if (match) {
    const unit = match[2][0];
    seconds = Number(match[1]) * (unit === 'h' ? 3600 : unit === 'm' ? 60 : 1);
  } else {
    // Ordered, unique integer components only. Require a time component after
    // T so P1DT is not silently accepted, and reject misleading leading zeros.
    const compound = /^p(?:(0|[1-9]\d{0,2})d)?t(?:(0|[1-9]\d{0,7})h)?(?:(0|[1-9]\d{0,7})m)?(?:(0|[1-9]\d{0,7})s)?$/.exec(period);
    if (!compound || compound.slice(2).every(value => value === undefined)) return null;
    seconds = Number(compound[1] || 0) * 86400 + Number(compound[2] || 0) * 3600 +
      Number(compound[3] || 0) * 60 + Number(compound[4] || 0);
  }
  // This source rounds incident durations to minutes. Do not advertise
  // sub-minute windows as a useful historical measurement.
  if (!Number.isSafeInteger(seconds) || seconds < 60 || seconds > 365 * 86400) return null;
  return { key: 'dailyMinutesDown', days: seconds / 86400, seconds, elapsed: true,
    description: "Availability estimate or bounds from Upptime's rounded daily incident minutes intersected with an explicit elapsed-duration window ending at source_as_of; partial-day allocation is bounded, not guessed" };
}

export function calendarDefinition(period) {
  // Complete source-calendar buckets only; ISO interval end dates are exclusive.
  // The records do not publish a time-zone field. Do not invent UTC timestamps.
  const month = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(period);
  const interval = /^(\d{4}-\d{2}-\d{2})\/(\d{4}-\d{2}-\d{2})$/.exec(period);
  if (!month && !interval) return null;
  let startDate, endDate;
  if (month) {
    startDate = period + '-01';
    const year = Number(month[1]), next = Number(month[2]) + 1;
    endDate = `${String(year + (next === 13 ? 1 : 0)).padStart(4, '0')}-${String(next === 13 ? 1 : next).padStart(2, '0')}-01`;
  } else {
    [, startDate, endDate] = interval;
  }
  try {
    const start = timestamp(startDate + 'T00:00:00Z'), end = timestamp(endDate + 'T00:00:00Z');
    const days = (end - start) / DAY;
    if (!Number.isSafeInteger(days) || days < 1 || days > 365) return null;
    return { key: 'dailyMinutesDown', calendar: true, startDate, endDate, days, seconds: days * 86400,
      description: "Availability estimate from Upptime's source-rounded incident minutes in complete source-calendar date buckets; end date is exclusive, nominal day is 1440 minutes, and source timezone is not recorded" };
  } catch { return null; }
}

export function timestamp(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)) throw new Error("Invalid source timestamp");
  const ms = Date.parse(value);
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 19) !== value.slice(0, 19)) throw new Error("Invalid source timestamp");
  return ms;
}

export function validateCommit(rows, now) {
  if (!Array.isArray(rows) || rows.length !== 1 || !/^[a-f0-9]{40}$/.test(rows[0].sha || "")) throw new Error("Missing summary revision");
  const asOf = rows[0].commit?.committer?.date;
  const ms = timestamp(asOf);
  if (now - ms < 0 || now - ms > MAX_AGE) throw new Error("Stale or future summary");
  return { sha: rows[0].sha, as_of: asOf };
}

export function validateFeed(text, now) {
  // Accept the narrow, public GitHub Atom format; never expand entities or DTDs.
  if (/<!DOCTYPE|<!ENTITY/i.test(text) || !text.includes('<feed xmlns="http://www.w3.org/2005/Atom"')) throw new Error("Invalid revision feed");
  const header = text.split("<entry>")[0];
  if (!header.includes("<id>tag:github.com,2008:/upptime/upptime/commits/master/history/summary.json</id>")) throw new Error("Feed identity mismatch");
  const entry = /<entry>([\s\S]*?)<\/entry>/.exec(text)?.[1];
  if (!entry) throw new Error("Missing revision entry");
  const ids = [...entry.matchAll(/<id>tag:github\.com,2008:Grit::Commit\/([a-f0-9]{40})<\/id>/g)];
  const dates = [...entry.matchAll(/<updated>([^<]+)<\/updated>/g)];
  if (ids.length !== 1 || dates.length !== 1) throw new Error("Ambiguous revision entry");
  return validateCommit([{ sha: ids[0][1], commit: { committer: { date: dates[0][1] } } }], now);
}

export function precedingRevision(text, asOf) {
  // A preceding UTC-day snapshot covers the day omitted by the current 365-date map.
  const end = timestamp(asOf), midnight = dayStart(end);
  for (const match of text.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const ids = [...match[1].matchAll(/<id>tag:github\.com,2008:Grit::Commit\/([a-f0-9]{40})<\/id>/g)];
    const dates = [...match[1].matchAll(/<updated>([^<]+)<\/updated>/g)];
    if (ids.length !== 1 || dates.length !== 1) throw new Error("Ambiguous prior revision entry");
    const ms = timestamp(dates[0][1]);
    if (ms < midnight && ms >= midnight - 7 * DAY) return { sha: ids[0][1], as_of: dates[0][1] };
  }
  throw new Error("No preceding-day summary revision");
}

export function validateSummary(rows) {
  if (!Array.isArray(rows)) throw new Error("Invalid summary array");
  const selected = {};
  for (const [slug, site] of Object.entries(SERVICES)) {
    const matches = rows.filter(row => row.slug === slug);
    if (matches.length !== 1 || matches[0].name !== site.name || matches[0].url !== site.url) throw new Error("Source identity mismatch");
    const row = matches[0];
    for (const key of ["uptimeDay", "uptimeWeek", "uptimeMonth", "uptimeYear"]) {
      if (typeof row[key] !== "string" || !/^(?:\d{1,2}|100)\.\d{2}%$/.test(row[key]) || Number.parseFloat(row[key]) > 100) throw new Error("Invalid measured percentage");
    }
    selected[slug] = row;
  }
  return selected;
}

export function validateDaily(rows, asOf) {
  const end = timestamp(asOf), earliest = dayStart(end) - 364 * DAY;
  for (const row of Object.values(rows)) {
    const daily = row.dailyMinutesDown;
    if (!daily || typeof daily !== "object" || Array.isArray(daily) || Object.keys(daily).length > 365) throw new Error("Missing daily monitoring map");
    for (const [date, minutes] of Object.entries(daily)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Invalid daily date");
      const ms = timestamp(date + "T00:00:00Z");
      if (ms < earliest || ms > dayStart(end) || !Number.isSafeInteger(minutes) || minutes < 0 || minutes > 1440) throw new Error("Invalid daily minutes or coverage");
    }
  }
  return rows;
}

export function fixedWindow(data, selection, { allowAmbiguous = false } = {}) {
  const end = timestamp(data.as_of), start = end - selection.seconds * 1000;
  const currentFirst = dayStart(end) - 364 * DAY;
  const row = data.rows[selection.slug];
  validateDaily({ [selection.slug]: row }, data.as_of);
  let prior, firstCoverage;
  if (dayStart(start) < currentFirst) {
    if (!data.previous) throw new Error("Oldest-day coverage unavailable");
    const priorEnd = timestamp(data.previous.as_of);
    prior = data.previous.rows[selection.slug];
    validateDaily({ [selection.slug]: prior }, data.previous.as_of);
    firstCoverage = dayStart(priorEnd) - 364 * DAY;
    if (dayStart(start) < firstCoverage || currentFirst > dayStart(priorEnd)) throw new Error("Gap in daily monitoring coverage");
    // A changed completed incident day cannot be silently mixed across revisions.
    for (let day = currentFirst; day < dayStart(priorEnd); day += DAY) {
      const key = dayLabel(day);
      if ((row.dailyMinutesDown[key] || 0) !== (prior.dailyMinutesDown[key] || 0)) throw new Error("Conflicting incident snapshots");
    }
  }
  let minimum = 0, maximum = 0;
  let minimumMs = 0n, maximumMs = 0n;
  const used = [];
  for (let day = dayStart(start); day <= dayStart(end); day += DAY) {
    const fromPrior = day < currentFirst;
    const minutes = (fromPrior ? prior : row).dailyMinutesDown[dayLabel(day)] || 0;
    // The current day is already a partial-day sum as of the published snapshot.
    // For the first day, intersect a known total with the unknown in-day allocation.
    const elapsed = day === dayStart(end) ? (end - day) / 60000 : 1440;
    const windowMinutes = (Math.min(day + DAY, end) - Math.max(day, start)) / 60000;
    if (windowMinutes <= 0) continue;
    if (minutes > Math.ceil(elapsed)) throw new Error("Daily downtime exceeds observed interval");
    const low = Math.max(0, minutes - (elapsed - windowMinutes));
    const high = Math.min(minutes, windowMinutes);
    minimum += low; maximum += high;
    // Retain exact integer milliseconds for the final two-decimal rounding.
    // Subtracting percentages in binary floating point moves real .005 ties
    // below the midpoint (for example 99.925 becomes 99.924999999999...).
    const elapsedMs = day === dayStart(end) ? end - day : DAY;
    const windowMs = Math.min(day + DAY, end) - Math.max(day, start);
    minimumMs += BigInt(Math.max(0, minutes * 60000 - (elapsedMs - windowMs)));
    maximumMs += BigInt(Math.min(minutes * 60000, windowMs));
    if (minutes || fromPrior) used.push({ date: dayLabel(day), minutes, source: fromPrior ? data.previous.source : data.source });
  }
  const denominator = selection.seconds / 60;
  const lower = Math.max(0, 100 - maximum / denominator * 100);
  const upper = Math.min(100, 100 - minimum / denominator * 100);
  const totalMs = BigInt(selection.seconds * 1000);
  const round = down => ((totalMs - down) * 20000n + totalMs) / (2n * totalMs);
  const roundedLower = round(maximumMs), roundedUpper = round(minimumMs);
  const ambiguous = roundedLower !== roundedUpper;
  if (ambiguous && !allowAmbiguous) throw new Error("Partial-day allocation is ambiguous at source precision");
  return { uptime_pct: ambiguous ? null : Number(roundedLower) / 100, window_start: new Date(start).toISOString(), window_end: new Date(end).toISOString(),
    window_seconds: selection.seconds, uptime_pct_bounds: [lower, upper], downtime_minutes_bounds: [minimum, maximum],
    daily_records_used: used, measurement_precision: ambiguous ? "Availability range from source-rounded daily incident minutes; first-day allocation does not determine a unique two-decimal point estimate; not exact second-level telemetry" : "Two-decimal estimate from source-rounded daily incident minutes; not exact second-level telemetry",
    source_previous: prior ? data.previous.source : null, source_previous_as_of: prior ? data.previous.as_of : null,
    source_previous_revision: prior ? data.previous.sha : null };
}

export function calendarWindow(data, selection, history) {
  const sourceEnd = timestamp(data.as_of);
  const start = timestamp(selection.startDate + 'T00:00:00Z');
  const end = timestamp(selection.endDate + 'T00:00:00Z');
  // A monitor's first labelled date is not a complete observation day when
  // tracking began partway through it. Missing pre-start time is not uptime.
  const monitorStart = timestamp(history.startTime);
  if (start === dayStart(monitorStart) && monitorStart !== dayStart(monitorStart)) {
    const error = new Error('Requested start date includes unobserved time before this monitor began; the first monitoring date is incomplete');
    error.code = 'unsupported_measurement';
    throw error;
  }
  // Only completed labelled dates in this revision's documented 365-date map.
  // These comparisons use date labels, not claims of second-level UTC telemetry.
  const earliest = dayStart(sourceEnd) - 364 * DAY;
  if (start < earliest || end > dayStart(sourceEnd) || start < dayStart(timestamp(history.startTime)) || end > dayStart(timestamp(history.lastUpdated))) {
    const error = new Error('Requested dates are not complete within this source revision and monitor history');
    error.code = 'unsupported_measurement';
    throw error;
  }
  const row = data.rows[selection.slug];
  validateDaily({ [selection.slug]: row }, data.as_of);
  let minutes = 0;
  const used = [];
  for (let day = start; day < end; day += DAY) {
    const date = dayLabel(day), down = row.dailyMinutesDown[date] || 0;
    minutes += down;
    if (down) used.push({ date, minutes: down, source: data.source });
  }
  // Round the exact ratio once, after summing the source-rounded minutes.
  // Binary floats turn the real 99.925% midpoint into 99.924999999999... .
  const total = BigInt(selection.days * 1440);
  const hundredths = ((total - BigInt(minutes)) * 20000n + total) / (2n * total);
  return { uptime_pct: Number(hundredths) / 100, window_start_date: selection.startDate,
    window_end_date_exclusive: selection.endDate, window_days: selection.days,
    calendar_timezone: 'Not published by source; source-calendar date labels retained',
    nominal_window_minutes: selection.days * 1440, downtime_minutes: minutes,
    daily_records_used: used, measurement_precision: 'Two-decimal estimate from source-rounded incident minutes per calendar date; exact ratio rounded half up once after summation; not exact second-level telemetry' };
}

// Use the publisher's monthly statistic as published, not a substituted fixed
// 30-day daily-minute estimate. Its incident lookback is a calendar month and
// its denominator is 2628288 seconds (capped by tracking age in Upptime). Require
// at least 31 days of history so neither a truncated monitor lifetime nor an
// unobserved portion of the monthly lookback is presented as a full month.
export function reportedMonthDefinition(period) {
  return period === 'last month' ? { key: 'uptimeMonth', reported: true, seconds: 31 * 86400 } : null;
}

export function reportedMonthValue(data, selection, history) {
  const end = timestamp(data.as_of), started = timestamp(history.startTime);
  if (end - started < selection.seconds * 1000) {
    const error = new Error('A complete calendar-month lookback predates this monitor; the published lifetime-capped statistic is not a full month');
    error.code = 'unsupported_measurement';
    throw error;
  }
  const value = data.rows[selection.slug][selection.key];
  if (typeof value !== 'string' || !/^(?:\d{1,2}|100)\.\d{2}%$/.test(value) || Number.parseFloat(value) > 100) {
    throw new Error('Invalid published monthly percentage');
  }
  return { uptime_pct: Number.parseFloat(value),
    reported_lookback: 'Upptime calendar-month incident lookback; not a fixed 30-day interval',
    reported_denominator_seconds: 2628288,
    measurement_precision: 'Published two-decimal uptimeMonth statistic, not recalculated from rounded daily minutes; exact calculation-time window endpoints are not published in this snapshot' };
}

export function sourceFirst(body) {
  const bounded = body.uptime_pct === null && Array.isArray(body.uptime_pct_bounds) &&
    body.uptime_pct_bounds.length === 2 && body.uptime_pct_bounds.every(value => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100) &&
    body.uptime_pct_bounds[0] <= body.uptime_pct_bounds[1];
  if (!bounded && (typeof body.uptime_pct !== 'number' || !Number.isFinite(body.uptime_pct))) return body;
  // Put essential measurement, bounds and caveats ahead of repeated provenance
  // and databases. Preserve every key/value, including the registered summary.
  const value = body;
  const keys = ['summary', 'uptime_pct', 'service', 'period', 'source_as_of',
    'sla_target_pct', 'compliant', 'measurement_precision', 'uptime_pct_bounds',
    'downtime_minutes_bounds', 'downtime_minutes', 'window_start', 'window_end',
    'window_seconds', 'window_start_date', 'window_end_date_exclusive', 'window_days',
    'calendar_timezone', 'nominal_window_minutes', 'monitored_url', 'data_license',
    'source', 'attribution'];
  return { ...Object.fromEntries(keys.filter(key => Object.hasOwn(value, key)).map(key => [key, value[key]])),
    ...Object.fromEntries(Object.entries(value).filter(([key]) => !keys.includes(key))) };
}

export function validateHistory(text, slug, asOf) {
  // Parse only the documented flat scalar record; never evaluate arbitrary YAML.
  const fields = {};
  for (const line of text.trim().split(/\r?\n/)) {
    const match = /^([a-zA-Z]+): (.+)$/.exec(line);
    if (!match || Object.hasOwn(fields, match[1])) throw new Error("Invalid history record");
    fields[match[1]] = match[2];
  }
  if (fields.url !== SERVICES[slug].url || fields.generator !== "Upptime <https://github.com/upptime/upptime>") throw new Error("History identity mismatch");
  const updated = timestamp(fields.lastUpdated), start = timestamp(fields.startTime), summary = timestamp(asOf);
  if (start > updated || updated > summary || summary - updated > MAX_AGE) throw new Error("Invalid history dates");
  // Ensure the longest supported lookback predates monitoring start.
  if (summary - start < PERIODS["last year"].seconds * 1000) throw new Error("Insufficient monitoring coverage");
  return fields;
}

async function boundedText(response) {
  if (Number(response.headers.get("content-length")) > LIMIT) throw new Error("Source too large");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Empty source body");
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > LIMIT) { await reader.cancel(); throw new Error("Source too large"); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

export function createHandler({ fetcher = (...args) => fetch(...args), clock = () => Date.now(), sleep = ms => new Promise(resolve => setTimeout(resolve, ms)), cacheStore = globalThis.caches?.default } = {}) {
  let cache, pending, failure;
  async function networkGet(url) {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt) await sleep(1500);
      const response = await fetcher(url, { method: "GET", redirect: "manual", headers: { "User-Agent": UA, Accept: "application/atom+xml, application/json, text/plain" }, signal: AbortSignal.timeout(4000) });
      if (attempt === 0 && (response.status === 429 || response.status >= 500)) { await response.body?.cancel(); continue; }
      if (!response.ok) throw new Error(`Source ${new URL(url).hostname} HTTP ${response.status}`);
      return boundedText(response);
    }
  }
  const get = createSourceCache(networkGet, { clock, store: cacheStore });
  async function snapshot() {
    const now = clock();
    if (cache && now >= cache.fetched && now - cache.fetched < TTL && now - timestamp(cache.as_of) <= MAX_AGE) return cache;
    if (failure && now >= failure.at && now - failure.at < FAILURE_TTL) {
      if (cache && now >= cache.fetched && now - timestamp(cache.as_of) <= MAX_AGE) return { ...cache, refresh_failed: true };
      throw failure.error;
    }
    if (pending) return pending;
    pending = (async () => {
      const feed = await get(COMMITS, text => validateFeed(text, clock()));
      const commit = validateFeed(feed, clock());
      const source = `${REPO}${commit.sha}/history/summary.json`;
      await sleep(250);
      const summary = await get(source, text => validateDaily(validateSummary(JSON.parse(text)), commit.as_of));
      const rows = validateDaily(validateSummary(JSON.parse(summary)), commit.as_of);
      validateCommit([{ sha: commit.sha, commit: { committer: { date: commit.as_of } } }], clock());
      // Retain the validated feed for lazy oldest-day coverage. Most requests need only one summary.
      cache = { ...commit, source, rows, histories: {}, historyPending: {}, historyFailure: {}, feed, fetched: get.fetchedAt(source) };
      failure = undefined;
      return cache;
    })();
    try { return await pending; } catch (error) {
      const now = clock();
      failure = { at: now, error };
      // Preserve only an actually verified snapshot within the original freshness
      // bound, with its original date and an explicit failed-refresh disclosure.
      if (cache && now >= cache.fetched && now - timestamp(cache.as_of) <= MAX_AGE) return { ...cache, refresh_failed: true };
      cache = undefined;
      throw error;
    } finally { pending = undefined; }
  }
  async function historyFor(data, slug) {
    if (data.histories[slug]) return data.histories[slug];
    const failed = data.historyFailure[slug];
    if (failed && clock() >= failed.at && clock() - failed.at < FAILURE_TTL) throw failed.error;
    if (!data.historyPending[slug]) {
      data.historyPending[slug] = (async () => {
        try {
          await sleep(250);
          const text = await get(`${REPO}${data.sha}/history/${slug}.yml`, value => validateHistory(value, slug, data.as_of));
          const history = validateHistory(text, slug, data.as_of);
          data.histories[slug] = history;
          delete data.historyFailure[slug];
          return history;
        } catch (error) {
          data.historyFailure[slug] = { at: clock(), error };
          throw error;
        }
      })();
    }
    try { return await data.historyPending[slug]; }
    finally { delete data.historyPending[slug]; }
  }
  let priorPending;
  async function withPrevious(data) {
    if (data.previous) return data;
    if (!priorPending || priorPending.sha !== data.sha) {
      const task = (async () => {
        const commit = precedingRevision(data.feed, data.as_of);
        const source = `${REPO}${commit.sha}/history/summary.json`;
        await sleep(250);
        const text = await get(source, value => validateDaily(validateSummary(JSON.parse(value)), commit.as_of));
        const rows = validateDaily(validateSummary(JSON.parse(text)), commit.as_of);
        data.previous = { ...commit, source, rows };
        return data;
      })();
      priorPending = { sha: data.sha, task };
    }
    const current = priorPending;
    try { return await current.task; } finally { if (priorPending === current) priorPending = undefined; }
  }
  const json = (body, status = 200) => new Response(JSON.stringify(sourceFirst(body)), { status, headers: {
    "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "access-control-allow-origin": "*" } });
  return async function handle(request) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, OPTIONS" } });
    if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405);
    const params = new URL(request.url).searchParams;
    const common = { intent: "SLA_COMPLIANCE_GENERAL", service: (params.get("service") || "").slice(0, 256), period: (params.get("period") || "").slice(0, 256), sla_target_pct: null, compliant: null, verdict: "Insufficient information" };
    const selection = select(params);
     if (!selection) return json({ ...common, error: "unsupported_measurement", summary: "No verified measurement for this scope. Supported: Google homepage, English Wikipedia homepage, Hacker News homepage; last 24 hours, last 7 days, last month, last year, last N days for integer N from 1 to 365, explicit integer hours/minutes/seconds or ISO elapsed days/hours/minutes/seconds from one minute to 365 days, completed YYYY-MM source-calendar months, or YYYY-MM-DD/YYYY-MM-DD intervals with exclusive end dates within retained monitoring coverage. Estimates use rounded incident minutes; source-calendar timezone is not published. No uptime or SLA target is invented." }, 422);
    try {
      let data = await snapshot();
      const history = await historyFor(data, selection.slug);
      if (!selection.calendar && selection.days && selection.seconds > 364 * 86400) data = await withPrevious(data);
      const site = SERVICES[selection.slug];
      // Daily totals may identify a range without a unique rounded point. This
      // is valid evidence, not an upstream failure; retain null uptime_pct.
      const derived = selection.calendar ? calendarWindow(data, selection, history) : selection.days ? fixedWindow(data, selection, { allowAmbiguous: true }) : null;
      const ambiguous = derived?.uptime_pct === null;
      const percentage = ambiguous ? `${(Math.floor(derived.uptime_pct_bounds[0] * 1000000) / 1000000).toFixed(6)}% to ${(Math.ceil(derived.uptime_pct_bounds[1] * 1000000) / 1000000).toFixed(6)}%` : derived ? `${derived.uptime_pct.toFixed(2)}%` : data.rows[selection.slug][selection.key];
      validateCommit([{ sha: data.sha, commit: { committer: { date: data.as_of } } }], clock());
      return json({ ...common, service: site.service, period: selection.period, uptime_pct: ambiguous ? null : Number.parseFloat(percentage), ...derived,
        summary: `${percentage} ${ambiguous ? "availability range computed from Upptime\'s source-rounded daily incident minutes" : derived ? "availability estimate computed from Upptime's source-rounded daily incident minutes" : "Upptime-reported availability"} for ${site.url}, ${selection.period}, as of ${data.as_of}. ${selection.calendar ? `Complete source-calendar dates ${derived.window_start_date} to ${derived.window_end_date_exclusive} (end exclusive); ${derived.downtime_minutes} rounded incident minutes over ${derived.nominal_window_minutes} nominal minutes. Source timezone is not published. ` : derived ? `Fixed-duration window ${derived.window_start} to ${derived.window_end}; ${ambiguous ? (selection.elapsed ? "partial-day" : "first-day") + " allocation is unknown, so no unique two-decimal point is supported and uptime_pct is null" : "partial first-day allocation is bounded and agrees at two decimal places"}. ` : ""}This is one public HTTP monitor's incident-based statistic, not service-wide or customer-specific SLA telemetry. Contractual compliance is undetermined without an applicable agreement.`,
        measurement_basis: selection.description, monitored_url: site.url,
        source: data.source, source_field: selection.key, source_revision: data.sha, source_as_of: data.as_of,
        source_fetched_at: new Date(data.fetched).toISOString(), as_of: data.as_of,
        source_refresh_failed: Boolean(data.refresh_failed),
        source_monitor_updated_at: history.lastUpdated,
        data_license: "ODbL-1.0", data_license_url: "https://opendatacommons.org/licenses/odbl/1-0/",
        source_database: { license: "ODbL-1.0", source: data.source, records: Object.values(data.rows),
          ...(derived?.source_previous ? { previous: { source: data.previous.source, records: Object.values(data.previous.rows) } } : {}) },
        attribution: "Contains information from Upptime's public monitoring history, made available under the Open Database License (ODbL). https://github.com/upptime/upptime" });
    } catch (error) {
      const unsupported = error.code === 'unsupported_measurement';
      return json({ ...common, error: unsupported ? 'unsupported_measurement' : "source_unavailable", detail: String(error.message).slice(0, 160), summary: "No valid, fresh public monitoring measurement could be verified for the requested scope and dates. No uptime or SLA target is invented." }, unsupported ? 422 : 503);
    }
  };
}

export const handleSla = createHandler();
