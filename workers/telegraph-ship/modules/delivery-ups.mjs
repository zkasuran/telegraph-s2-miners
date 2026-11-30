// Code MIT; structured UPS upper-bound data derived from CC-BY-SA-4.0 text.
import snapshot from './delivery-ups-facts.mjs';

export const UPS_WIKI = 'https://en.wikipedia.org/wiki/United_Parcel_Service';
export const UPS_CHECK = 'https://www.pitneybowes.com/us/blog/ups-shipping-options.html';
const CACHE_KEY = 'https://telegraph-ship.margyn.workers.dev/_internal/ups-window-sources-v1';
const ATTEMPT_KEY = CACHE_KEY + '-attempt';
const REFRESH_MS = 6 * 3600000;
const MAX_AGE_MS = 7 * 86400000;
let pending;
let lastAttempt = 0;

export function upsService(carrier) {
  const text = carrier.trim().toLowerCase().replace(/[®™]/g, '').replace(/[_-]/g, ' ').replace(/\s+/g, ' ');
  const services = {
    'ups ground': 'ground',
    'ups 3 day select': 'three_day',
    'ups 2nd day air': 'second_day',
    'ups next day air': 'next_day',
    'ups next day air saver': 'next_day_saver',
    'ups next day air early': 'next_day_early',
    'ups worldwide expedited': 'worldwide_expedited',
  };
  return Object.hasOwn(services, text) ? services[text] : null;
}

function plain(html) {
  return html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ')
    .replace(/[®™]/g, '').replace(/\s+/g, ' ');
}

function count(word) {
  const words = {one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7};
  const text = word.toLowerCase();
  if (Object.hasOwn(words, text)) return words[text];
  return /^\d+$/.test(text) ? Number(text) : NaN;
}

// Exact publisher-specific statements, not search summaries or generated text.
// The licensed page provides upper bounds only; no minimum is fabricated.
export function extractUPSFacts(wiki, publisher, now = new Date().toISOString()) {
  const a = plain(wiki), b = plain(publisher);
  const ground = /UPS Ground for day-definite delivery\. Can take up to (\w+) days\./.exec(a);
  const three = /UPS 3-Day Select for less-sensitive express shipments\.[\s\S]{0,350}?can take up to (\w+) days\./.exec(a);
  const two = /UPS 2nd Day Air for packages that must arrive within (\w+) days\./.exec(a);
  const revision = /"wgRevisionId":(\d+)/.exec(wiki);
  const pbGround = /UPS\s+Ground shipping is a cost-effective domestic shipping option that makes deliveries in (\w+) to (\w+) business days\./.exec(b);
  const pbThree = /UPS 3 Day Select[\s\S]{0,350}?arrive by the (\w+) business day\./.exec(b);
  const pbTwo = /For getting a package to a commercial destination in (\w+) business days, businesses can use UPS 2nd Day Air/.exec(b);
  const pbNext = /Which UPS shipping services offer overnight shipping in (\w+) business day\?[\s\S]{0,5000}?Which UPS shipping services offer overnight shipping in two business days\?/.exec(b);
  const ordinals = {first: 1, second: 2, third: 3, fourth: 4, fifth: 5};
  const international = /UPS Worldwide Expedited for all international shipments usually delivered within (\d+)-(\d+) business days/.exec(a);
  const pbInternational = /Worldwide Expedited guarantees end of day arrival in (\w+) to (\w+) business days/.exec(b);
  if (!international || !pbInternational ||
      Number(international[1]) !== count(pbInternational[1]) ||
      Number(international[2]) !== count(pbInternational[2]) ||
      Number(international[1]) < 1 || Number(international[1]) > Number(international[2]) ||
      Number(international[2]) > 365) throw new Error('UPS international source disagreement or changed layout');
  if (!ground || !three || !two || !revision || !pbGround || !pbThree || !pbTwo || !pbNext) throw new Error('UPS source layout changed');
  const values = [count(ground[1]), count(three[1]), count(two[1])];
  const checks = [count(pbGround[2]), ordinals[pbThree[1].toLowerCase()], count(pbTwo[1])];
  if (values.some((v, i) => !Number.isInteger(v) || v < 1 || v > 365 || v !== checks[i])) throw new Error('UPS source disagreement');
  const next = count(pbNext[1]);
  if (next !== 1 || !/Next Day Air Saver: guaranteed overnight shipping with afternoon delivery/.test(a) ||
      !/Next Day Air : guaranteed overnight delivery/.test(a) || !/Next Day Air Early : guaranteed overnight shipping/.test(a) ||
      ['UPS Next Day Air Early', 'UPS Next Day Air', 'UPS Next Day Saver'].some(name => !pbNext[0].includes(name))) throw new Error('UPS overnight source disagreement');
  const names = ['UPS Ground', 'UPS 3 Day Select', 'UPS 2nd Day Air', 'UPS Next Day Air', 'UPS Next Day Air Saver', 'UPS Next Day Air Early'];
  const keys = ['ground', 'three_day', 'second_day', 'next_day', 'next_day_saver', 'next_day_early'];
  const maxima = [...values, next, next, next];
  const services = Object.fromEntries(keys.map((key, i) => [key, {carrier: names[i], max: maxima[i]}]));
  services.worldwide_expedited = {carrier: 'UPS Worldwide Expedited', min: Number(international[1]),
    max: Number(international[2]), scope: 'international'};
  return {services,
    unit: 'business days', as_of: now, data_license: 'CC-BY-SA-4.0',
    license_url: 'https://creativecommons.org/licenses/by-sa/4.0/',
    attribution: 'United Parcel Service Wikipedia contributors; domestic upper bounds and Worldwide Expedited international range extracted into structured data. Business-day units and bounds independently cross-checked with Pitney Bowes. Modified representation; no endorsement.',
    scope: 'Published standard service estimates for eligible contiguous-US domestic or Worldwide Expedited international lanes; not route-specific availability or a guaranteed arrival. Domestic minima are unknown.',
    sources: [{url: `https://en.wikipedia.org/w/index.php?title=United_Parcel_Service&oldid=${revision[1]}`,
      retrieval_url: UPS_WIKI, role: 'CC BY-SA licensed domestic upper bounds and international service range', fetched_at: now},
      {url: UPS_CHECK, role: 'independent publisher business-day/unit cross-check; prose not reproduced', fetched_at: now}]};
}

export function validUPS(facts, maxAge = MAX_AGE_MS) {
  const age = Date.now() - Date.parse(facts?.as_of);
  return Number.isFinite(age) && age >= -60000 && age <= maxAge && facts?.unit === 'business days' &&
    facts.sources?.length === 2 && Object.keys(snapshot.services).every(key =>
      Number.isInteger(facts.services?.[key]?.max) && facts.services[key].max >= 1 && facts.services[key].max <= 365) &&
    Number.isInteger(facts.services?.worldwide_expedited?.min) && facts.services.worldwide_expedited.min >= 1 &&
    facts.services.worldwide_expedited.min <= facts.services.worldwide_expedited.max &&
    facts.services.worldwide_expedited.scope === 'international';
}

async function source(url) {
  const response = await fetch(url, {headers: {'user-agent': 'ShipWireDeliveryWindow/4.0 (zkasuran Telegraph public-source verification)'},
    signal: AbortSignal.timeout(8000)});
  if (!response.ok) throw new Error(`UPS source HTTP ${response.status}`);
  const raw = await response.text();
  if (raw.length > 1500000) throw new Error('oversized UPS source');
  return raw;
}

async function refresh(cache) {
  if (!pending) pending = (async () => {
    let attempted = lastAttempt;
    if (cache) {
      const record = await cache.match(ATTEMPT_KEY);
      if (record) attempted = Math.max(attempted, Number(await record.text()) || 0);
    }
    if (Date.now() - attempted < 3600000) throw new Error('UPS source retry backoff');
    lastAttempt = Date.now();
    if (cache) await cache.put(ATTEMPT_KEY, new Response(String(lastAttempt), {headers: {'cache-control': 'public, max-age=3600'}}));
    const wiki = await source(UPS_WIKI);
    await new Promise(resolve => setTimeout(resolve, 800));
    const publisher = await source(UPS_CHECK);
    const facts = extractUPSFacts(wiki, publisher);
    for (const [i, raw] of [wiki, publisher].entries()) {
      facts.sources[i].sha256 = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))),
        b => b.toString(16).padStart(2, '0')).join('');
    }
    if (cache) await cache.put(CACHE_KEY, new Response(JSON.stringify(facts), {headers: {'content-type': 'application/json', 'cache-control': 'public, max-age=21600'}}));
    return facts;
  })().finally(() => { pending = undefined; });
  return pending;
}

export async function currentUPS(ctx) {
  const cache = globalThis.caches?.default;
  let facts = snapshot;
  if (cache) {
    try {
      const response = await cache.match(CACHE_KEY);
      if (response) {
        const cached = await response.json();
        if (validUPS(cached) && Date.parse(cached.as_of) >= Date.parse(snapshot.as_of)) facts = cached;
      }
    } catch { /* Retain the dated, source-verified bundled snapshot. */ }
  }
  if (!validUPS(facts)) return refresh(cache);
  if (!validUPS(facts, REFRESH_MS) && ctx?.waitUntil) ctx.waitUntil(refresh(cache).catch(() => undefined));
  return facts;
}
