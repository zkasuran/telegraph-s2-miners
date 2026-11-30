// Historical Upptime snapshots, ODbL-1.0. Only explicit completed calendar scopes.
import { select, SERVICES, REPO, timestamp, validateSummary, validateDaily, validateHistory, calendarWindow, sourceFirst } from './sla-upptime.mjs';
import { createSourceCache } from './sla-source-cache.mjs';
import { ARCHIVE_REVISIONS } from './sla-archive-revisions.mjs';
const DAY = 86400000;
const TTL = 300000;
const MAX_ENTRIES = 32;
const LIMIT = 256 * 1024;
const UA = 'Telegraph-S2-zkasuran-SLA/42 (ODbL historical monitoring; bounded cached sequential GETs)';
const midnight = value => Math.floor(value / DAY) * DAY;
export const lookupUrl = endDate => {
  // The first midnight summary can precede the monitor's next-day check.
  // Select the following day's snapshot; validateHistory/calendarWindow still
  // require monitoring through the requested exclusive end date.
  const cutoff = new Date(timestamp(endDate + 'T00:00:00Z') + DAY).toISOString().slice(0, 10);
  return 'https://api.github.com/repos/upptime/upptime/commits?path=history/summary.json&per_page=1&since=' + endDate + 'T00:00:00Z&until=' + cutoff + 'T23:59:59Z';
};
export const lookupFeedUrl = endDate => {
  const cutoff = new Date(timestamp(endDate + 'T00:00:00Z') + DAY).toISOString().slice(0, 10);
  return 'https://github.com/upptime/upptime/commits/master/history/summary.json.atom?until=' + cutoff + 'T23%3A59%3A59Z';
};

export function selectArchive(params, now = Date.now()) {
  const selection = select(params);
  if (!selection?.calendar) return null;
  const start = timestamp(selection.startDate + 'T00:00:00Z');
  const end = timestamp(selection.endDate + 'T00:00:00Z');
  // Preserve current-window handler and do not query future or ongoing windows.
  return end <= midnight(now) && start < midnight(now) - 364 * DAY ? selection : null;
}

export function validateArchiveCommit(text, endDate, now) {
  const rows = JSON.parse(text);
  if (!Array.isArray(rows) || rows.length !== 1 || !/^[a-f0-9]{40}$/.test(rows[0].sha || '')) throw new Error('Invalid historical revision');
  const sha = rows[0].sha;
  if (rows[0].url !== 'https://api.github.com/repos/upptime/upptime/commits/' + sha) throw new Error('Historical repository identity mismatch');
  const as_of = rows[0].commit?.committer?.date;
  const published = timestamp(as_of), end = timestamp(endDate + 'T00:00:00Z');
  // Require a snapshot AFTER the requested last complete day, within two days.
  // An old revision is expected here; its original date is always disclosed.
  if (published < end || published >= end + 2 * DAY || published > now) throw new Error('No complete historical snapshot at requested end date');
  return { sha, as_of };
}

export function validateArchiveFeed(text, endDate, now) {
  // GitHub's public path-specific Atom feed honors "until"; "since" is not
  // relied upon. Independently enforce the lower and upper publication bounds.
  if (typeof text !== 'string' || /<!DOCTYPE|<!ENTITY/i.test(text) || !text.includes('<feed xmlns="http://www.w3.org/2005/Atom"')) throw new Error('Invalid historical revision feed');
  const header = text.split('<entry>')[0];
  const identities = [...header.matchAll(/<id>([^<]+)<\/id>/g)];
  if (identities.length !== 1 || identities[0][1] !== 'tag:github.com,2008:/upptime/upptime/commits/master/history/summary.json') throw new Error('Historical feed identity mismatch');
  const entry = /<entry>([\s\S]*?)<\/entry>/.exec(text)?.[1];
  if (!entry) throw new Error('Missing historical revision entry');
  const ids = [...entry.matchAll(/<id>tag:github\.com,2008:Grit::Commit\/([a-f0-9]{40})<\/id>/g)];
  const dates = [...entry.matchAll(/<updated>([^<]+)<\/updated>/g)];
  if (ids.length !== 1 || dates.length !== 1) throw new Error('Ambiguous historical revision entry');
  const sha = ids[0][1], as_of = dates[0][1];
  if (!entry.includes('href="https://github.com/upptime/upptime/commit/' + sha + '"')) throw new Error('Historical revision link mismatch');
  return validateArchiveCommit(JSON.stringify([{ sha, url: 'https://api.github.com/repos/upptime/upptime/commits/' + sha, commit: { committer: { date: as_of } } }]), endDate, now);
}

async function boundedText(response) {
  if (Number(response.headers.get('content-length')) > LIMIT) throw new Error('Historical source too large');
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Empty historical source');
  const chunks = []; let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > LIMIT) { await reader.cancel(); throw new Error('Historical source too large'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

export function createArchiveHandler({ fetcher = (...args) => fetch(...args), clock = () => Date.now(), sleep = ms => new Promise(resolve => setTimeout(resolve, ms)), cacheStore = globalThis.caches?.default } = {}) {
  const snapshots = new Map(), pending = new Map(), failures = new Map();
  async function networkGet(url) {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt) await sleep(1500);
      let response;
      try {
        response = await fetcher(url, { method: 'GET', redirect: 'manual', headers: { 'User-Agent': UA, Accept: 'application/atom+xml, application/vnd.github+json, text/plain' }, signal: AbortSignal.timeout(url.includes('.atom?until=') ? 6000 : 5000) });
      } catch (error) {
        // A transport timeout has no HTTP status. Retry it once with the same
        // bound and backoff; malformed source content is still never retried.
        if (!attempt) continue;
        throw error;
      }
      if (!attempt && (response.status === 429 || response.status >= 500)) { await response.body?.cancel(); continue; }
      if (!response.ok) throw new Error('Historical source ' + new URL(url).hostname + ' HTTP ' + response.status);
      return boundedText(response);
    }
  }
  const get = createSourceCache(networkGet, { clock, store: cacheStore });
  function remember(map, key, value) {
    if (!map.has(key) && map.size >= MAX_ENTRIES) map.delete(map.keys().next().value);
    map.set(key, value);
  }
  async function snapshot(endDate) {
    const cached = snapshots.get(endDate), now = clock();
    if (cached && now >= cached.fetched && now - cached.fetched < TTL) return cached;
    const failure = failures.get(endDate);
    if (failure && now >= failure.at && now - failure.at < 30000) throw failure.error;
    if (!pending.has(endDate)) {
      if (pending.size >= MAX_ENTRIES) throw new Error('Historical lookup capacity reached');
      pending.set(endDate, (async () => {
        try {
          const indexed = ARCHIVE_REVISIONS[endDate];
          const url = indexed ? lookupUrl(endDate) : lookupFeedUrl(endDate);
          const commit = indexed
            ? validateArchiveCommit(JSON.stringify([{ sha: indexed.sha, url: 'https://api.github.com/repos/upptime/upptime/commits/' + indexed.sha, commit: { committer: { date: indexed.as_of } } }]), endDate, clock())
            : validateArchiveFeed(await get(url, value => validateArchiveFeed(value, endDate, clock())), endDate, clock());
          const source = REPO + commit.sha + '/history/summary.json';
          await sleep(250);
          const summary = await get(source, value => validateDaily(validateSummary(JSON.parse(value)), commit.as_of));
          const data = { ...commit, source, rows: validateDaily(validateSummary(JSON.parse(summary)), commit.as_of), fetched: get.fetchedAt(source), lookup: url, revision_resolution: indexed ? 'Source-verified immutable revision index' : 'Public GitHub Atom commit feed with validated two-day publication bounds', histories: {}, historyPending: {} };
          remember(snapshots, endDate, data); failures.delete(endDate);
          return data;
        } catch (error) { remember(failures, endDate, { at: clock(), error }); throw error; }
      })());
    }
    const task = pending.get(endDate);
    try { return await task; }
    finally { if (pending.get(endDate) === task) pending.delete(endDate); }
  }
  async function historyFor(data, slug) {
    if (data.histories[slug]) return data.histories[slug];
    if (!data.historyPending[slug]) data.historyPending[slug] = (async () => {
      await sleep(250);
      const text = await get(REPO + data.sha + '/history/' + slug + '.yml', value => validateHistory(value, slug, data.as_of));
      return data.histories[slug] = validateHistory(text, slug, data.as_of);
    })();
    try { return await data.historyPending[slug]; }
    finally { delete data.historyPending[slug]; }
  }
  const json = (body, status = 200) => new Response(JSON.stringify(sourceFirst(body)), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*' } });
  return async function handle(request) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS' } });
    if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405);
    const params = new URL(request.url).searchParams, selection = selectArchive(params, clock());
    const common = { intent: 'SLA_COMPLIANCE_GENERAL', service: params.get('service') || '', period: params.get('period') || '', sla_target_pct: null, compliant: null, verdict: 'Insufficient information' };
    if (!selection) return json({ ...common, error: 'unsupported_measurement', summary: 'No verified archived calendar measurement for this scope.' }, 422);
    try {
      const data = await snapshot(selection.endDate), history = await historyFor(data, selection.slug);
      const derived = calendarWindow(data, selection, history), site = SERVICES[selection.slug];
      return json({ ...common, service: site.service, period: selection.period, ...derived,
        summary: `${derived.uptime_pct.toFixed(2)}% availability estimate computed from Upptime's archived source-rounded daily incident minutes for ${site.url}, ${selection.period}. Complete source-calendar dates ${derived.window_start_date} to ${derived.window_end_date_exclusive} (end exclusive); ${derived.downtime_minutes} rounded incident minutes over ${derived.nominal_window_minutes} nominal minutes. Historical snapshot published ${data.as_of}; source timezone is not published. This is one public HTTP monitor's incident-based statistic, not service-wide or customer-specific SLA telemetry. Contractual compliance is undetermined without an applicable agreement.`,
        measurement_basis: selection.description, monitored_url: site.url,
        source: data.source, source_field: selection.key, source_revision: data.sha, source_as_of: data.as_of, as_of: data.as_of,
        source_fetched_at: new Date(data.fetched).toISOString(), source_monitor_updated_at: history.lastUpdated,
        historical_snapshot: true, source_lookup: data.lookup, source_revision_resolution: data.revision_resolution,
        data_license: 'ODbL-1.0', data_license_url: 'https://opendatacommons.org/licenses/odbl/1-0/',
        source_database: { license: 'ODbL-1.0', source: data.source, records: Object.values(data.rows) },
        attribution: "Contains information from Upptime's public monitoring history, made available under the Open Database License (ODbL). https://github.com/upptime/upptime" });
    } catch (error) {
      const unsupported = error.code === 'unsupported_measurement';
      return json({ ...common, error: unsupported ? 'unsupported_measurement' : 'source_unavailable', detail: String(error.message).slice(0, 160), summary: 'No valid complete historical monitoring measurement could be verified for this scope. No uptime or SLA target is invented.' }, unsupported ? 422 : 503);
    }
  };
}

export const handleArchive = createArchiveHandler();
