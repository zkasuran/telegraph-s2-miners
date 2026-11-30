// Exact API-root monitor only; public history is ODbL-1.0 (README checked per revision).
import { timestamp, validateDaily, fixedWindow, calendarDefinition, calendarWindow, elapsedDefinition, reportedMonthDefinition, reportedMonthValue, sourceFirst } from './sla-upptime.mjs';
import { selectService } from './sla-service.mjs';
import { createSourceCache } from './sla-source-cache.mjs';

export const FEED = 'https://github.com/levonk/status/commits/main/history/summary.json.atom';
const REPO = 'https://raw.githubusercontent.com/levonk/status/';
const SLUG = 'git-hub-api', DAY = 86400000, TTL = 300000, MAX_AGE = 36 * 3600000;
const SITE = { name: 'GitHub API', service: 'GitHub API root', url: 'https://api.github.com',
  aliases: ['github api', 'github api root', 'github api root endpoint', 'https://api.github.com', 'api.github.com'] };
const LICENSE = '- Data in the `./history` directory: [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/)';
const unsupported = message => Object.assign(new Error(message), { code: 'unsupported_measurement' });

export function selectRoot(params) {
  if (params.getAll('service').length !== 1 || params.getAll('period').length !== 1) return null;
  if (!selectService(params.get('service'), { [SLUG]: SITE })) return null;
  const period = params.get('period').trim().toLowerCase().replace(/\s+/g, ' ');
  const fixed = /^last ([1-9]\d{0,2}) days?$/.exec(period);
  const days = period === 'last 24 hours' ? 1 : fixed ? Number(fixed[1]) : null;
  const calendar = calendarDefinition(period);
  // Reuse the primary handler's explicit single-unit duration contract and
  // daily-record intersection bounds. Never infer an outage's time of day.
  const elapsed = elapsedDefinition(period);
  const reported = reportedMonthDefinition(period);
  return reported ? { slug: SLUG, period, ...reported } : calendar ? { slug: SLUG, period, ...calendar } : days && days <= 365 ?
    { slug: SLUG, period, days, seconds: days * 86400, key: 'dailyMinutesDown' } :
    elapsed ? { slug: SLUG, period, ...elapsed } : null;
}

export function rootRevision(text, now) {
  if (/<!DOCTYPE|<!ENTITY/i.test(text) || !text.includes('<feed xmlns="http://www.w3.org/2005/Atom"') ||
    !text.split('<entry>')[0].includes('<id>tag:github.com,2008:/levonk/status/commits/main/history/summary.json</id>')) throw new Error('Root-monitor feed identity mismatch');
  const entry = /<entry>([\s\S]*?)<\/entry>/.exec(text)?.[1] || '';
  const ids = [...entry.matchAll(/<id>tag:github\.com,2008:Grit::Commit\/([a-f0-9]{40})<\/id>/g)];
  const dates = [...entry.matchAll(/<updated>([^<]+)<\/updated>/g)];
  if (ids.length !== 1 || dates.length !== 1) throw new Error('Ambiguous root-monitor revision');
  const as_of = dates[0][1], age = now - timestamp(as_of);
  if (age < 0 || age > MAX_AGE) throw new Error('Stale or future root-monitor revision');
  return { sha: ids[0][1], as_of };
}

export function rootSummary(text, asOf) {
  const rows = JSON.parse(text);
  if (!Array.isArray(rows)) throw new Error('Invalid root-monitor database');
  const matches = rows.filter(row => row.slug === SLUG);
  if (matches.length !== 1 || matches[0].name !== SITE.name || matches[0].url !== SITE.url) throw new Error('Root-monitor identity mismatch');
  return validateDaily({ [SLUG]: matches[0] }, asOf);
}

export function rootHistory(text, asOf) {
  const fields = {};
  for (const line of text.trim().split(/\r?\n/)) {
    const match = /^([a-zA-Z]+): (.+)$/.exec(line);
    if (!match || Object.hasOwn(fields, match[1])) throw new Error('Invalid root-monitor history');
    fields[match[1]] = match[2];
  }
  if (fields.url !== SITE.url || fields.generator !== 'Upptime <https://github.com/upptime/upptime>') throw new Error('Root-monitor history identity mismatch');
  const start = timestamp(fields.startTime), updated = timestamp(fields.lastUpdated), end = timestamp(asOf);
  if (start > updated || updated > end || end - updated > MAX_AGE) throw new Error('Invalid root-monitor history coverage');
  return fields;
}

export function rootConfig(text) {
  // Accept the observed flat GitHub API section, never execute YAML expressions.
  const blocks = text.split(/^  - name: /m).slice(1);
  const matches = blocks.filter(block => /^"GitHub API"\s*\n/.test(block));
  if (matches.length !== 1) throw new Error('Root-monitor configuration identity mismatch');
  const lines = matches[0].split(/\r?\n/).filter(line => line.trim() && !/^\s*#/.test(line));
  if (lines.length !== 4 || lines[0] !== '"GitHub API"' || lines[1] !== '    url: https://api.github.com' ||
    lines[2] !== '    category: "Developer Platforms"' || lines[3] !== '    expectedStatusCodes: [200]') throw new Error('Root-monitor scope or success policy changed');
}

export function rootLicense(text) {
  if (!text.split(/\r?\n/).includes(LICENSE)) throw new Error('Root-monitor ODbL permission unavailable');
}

export function createRootHandler({ fetcher = (...args) => fetch(...args), clock = () => Date.now(),
  sleep = ms => new Promise(resolve => setTimeout(resolve, ms)), cacheStore = globalThis.caches?.default } = {}) {
  let data, pending, failure;
  async function network(url) {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt) await sleep(1500);
      const r = await fetcher(url, { method: 'GET', redirect: 'manual', headers: {
        'User-Agent': 'Telegraph-S2-zkasuran-SLA-g45 (ODbL API-root monitor; cached sequential GETs)',
        Accept: 'application/atom+xml, application/json, text/plain' }, signal: AbortSignal.timeout(4000) });
      if (!attempt && (r.status === 429 || r.status >= 500)) { await r.body?.cancel(); continue; }
      if (!r.ok) throw new Error('Root-monitor source HTTP ' + r.status);
      const reader = r.body?.getReader();
      if (!reader) throw new Error('Empty root-monitor source');
      const chunks = []; let size = 0;
      try {
        for (;;) {
          const { value, done } = await reader.read(); if (done) break;
          size += value.byteLength;
          if (size > 256 * 1024) { await reader.cancel(); throw new Error('Root-monitor source too large'); }
          chunks.push(value);
        }
      } finally { reader.releaseLock(); }
      const bytes = new Uint8Array(size); let at = 0;
      for (const chunk of chunks) { bytes.set(chunk, at); at += chunk.byteLength; }
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    }
  }
  const get = createSourceCache(network, { clock, store: cacheStore });
  async function snapshot() {
    const now = clock();
    if (data && now >= data.fetched && now - data.fetched < TTL && now - timestamp(data.as_of) <= MAX_AGE) return data;
    if (failure && now >= failure.at && now - failure.at < 30000) throw failure.error;
    if (!pending) pending = (async () => {
      const feed = await get(FEED, text => rootRevision(text, clock()));
      const revision = rootRevision(feed, clock()), base = REPO + revision.sha + '/';
      const sources = { source: base + 'history/summary.json', history_source: base + 'history/git-hub-api.yml',
        configuration_source: base + '.upptimerc.yml', license_source: base + 'README.md' };
      await sleep(250); await get(sources.license_source, rootLicense);
      await sleep(250); await get(sources.configuration_source, rootConfig);
      await sleep(250); const summary = await get(sources.source, text => rootSummary(text, revision.as_of));
      await sleep(250); const history = await get(sources.history_source, text => rootHistory(text, revision.as_of));
      rootRevision(feed, clock());
      data = { ...revision, ...sources, rows: rootSummary(summary, revision.as_of), history: rootHistory(history, revision.as_of), fetched: get.fetchedAt(sources.source) };
      failure = undefined; return data;
    })();
    try { return await pending; }
    catch (error) { failure = { at: clock(), error }; throw error; }
    finally { pending = undefined; }
  }
  const json = (body, status = 200) => new Response(JSON.stringify(sourceFirst(body)), { status, headers: {
    'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*' } });
  return async request => {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS' } });
    if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405);
    const params = new URL(request.url).searchParams, selection = selectRoot(params);
    const common = { intent: 'SLA_COMPLIANCE_GENERAL', service: (params.get('service') || '').slice(0, 256),
      period: (params.get('period') || '').slice(0, 256), sla_target_pct: null, compliant: null, verdict: 'Insufficient information' };
    if (!selection) return json({ ...common, error: 'unsupported_measurement', summary: 'No verified API-root measurement for this service and period.' }, 422);
    try {
      const observed = await snapshot(), end = timestamp(observed.as_of), start = timestamp(observed.history.startTime);
      if (!selection.calendar && end - selection.seconds * 1000 < start) throw unsupported('Requested lookback predates API-root monitoring start');
      const derived = selection.reported ? reportedMonthValue(observed, selection, observed.history) : selection.calendar ? calendarWindow(observed, selection, observed.history) :
        fixedWindow(observed, selection, { allowAmbiguous: true });
      if (clock() < end || clock() - end > MAX_AGE) throw new Error('Root-monitor source expired');
      const ambiguous = derived.uptime_pct === null;
      // Round range endpoints outwards for display; never disguise an interval as a point.
      const percentage = ambiguous ? `${(Math.floor(derived.uptime_pct_bounds[0] * 1000000) / 1000000).toFixed(6)}% to ${(Math.ceil(derived.uptime_pct_bounds[1] * 1000000) / 1000000).toFixed(6)}%` : derived.uptime_pct.toFixed(2) + '%';
      return json({ ...common, service: SITE.service, period: selection.period, ...derived,
        summary: `${percentage} ${selection.reported ? 'Upptime-reported availability' : 'availability ' + (ambiguous ? 'range' : 'estimate')} for https://api.github.com from levonk/status's public HTTP monitor, ${selection.period}, as of ${observed.as_of}. ${selection.reported ? 'Published uptimeMonth: calendar-month incident lookback with a 2628288-second denominator, not a fixed 30-day estimate. Exact calculation-time window endpoints are not published.' : selection.calendar ? `${derived.downtime_minutes} source-rounded incident minutes over ${derived.nominal_window_minutes} nominal minutes; source-calendar dates ${derived.window_start_date} to ${derived.window_end_date_exclusive} (end exclusive), timezone unpublished.` : `Fixed window ${derived.window_start} to ${derived.window_end}; ${ambiguous ? 'first-day allocation is unknown, so uptime_pct is null; no unique two-decimal point estimate is supported' : 'partial-day allocation is bounded and agrees at two decimals'}.`} Failures include this observer's network or rate-limit failures, not necessarily provider-wide outages. This is API-root HTTP-200 availability, not all GitHub API operations or contractual SLA compliance; no applicable target is known.`,
        measurement_basis: selection.reported ? 'Single unauthenticated API-root HTTP-200 monitor; published monthly incident statistic, not provider-wide availability' : 'Single unauthenticated API-root HTTP-200 monitor; estimate from rounded daily incident minutes, not provider-wide availability',
        monitored_url: SITE.url, monitor: 'levonk/status (Upptime)', observer_failure_scope: 'Includes observer network, HTTP error and rate-limit failures',
        source: observed.source, source_field: selection.key, source_revision: observed.sha,
        source_as_of: observed.as_of, as_of: observed.as_of, source_fetched_at: new Date(observed.fetched).toISOString(),
        source_monitor_started_at: observed.history.startTime, source_monitor_updated_at: observed.history.lastUpdated,
        history_source: observed.history_source, configuration_source: observed.configuration_source,
        source_database: { license: 'ODbL-1.0', source: observed.source, records: [observed.rows[SLUG]] },
        data_license: 'ODbL-1.0', data_license_url: 'https://opendatacommons.org/licenses/odbl/1-0/', license_source: observed.license_source,
        attribution: 'Contains information from levonk/status public monitoring history, made available under the Open Database License (ODbL). https://github.com/levonk/status' });
    } catch (error) {
      const missing = error.code === 'unsupported_measurement';
      return json({ ...common, error: missing ? 'unsupported_measurement' : 'source_unavailable', detail: String(error.message).slice(0, 160),
        summary: 'No valid, fresh API-root monitoring measurement could be verified for these dates. No uptime or SLA target is invented.' }, missing ? 422 : 503);
    }
  };
}

export const handleRoot = createRootHandler();
