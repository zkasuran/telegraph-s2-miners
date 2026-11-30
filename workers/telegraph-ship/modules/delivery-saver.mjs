// Code MIT. Structured service targets derived from CC-BY-SA-4.0 Wikipedia data.
import snapshot from './delivery-saver-facts.mjs';

export const SAVER_WIKI = 'https://en.wikipedia.org/wiki/United_Parcel_Service';
export const SAVER_CHECK = 'https://www.pitneybowes.com/us/blog/ups-shipping-options.html';
const CACHE_KEY = 'https://telegraph-ship.margyn.workers.dev/_internal/ups-saver-sources-v1';
const ATTEMPT_KEY = CACHE_KEY + '-attempt';
const MAX_AGE_MS = 7 * 86400000;
const REFRESH_MS = 6 * 3600000;
let pending, lastAttempt = 0;

export function saverService(carrier) {
  return typeof carrier === 'string' && carrier.trim().toLowerCase().replace(/[®™]/g, '')
    .replace(/[_-]/g, ' ').replace(/\s+/g, ' ') === 'ups worldwide saver';
}

function plain(html) {
  return html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ')
    .replace(/[®™]/g, '').replace(/\s+/g, ' ');
}

export function extractSaverFacts(wiki, publisher, now = new Date().toISOString()) {
  const a = plain(wiki), b = plain(publisher);
  const revision = /"wgRevisionId":(\d+)/.exec(wiki);
  const licensed = /UPS Worldwide Saver , also for all international shipments usually delivered overnight to Canada, (\d+) Days to Mexico, Latin America, and Europe, and (\d+) or more days to the rest of the world/.exec(a);
  // Bound the independent passage to this service, not Express or Express Plus.
  const start = b.indexOf('UPS Worldwide Saver You can make reliable international deliveries');
  const end = start >= 0 ? b.indexOf('UPS Worldwide Expedited', start) : -1;
  const section = start >= 0 && end > start ? b.slice(start, end) : '';
  const canada = /Next day delivery to Canada and for documents to Mexico\./.exec(section);
  const europe = /(\w+)-day delivery to Europe and Latin America\./.exec(section);
  const words = {one: 1, two: 2, three: 3, four: 4, five: 5};
  const europeDays = europe && words[europe[1].toLowerCase()];
  if (!revision || !licensed || !canada || !europe || !Number.isInteger(europeDays) ||
      Number(licensed[1]) !== europeDays || europeDays < 1 || europeDays > 365 ||
      Number(licensed[2]) < 1 || Number(licensed[2]) > 365) {
    throw new Error('Worldwide Saver source disagreement or changed layout');
  }
  return {carrier: 'UPS Worldwide Saver', unit: 'business days', as_of: now,
    targets: {CA: {max: 1}, GB: {max: europeDays}, FR: {max: europeDays}},
    scope: 'Conditional published service targets for eligible contiguous-US-origin exports to Canada, United Kingdom or France. Not a lane quote, universal upper bound, actual transit measurement or guaranteed parcel arrival; minimum unknown.',
    data_license: 'CC-BY-SA-4.0', license_url: 'https://creativecommons.org/licenses/by-sa/4.0/',
    attribution: 'United Parcel Service Wikipedia contributors; Worldwide Saver geographic service targets extracted into structured data. Units and targets cross-checked with Pitney Bowes. Modified representation; no endorsement.',
    sources: [{url: `https://en.wikipedia.org/w/index.php?title=United_Parcel_Service&oldid=${revision[1]}`,
      retrieval_url: SAVER_WIKI, role: 'CC BY-SA licensed Worldwide Saver geographic service targets', fetched_at: now},
    {url: SAVER_CHECK, role: 'Independent named-service/business-day target cross-check; prose not reproduced', fetched_at: now}]};
}

export function validSaver(facts, maxAge = MAX_AGE_MS) {
  const age = Date.now() - Date.parse(facts?.as_of);
  return Number.isFinite(age) && age >= -60000 && age <= maxAge &&
    facts?.carrier === 'UPS Worldwide Saver' && facts?.unit === 'business days' &&
    facts.sources?.length === 2 && facts.sources.every(s => /^https:\/\//.test(s.url) && /^[a-f0-9]{64}$/.test(s.sha256)) &&
    Object.keys(facts.targets || {}).sort().join(',') === 'CA,FR,GB' &&
    ['CA', 'GB', 'FR'].every(c => Number.isInteger(facts.targets[c].max) && facts.targets[c].max >= 1 &&
      facts.targets[c].max <= 365 && facts.targets[c].min === undefined);
}

async function source(url) {
  const r = await fetch(url, {headers: {'user-agent': 'ShipWireDeliveryWindow/8.0 (zkasuran Telegraph public-source verification)'},
    signal: AbortSignal.timeout(8000)});
  if (!r.ok) throw new Error(`Saver source HTTP ${r.status}`);
  const text = await r.text();
  if (text.length > 1500000) throw new Error('Oversized Saver source');
  return text;
}

async function refresh(cache) {
  if (!pending) pending = (async () => {
    let attempted = lastAttempt;
    if (cache) {
      const record = await cache.match(ATTEMPT_KEY);
      if (record) attempted = Math.max(attempted, Number(await record.text()) || 0);
    }
    if (Date.now() - attempted < 3600000) throw new Error('Saver source retry backoff');
    lastAttempt = Date.now();
    if (cache) await cache.put(ATTEMPT_KEY, new Response(String(lastAttempt), {headers: {'cache-control': 'public, max-age=3600'}}));
    const wiki = await source(SAVER_WIKI);
    await new Promise(resolve => setTimeout(resolve, 800));
    const publisher = await source(SAVER_CHECK);
    const facts = extractSaverFacts(wiki, publisher);
    for (const [i, raw] of [wiki, publisher].entries()) {
      facts.sources[i].sha256 = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))),
        b => b.toString(16).padStart(2, '0')).join('');
    }
    if (!validSaver(facts)) throw new Error('Invalid refreshed Saver facts');
    if (cache) await cache.put(CACHE_KEY, new Response(JSON.stringify(facts),
      {headers: {'content-type': 'application/json', 'cache-control': 'public, max-age=21600'}}));
    return facts;
  })().finally(() => { pending = undefined; });
  return pending;
}

export async function currentSaver(ctx) {
  const cache = globalThis.caches?.default;
  let facts = snapshot;
  if (cache) {
    try {
      const response = await cache.match(CACHE_KEY);
      if (response) {
        const cached = await response.json();
        if (validSaver(cached) && Date.parse(cached.as_of) >= Date.parse(snapshot.as_of)) facts = cached;
      }
    } catch { /* Retain the explicitly dated audited snapshot. */ }
  }
  if (!validSaver(facts)) return refresh(cache);
  if (!validSaver(facts, REFRESH_MS) && ctx?.waitUntil) ctx.waitUntil(refresh(cache).catch(() => undefined));
  return facts;
}
