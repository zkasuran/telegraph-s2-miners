// Additional exact HTTP scopes from levonk/status's ODbL-1.0 history.
// No provider-wide availability or customer-contract result is inferred.
import { timestamp, validateDaily, fixedWindow, calendarDefinition, calendarWindow, elapsedDefinition, reportedMonthDefinition, reportedMonthValue, sourceFirst } from './sla-upptime.mjs';
import { FEED, rootRevision, rootLicense } from './sla-github-root.mjs';
import { createSourceCache } from './sla-source-cache.mjs';
import { EXTRA_MONITORS } from './sla-extra-monitors.mjs';
const REPO = 'https://raw.githubusercontent.com/levonk/status/';
const TTL = 300000, MAX_AGE = 36 * 3600000;
export const MONITORS = Object.freeze({
  'git-hub': { name: 'GitHub', service: 'GitHub homepage', url: 'https://github.com', category: 'Developer Platforms', codes: [200, 301, 302] },
  instagram: { name: 'Instagram', service: 'Instagram homepage', url: 'https://www.instagram.com', category: 'Social Networks', codes: [200, 301, 302] },
  'tik-tok': { name: 'TikTok', service: 'TikTok homepage', url: 'https://www.tiktok.com', category: 'Social Networks', codes: [200, 301, 302] },
  'you-tube': { name: 'YouTube', service: 'YouTube homepage', url: 'https://www.youtube.com', category: 'Social Networks', codes: [200, 301, 302] },
  telegram: { name: 'Telegram', service: 'Telegram homepage', url: 'https://telegram.org', category: 'Social Networks', codes: [200, 301, 302] },
  'amazon-web-services': { name: 'Amazon Web Services', service: 'AWS homepage', url: 'https://aws.amazon.com', category: 'Cloud Providers', codes: [200, 301, 302] },
  'google-dns-8-8-8-8': { name: 'Google DNS (8.8.8.8)', service: 'Google DNS levonk.com A query', url: 'https://dns.google/resolve?name=levonk.com&type=A', category: 'DNS', codes: [200] },
  discord: { name: 'Discord', service: 'Discord gateway endpoint', url: 'https://discord.com/api/v10/gateway', category: 'Social Networks', codes: [200] },
  ...EXTRA_MONITORS,
});

export function selectMonitor(params) {
  if (params.getAll('service').length !== 1 || params.getAll('period').length !== 1) return null;
  const service = params.get('service').trim().toLowerCase().replace(/\s+/g, ' ');
  // A redundant label and URL are accepted only when BOTH identify the same
  // configured monitor, including its exact path/query. No supplied URL is fetched.
  const slug = Object.keys(MONITORS).find(key => {
    const label = MONITORS[key].service.toLowerCase(), url = MONITORS[key].url.toLowerCase();
    return service === label || service === url || service === `${label} (${url})`
      || service === `${label} ${url}` || service === `[${label}](${url})`;
  });
  if (!slug) return null;
  const period = params.get('period').trim().toLowerCase().replace(/\s+/g, ' ');
  const fixed = /^last ([1-9]\d{0,2}) days?$/.exec(period);
  const days = period === 'last 24 hours' ? 1 : fixed ? Number(fixed[1]) : null;
  const calendar = calendarDefinition(period);
  // The same bounded elapsed-duration calculation is valid for these exact
  // monitors; preserve all existing whole-day and source-calendar selections.
  const elapsed = elapsedDefinition(period);
  const reported = reportedMonthDefinition(period);
  return reported ? { slug, period, ...reported } : calendar ? { slug, period, ...calendar } : days && days <= 365 ?
    { slug, period, days, seconds: days * 86400, key: 'dailyMinutesDown' } :
    elapsed ? { slug, period, ...elapsed } : null;
}

export function monitorConfig(text) {
  if (!/^owner: levonk$/m.test(text) || !/^repo: status$/m.test(text)) throw new Error('Monitor repository identity changed');
  const section = text.split('\nsites:\n');
  if (section.length !== 2) throw new Error('Ambiguous monitor sites section');
  const blocks = section[1].split('\nstatus-website:')[0].split(/^  - name: /m).slice(1);
  for (const site of Object.values(MONITORS)) {
    const selected = blocks.filter(block => block.split(/\r?\n/)[0] === JSON.stringify(site.name));
    if (selected.length !== 1) throw new Error('Monitor configuration identity mismatch');
    const lines = selected[0].split(/\r?\n/).filter(line => line.trim() && !/^\s*#/.test(line));
    const expected = [JSON.stringify(site.name), '    url: ' + site.url, '    category: ' + JSON.stringify(site.category),
      ...(site.headers ? ['    headers:', ...site.headers.map(header => '      - ' + JSON.stringify(header))] : []),
      '    expectedStatusCodes: [' + site.codes.join(', ') + ']'];
    if (JSON.stringify(lines) !== JSON.stringify(expected)) throw new Error('Monitor URL, credentials or success policy changed');
  }
}

export function monitorSummary(text, asOf) {
  const rows = JSON.parse(text), selected = {};
  if (!Array.isArray(rows)) throw new Error('Invalid monitor database');
  for (const [slug, site] of Object.entries(MONITORS)) {
    const matches = rows.filter(row => row.slug === slug);
    if (matches.length !== 1 || matches[0].name !== site.name || matches[0].url !== site.url) throw new Error('Monitor database identity mismatch');
    selected[slug] = matches[0];
  }
  return validateDaily(selected, asOf);
}

export function monitorHistory(text, slug, asOf) {
  const fields = {};
  for (const line of text.trim().split(/\r?\n/)) {
    const match = /^([a-zA-Z]+): (.+)$/.exec(line);
    if (!match || Object.hasOwn(fields, match[1])) throw new Error('Invalid monitor history');
    fields[match[1]] = match[2];
  }
  if (fields.url !== MONITORS[slug].url || fields.generator !== 'Upptime <https://github.com/upptime/upptime>') throw new Error('Monitor history identity mismatch');
  const start = timestamp(fields.startTime), updated = timestamp(fields.lastUpdated), end = timestamp(asOf);
  if (start > updated || updated > end || end - updated > MAX_AGE) throw new Error('Invalid monitor history coverage');
  return fields;
}

export function serializeMonitor(body) {
  const presented = sourceFirst(body);
  if (body.status_acceptance_only !== true) return presented;
  // Expose the canonical measurement and its HTTP-only qualification before the
  // long explanation. Preserve every field/value and the registered summary.
  const keys = ['uptime_pct', 'service', 'period', 'status_acceptance_only',
    'expected_status_codes', 'sla_target_pct', 'compliant', 'source_as_of', 'summary'];
  return { ...Object.fromEntries(keys.filter(key => Object.hasOwn(presented, key)).map(key => [key, presented[key]])),
    ...Object.fromEntries(Object.entries(presented).filter(([key]) => !keys.includes(key))) };
}

export function createMonitorHandler({ fetcher = (...args) => fetch(...args), clock = () => Date.now(),
  sleep = ms => new Promise(resolve => setTimeout(resolve, ms)), cacheStore = globalThis.caches?.default } = {}) {
  let data, pending, failure;
  async function network(url) {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt) await sleep(1500);
      const response = await fetcher(url, { method: 'GET', redirect: 'manual', headers: {
        'User-Agent': 'Telegraph-S2-zkasuran-SLA-g48 (ODbL HTTP history; cached sequential GETs)',
        Accept: 'application/atom+xml, application/json, text/plain' }, signal: AbortSignal.timeout(4000) });
      if (!attempt && (response.status === 429 || response.status >= 500)) { await response.body?.cancel(); continue; }
      if (!response.ok) throw new Error('Monitor source HTTP ' + response.status);
      const reader = response.body?.getReader();
      if (!reader) throw new Error('Empty monitor source');
      const chunks = []; let size = 0;
      try {
        for (;;) {
          const { value, done } = await reader.read(); if (done) break;
          size += value.byteLength;
          if (size > 256 * 1024) { await reader.cancel(); throw new Error('Monitor source too large'); }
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
      const sources = { source: base + 'history/summary.json', configuration_source: base + '.upptimerc.yml', license_source: base + 'README.md' };
      await sleep(250); await get(sources.license_source, rootLicense);
      await sleep(250); await get(sources.configuration_source, monitorConfig);
      await sleep(250); const summary = await get(sources.source, text => monitorSummary(text, revision.as_of));
      rootRevision(feed, clock());
      data = { ...revision, ...sources, rows: monitorSummary(summary, revision.as_of), fetched: get.fetchedAt(sources.source), histories: {}, historyPending: {} };
      failure = undefined; return data;
    })();
    try { return await pending; }
    catch (error) { failure = { at: clock(), error }; throw error; }
    finally { pending = undefined; }
  }
  async function historyFor(observed, slug) {
    if (observed.histories[slug]) return observed.histories[slug];
    if (!observed.historyPending[slug]) observed.historyPending[slug] = (async () => {
      const source = REPO + observed.sha + '/history/' + slug + '.yml';
      await sleep(250);
      const text = await get(source, value => monitorHistory(value, slug, observed.as_of));
      return observed.histories[slug] = { ...monitorHistory(text, slug, observed.as_of), source };
    })();
    try { return await observed.historyPending[slug]; }
    finally { delete observed.historyPending[slug]; }
  }
  const json = (body, status = 200) => new Response(JSON.stringify(serializeMonitor(body)), { status, headers: {
    'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*' } });
  return async request => {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS' } });
    if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405);
    const params = new URL(request.url).searchParams, selection = selectMonitor(params);
    const common = { intent: 'SLA_COMPLIANCE_GENERAL', service: (params.get('service') || '').slice(0, 256),
      period: (params.get('period') || '').slice(0, 256), sla_target_pct: null, compliant: null, verdict: 'Insufficient information' };
    if (!selection) return json({ ...common, error: 'unsupported_measurement', summary: 'No verified measurement for this exact monitored endpoint and period.' }, 422);
    try {
      const observed = await snapshot(), history = await historyFor(observed, selection.slug), site = MONITORS[selection.slug];
      const end = timestamp(observed.as_of), start = timestamp(history.startTime);
      if (!selection.calendar && end - selection.seconds * 1000 < start) throw Object.assign(new Error('Requested window predates this monitor'), { code: 'unsupported_measurement' });
      const derived = selection.reported ? reportedMonthValue(observed, selection, history) : selection.calendar ? calendarWindow(observed, selection, history) : fixedWindow(observed, selection, { allowAmbiguous: true });
      if (clock() < end || clock() - end > MAX_AGE) throw new Error('Monitor source expired');
      const ambiguous = derived.uptime_pct === null;
       const percentage = ambiguous ? `${(Math.floor(derived.uptime_pct_bounds[0] * 1000000) / 1000000).toFixed(6)}% to ${(Math.ceil(derived.uptime_pct_bounds[1] * 1000000) / 1000000).toFixed(6)}%` : derived.uptime_pct.toFixed(2) + '%';
      const added = Object.hasOwn(EXTRA_MONITORS, selection.slug);
      const policyNote = added ? ' Only HTTP status acceptance is measured; response bodies, DNS answer correctness, valid credentials, model inference, file operations and customer SLA eligibility are not verified.' +
        (site.codes.some(code => code >= 400) ? ' Configured error responses (including ' + site.codes.filter(code => code >= 400).join(', ') + ') count as reachable here, not successful authenticated operations.' : '') : '';
      return json({ ...common, service: site.service, period: selection.period, ...derived,
        summary: `${percentage} ${selection.reported ? 'Upptime-reported availability' : 'availability ' + (ambiguous ? 'range' : 'estimate')} for ${site.url}, ${selection.period}, as of ${observed.as_of}, from levonk/status's public monitor. Expected HTTP statuses: ${site.codes.join(', ')}.${selection.reported ? ' Published uptimeMonth: calendar-month incident lookback with a 2628288-second denominator, not a fixed 30-day estimate. Exact calculation-time window endpoints are not published.' : selection.calendar ? ` Complete source-calendar dates ${derived.window_start_date} to ${derived.window_end_date_exclusive} (end exclusive); ${derived.downtime_minutes} source-rounded incident minutes over ${derived.nominal_window_minutes} nominal minutes; timezone unpublished.` : ` Fixed window ${derived.window_start} to ${derived.window_end}; ${ambiguous ? 'first-day allocation is unknown, so no unique two-decimal point is supported and uptime_pct is null' : 'partial-day allocation bounds agree at two decimals'}.`} This observer's network, HTTP errors or rate limits can cause failures. The measurement concerns only this URL and accepted statuses, not all provider products, successful authenticated operations, or contractual SLA compliance; no applicable target is known.${policyNote}`,
        ...(added ? { monitor_request_headers: site.headers || [], status_acceptance_only: true,
          accepted_error_status_codes: site.codes.filter(code => code >= 400), measurement_limitations: policyNote.trim() } : {}),
        measurement_basis: selection.reported ? 'Single public HTTP monitor; published monthly incident statistic with configured accepted statuses, not provider-wide availability' : 'Single public HTTP monitor; estimate from rounded daily incident minutes and configured accepted statuses, not provider-wide availability',
        monitored_url: site.url, expected_status_codes: site.codes, monitor: 'levonk/status (Upptime)',
        observer_failure_scope: 'Includes observer network, HTTP error and rate-limit failures; accepted redirects are not proof that a product operation succeeded',
        source: observed.source, source_field: selection.key, source_revision: observed.sha, source_as_of: observed.as_of, as_of: observed.as_of,
        source_fetched_at: new Date(observed.fetched).toISOString(), source_monitor_started_at: history.startTime, source_monitor_updated_at: history.lastUpdated,
        history_source: history.source, configuration_source: observed.configuration_source, license_source: observed.license_source,
        source_database: { license: 'ODbL-1.0', source: observed.source, records: [observed.rows[selection.slug]] },
        data_license: 'ODbL-1.0', data_license_url: 'https://opendatacommons.org/licenses/odbl/1-0/',
        attribution: 'Contains information from levonk/status public monitoring history, made available under the Open Database License (ODbL). https://github.com/levonk/status' });
    } catch (error) {
      const missing = error.code === 'unsupported_measurement';
      return json({ ...common, error: missing ? 'unsupported_measurement' : 'source_unavailable', detail: String(error.message).slice(0, 160),
        summary: 'No valid monitoring measurement could be verified for this exact scope and period. No uptime or SLA target is invented.' }, missing ? 422 : 503);
    }
  };
}

export const handleMonitor = createMonitorHandler();
