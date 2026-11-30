// Code: MIT. Embedded/retrieved range data: CC-BY-SA-4.0.
import snapshot from './delivery-facts.mjs';
import geography from './delivery-geography.mjs';
import aliases from './delivery-aliases.mjs';
import {upsService, currentUPS} from './delivery-ups.mjs';
import {internationalCountry, internationalGeography} from './delivery-international.mjs';
import {postalPlace, postalGeography} from './delivery-postal.mjs';
import {saverService, currentSaver} from './delivery-saver.mjs';

const INTENT = 'DELIVERY_WINDOW_VERIFY_GENERAL';
const WIKI = 'https://en.wikipedia.org/wiki/FedEx_Ground';
const OFFICIAL = 'https://developer.fedex.com/api/en-us/catalog/ship/v1/docs.html';
const LICENSE = 'https://creativecommons.org/licenses/by-sa/4.0/';
const SOURCE_UA = 'ShipWireDeliveryWindow/1.0 (zkasuran Telegraph source verification; https://telegraph-ship.margyn.workers.dev/)';
const CACHE_KEY = 'https://telegraph-ship.margyn.workers.dev/_internal/fedex-ground-sources-v1';
const ATTEMPT_KEY = CACHE_KEY + '-attempt';
const REFRESH_MS = 6 * 60 * 60 * 1000;
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const SUBJECT_KEYS = ['question', 'query', 'q', 'text', 'input', 'content', 'shipment',
  'description', 'scenario', 'claim', 'message', 'details', 'sla', 'window'];
let pending;
let lastAttempt = 0;

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store',
    'access-control-allow-origin': '*'},
});
const normalize = s => s.trim().toLowerCase().replace(/[®™]/g, '').replace(/\s+/g, ' ');
// Longest suffix first: multiword state names must stay intact. These names
// come from the existing licensed US admin index, not a heuristic geocoder.
const stateSuffixes = Object.keys(geography.states)
  .filter(name => /^[a-z]+(?: [a-z]+)*$/.test(name))
  .sort((a, b) => b.length - a.length);
const bounded = (s, limit) => typeof s === 'string' && new TextEncoder().encode(s).length <= limit;
const validInput = input => input && bounded(input.carrier, 256) && bounded(input.route, 256) &&
  input.carrier.trim().length > 0 && input.route.trim().length > 0;
// Inquiry recognition must not depend on whether its route can receive a number.
// A recognized service with an unsupported or qualified route is still an inquiry.
const knownService = carrier => upsService(carrier) || saverService(carrier) ||
  /^(?:fedex ground|fedex_ground)$/.test(normalize(carrier));

// Inquiry-only product names, not evidence for numeric delivery windows.
// PRC Mail Classification Schedule through 2026-07-12, §§2100.1/2105/2110/2125:
// https://www.prc.gov/sites/default/files/mcs/MCS%20Through%2007122026.docx
// Fetched 2026-11-06; SHA-256 1e536f7115a1ec2a1fa4c1b2bf5e080a7df03466b331704b23367882c41f8fa8.
const inquiryOnlyServices = new Set(['usps ground advantage', 'usps priority mail', 'usps priority mail express']);
const knownInquiryService = carrier => knownService(carrier) || inquiryOnlyServices.has(normalize(carrier));

export function postalRegion(code) {
  const value = Number(code);
  for (const [region, ranges] of Object.entries(geography.postal_ranges)) {
    let lo = 0, hi = ranges.length / 2;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (ranges[mid * 2] <= value) lo = mid + 1;
      else hi = mid;
    }
    if (lo > 0 && value <= ranges[(lo - 1) * 2 + 1]) return region;
  }
  return null;
}

// Published region scopes and a licensed, exact city/state lookup. No guessed
// ambiguous city resolution or invented ZIP-pair transit time. City/state
// pairs must occur in the US dataset; a bare short state/country code fails.
export function region(value) {
  const text = normalize(value);
  const completePostalPlace = postalPlace(text);
  if (completePostalPlace) return completePostalPlace.region;
  if (/^(?:contiguous (?:united states|u\.?s\.?)|contiguous 48 states|lower 48 states|us48)$/.test(text)) return 'contiguous';
  if (/^(?:alaska|alaska, (?:united states|usa|us)|us-ak)$/.test(text)) return 'alaska';
  if (/^(?:hawaii|hawaii, (?:united states|usa|us)|us-hi)$/.test(text)) return 'hawaii';
  // A full US state name is explicit geography. A short state code alone can
  // be a country code, so it still needs a US marker or a verified city.
  if (text.length > 2 && Object.hasOwn(geography.states, text)) {
    const state = geography.states[text];
    return state === 'AK' ? 'alaska' : state === 'HI' ? 'hawaii' : 'contiguous';
  }
  const tokens = text.split(',').map(v => v.trim());
  let explicitUS = /^(?:united states|united states of america|usa|us)$/.test(tokens.at(-1));
  if (explicitUS) tokens.pop();
  // A trailing complete US marker does not require a comma. Retain all other
  // tokens for the same exact city/state or explicit-US scope checks below;
  // qualifiers, conflicting countries and parcel claims must not be discarded.
  if (!explicitUS && tokens.length === 1) {
    const marked = /^(.+?)\s+(united states of america|united states|usa|us)$/.exec(tokens[0]);
    if (marked) {
      tokens[0] = marked[1];
      explicitUS = true;
    }
  }
  // A comma is formatting, not evidence. A trailing US state name or code
  // may be split only if the complete city/state pair resolves below. Unknown
  // countries, postal suffixes and extra shipment claims still cannot pass.
  if (tokens.length === 1) {
    const suffix = stateSuffixes.find(name => tokens[0].endsWith(' ' + name));
    if (suffix) {
      tokens.splice(0, 1, tokens[0].slice(0, -suffix.length - 1), suffix);
    }
  }
  // Five-digit ZIP regions are interpreted within the published US Ground
  // service scope. A foreign marker, ZIP+4, unknown code or an expired index
  // cannot pass. ZIP recognition is geography only, never a transit quote.
  const zip = tokens.length === 1 && /^(?:us zip\s+|zip\s+)?(\d{5})$/.exec(tokens[0]);
  const postalAge = Date.now() - Date.parse(geography.postal_as_of);
  if (zip && postalAge >= -60000 && postalAge <= 30 * 86400000) return postalRegion(zip[1]);
  if (explicitUS && tokens.length === 1 && Object.hasOwn(geography.unique_us_cities, tokens[0])) {
    const state = geography.unique_us_cities[tokens[0]];
    return state === 'AK' ? 'alaska' : state === 'HI' ? 'hawaii' : 'contiguous';
  }
  if (![1, 2].includes(tokens.length)) return null;
  if (tokens.length === 1 && !explicitUS) return null;
  const key = tokens.at(-1);
  const state = Object.hasOwn(geography.states, key) ? geography.states[key] : null;
  if (!state) return null;
  let place = tokens[0] + '|' + state;
  const aliasAge = Date.now() - Date.parse(aliases.as_of);
  if (aliasAge >= -60000 && aliasAge <= 30 * 86400000 && Object.hasOwn(aliases.aliases, place)) {
    place = aliases.aliases[place];
  }
  if (tokens.length === 2 && (!Object.hasOwn(geography.places, place) || !geography.places[place])) return null;
  return state === 'AK' ? 'alaska' : state === 'HI' ? 'hawaii' : 'contiguous';
}

export function select(carrier, route) {
  if (!bounded(carrier, 256) || !bounded(route, 256)) return null;
  const ups = upsService(carrier);
  const saver = saverService(carrier);
  if (!ups && !saver && !/^(?:fedex ground|fedex_ground)$/.test(normalize(carrier))) return null;
  // Prefer explicit direction so existing place names containing spaced
  // hyphens stay intact. Dash notation is only a fallback, with both full
  // endpoints validated; a mixed or multi-stop route must not lose facts.
  const routeText = route.trim().replace(/^from\s+/i, '');
  let pair = routeText.split(/\s+to\s+|\s*(?:->|→)\s*/i);
  if (pair.length === 1) pair = routeText.split(/\s+[-–—]\s+/);
  if (pair.length !== 2) return null;
  if (saver) {
    const destination = internationalCountry(pair[1], region);
    // Geography selects the documented target, never carrier lane availability.
    return region(pair[0]) === 'contiguous' && ['CA', 'GB', 'FR'].includes(destination) ?
      {provider: 'saver', carrier: 'UPS Worldwide Saver', route: route.trim(),
        destination, range: 'saver_export'} : null;
  }
  if (ups === 'worldwide_expedited') {
    const originCountry = internationalCountry(pair[0], region);
    const destinationCountry = internationalCountry(pair[1], region);
    return originCountry && destinationCountry && originCountry !== destinationCountry ?
      {provider: 'ups', service: ups, carrier: carrier.trim(), route: route.trim(), range: 'international'} : null;
  }
  const origin = region(pair[0]), destination = region(pair[1]);
  if (!origin || !destination) return null;
  if (ups) return origin === 'contiguous' && destination === 'contiguous' ?
    {provider: 'ups', service: ups, carrier: carrier.trim(), route: route.trim(), range: 'contiguous'} : null;
  return {carrier: 'FedEx Ground', route: route.trim(),
    range: origin === 'contiguous' && destination === 'contiguous' ? 'contiguous' : 'alaska_hawaii'};
}

export function parseSubject(subject) {
  if (!bounded(subject, 8000)) return null;
  const text = subject.trim();
  if (text.startsWith('{')) {
    // Reject duplicate keys, extras and nested requests instead of losing facts.
    if (!/^\{\s*"(carrier|route)"\s*:\s*"(?:[^"\\]|\\.)*"\s*,\s*"(carrier|route)"\s*:\s*"(?:[^"\\]|\\.)*"\s*\}$/.test(text)) return null;
    try {
      const data = JSON.parse(text);
      return Object.keys(data).length === 2 && validInput(data) ? data : null;
    } catch { return null; }
  }
  // A promised-arrival inquiry is valid, but a service-level range cannot
  // verify its deadline. Preserve the entire question and its arrival wording
  // so the handler can explicitly abstain instead of silently dropping it.
  const arrival = /^Will my (?:parcel|package|shipment) arrive ([^?\r\n]+)\?\s+([^?\r\n]+?) from ([^?\r\n]+)$/i.exec(text);
  if (arrival) {
    const data = {carrier: arrival[2], route: arrival[3], requested_arrival: arrival[1], question: subject};
    return validInput(data) && bounded(data.requested_arrival, 128) ? data : null;
  }
  // Same service-level question with the service before "delivery window".
  // Keep the whole route for select(), including any unsupported qualifiers.
  const serviceFirst = /^what is (?:the )?([^?\r\n]+?) delivery window from ([^?\r\n]+)\??$/i.exec(text);
  if (serviceFirst && knownInquiryService(serviceFirst[1])) {
    const data = {carrier: serviceFirst[1], route: serviceFirst[2]};
    return validInput(data) ? {...data, question: subject} : null;
  }
  // Anchored service/route grammars cannot silently discard shipment facts.
  const patterns = [
    /^(?:what is|report|show|get|verify|check|confirm)(?: the)?(?: published| estimated)? (?:delivery window|transit time|delivery time)(?: estimate)? for (.+?) (?:from|(?:on|for)(?: the)? route) (.+?)\??$/i,
    /^(.+?) from (.+?)\??$/i,
    /^Carrier:\s*(.+?)\s*[;\n]\s*Route:\s*(.+)$/i,
    /^How long does (.+?) take (?:from|(?:on|for)(?: the)? route) (.+?)\??$/i,
    /^How many business days does (.+?) take (?:from|(?:on|for)(?: the)? route) (.+?)\??$/i,
  ];
  for (const [i, pattern] of patterns.entries()) {
    const match = pattern.exec(text);
    if (match) {
      const data = {carrier: match[1], route: match[2]};
      // The terse "SERVICE from ROUTE" grammar must name a known inquiry service;
      // otherwise a leading parcel/date question could be mistaken for its name.
      // Scope validation belongs to select(), after the full question is retained.
      if (i === 1 && !knownInquiryService(data.carrier)) continue;
      if (validInput(data)) return {...data, question: subject};
    }
  }
  return null;
}

function parseParams(params) {
  const populated = [...params.entries()];
  if (params.has('carrier') || params.has('route')) {
    if (populated.length !== 2 || params.getAll('carrier').length !== 1 || params.getAll('route').length !== 1) return null;
    return {carrier: params.get('carrier'), route: params.get('route')};
  }
  if (populated.length !== 1 || !SUBJECT_KEYS.includes(populated[0][0])) return null;
  return parseSubject(populated[0][1]);
}

// The registered legacy endpoint accepts a complete natural-language inquiry,
// not only the strict numeric-service grammar above. An unparsed inquiry is an
// evidence limitation, not malformed transport. Preserve it verbatim without
// guessing a carrier, discarding qualifications or creating a transit number.
// JSON-like bodies retain strict validation; ambiguous parameter sets, blanks,
// oversized input and unsupported methods still fail as invalid requests.
function unparsedInquiry(params) {
  const entries = [...params.entries()];
  if (entries.length !== 1 || !SUBJECT_KEYS.includes(entries[0][0])) return null;
  const question = entries[0][1];
  if (!bounded(question, 8000) || !question.trim() || /^[\[{]/.test(question.trim())) return null;
  const summary = 'Insufficient information. This inquiry could not be resolved to a complete supported carrier/service and route without guessing or dropping qualifications. No parcel delivery commitment or transit-day value has been verified. Provide the exact carrier/service, origin and destination, dispatch date and the applicable carrier commitment; preserve any promised window or disruption details.';
  return json({answer: summary, intent: INTENT, question,
    verdict: 'Insufficient information', verification_status: 'unverified',
    reason_code: 'unparsed_delivery_inquiry', summary, confidence: 0, is_estimate: true});
}

// A valid inquiry can have no verified window. Report that result as an answer,
// not a transport error, and never substitute a different carrier or US scope.
// This records the limits of this miner's audited data, not carrier availability.
function unverified(input) {
  const carrier = input.carrier;
  const route = input.route;
  const supportedService = knownService(carrier);
  const commitment = input.requested_arrival !== undefined;
  const reason = commitment ? 'unverified_delivery_commitment' : supportedService ? 'unverified_route_scope' : 'unsupported_carrier_service';
  const limitation = commitment
    ? `The original inquiry is "${input.question}". Its requested arrival "${input.requested_arrival}" cannot be verified from a published service-level window. The shipment date, pickup cutoff, applicable carrier quote and parcel tracking have not been supplied or checked; a relative deadline has not been converted to a shipping date.`
    : supportedService
    ? 'The complete route or its supplied qualifications do not resolve to a supported, source-verified service scope. Published service bounds cannot be applied to this request.'
    : 'This miner has no independently cross-checked business-day window for the requested carrier/service. A window from FedEx Ground or UPS would describe a different service and cannot verify this request.';
  const summary = `${carrier} delivery window for ${route}: Insufficient information. ${limitation} No route-specific transit time or delivery commitment has been verified. Verification requires an applicable carrier quote for the exact origin/destination postal codes and shipping date, including any supplied qualifications.`;
  return json({answer: summary, intent: INTENT, carrier, route,
    ...(input.question !== undefined ? {question: input.question} : {}),
    ...(commitment ? {requested_arrival: input.requested_arrival} : {}),
    verdict: 'Insufficient information', verification_status: 'unverified', reason_code: reason,
    summary, confidence: 0, is_estimate: true});
}

function plain(html) {
  return html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&ndash;|&#8211;|&#x2013;/gi, '–').replace(/\s+/g, ' ');
}

export function extractFacts(wiki, official, now = new Date().toISOString()) {
  const a = /delivery timeframes of (\d+)-(\d+) days for the Contiguous United States and (\d+)-(\d+) days for Alaska and Hawaii/.exec(plain(wiki));
  const b = /day-definite delivery in (\d+)–(\d+) business days \((\d+)–(\d+) business days to and from Alaska and Hawaii\)/.exec(plain(official));
  const revision = /"wgRevisionId":(\d+)/.exec(wiki);
  if (!a || !b || !revision || a.slice(1).some((v, i) => v !== b[i + 1])) throw new Error('source disagreement or changed layout');
  const values = a.slice(1).map(Number);
  if (values.some(v => !Number.isInteger(v) || v < 0 || v > 365) || values[0] > values[1] || values[2] > values[3]) throw new Error('invalid published range');
  return {...snapshot, contiguous: {min: values[0], max: values[1]}, alaska_hawaii: {min: values[2], max: values[3]},
    as_of: now, sources: [{url: `https://en.wikipedia.org/w/index.php?title=FedEx_Ground&oldid=${revision[1]}`,
      retrieval_url: WIKI, role: 'CC BY-SA licensed range data', fetched_at: now},
    {url: OFFICIAL, role: 'carrier cross-check and business-day unit clarification; no copyrighted prose reproduced', fetched_at: now}]};
}

async function source(url) {
  const response = await fetch(url, {headers: {'user-agent': SOURCE_UA}, signal: AbortSignal.timeout(8000)});
  if (!response.ok) throw new Error(`source HTTP ${response.status}`);
  const text = await response.text();
  if (text.length > 1500000) throw new Error('oversized source');
  return text;
}

function fresh(facts, maxAge = MAX_AGE_MS) {
  const age = Date.now() - Date.parse(facts?.as_of);
  return Number.isFinite(age) && age >= -60000 && age <= maxAge;
}

async function refresh(cache) {
  if (!pending) pending = (async () => {
    let attempted = lastAttempt;
    if (cache) {
      const record = await cache.match(ATTEMPT_KEY);
      if (record) attempted = Math.max(attempted, Number(await record.text()) || 0);
    }
    if (Date.now() - attempted < 3600000) throw new Error('source retry backoff');
    lastAttempt = Date.now();
    if (cache) await cache.put(ATTEMPT_KEY, new Response(String(lastAttempt), {headers: {'cache-control': 'public, max-age=3600'}}));
    // Sequential public requests; one verified refresh per cache interval.
    const wiki = await source(WIKI);
    await new Promise(resolve => setTimeout(resolve, 800));
    const official = await source(OFFICIAL);
    const facts = extractFacts(wiki, official);
    for (const [i, raw] of [wiki, official].entries()) {
      facts.sources[i].sha256 = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))), b => b.toString(16).padStart(2, '0')).join('');
    }
    if (cache) await cache.put(CACHE_KEY, new Response(JSON.stringify(facts), {headers: {'content-type': 'application/json', 'cache-control': 'public, max-age=21600'}}));
    return facts;
  })().finally(() => { pending = undefined; });
  return pending;
}

async function currentFacts(ctx) {
  const cache = globalThis.caches?.default;
  let facts = snapshot;
  if (cache) {
    try {
      const response = await cache.match(CACHE_KEY);
      if (response) {
        const cached = await response.json();
        // A valid but older cache must not override a newly audited snapshot.
        if (fresh(cached) && Date.parse(cached.as_of) >= Date.parse(snapshot.as_of) &&
            cached.sources?.length === 2 && cached.unit === 'business days') facts = cached;
      }
    } catch { /* Use explicitly dated audited snapshot. */ }
  }
  if (!fresh(facts)) return refresh(cache);
  if (!fresh(facts, REFRESH_MS) && ctx?.waitUntil) ctx.waitUntil(refresh(cache).catch(() => undefined));
  return facts;
}

export async function handleDelivery(request, ctx) {
  if (request.method !== 'GET') return json({error: 'method_not_allowed'}, 405);
  const params = new URL(request.url).searchParams;
  const input = parseParams(params);
  if (!input) {
    const answer = unparsedInquiry(params);
    if (answer) return answer;
  }
  if (!validInput(input)) return json({intent: INTENT, verdict: 'Insufficient information', error: 'invalid_delivery_request',
    summary: 'Supply exactly one nonempty carrier and route, each at most 256 UTF-8 bytes, or one supported inquiry field. Duplicate, additional or malformed parameters are not accepted.',
    confidence: 0, is_estimate: true}, 422);
  if (input.requested_arrival !== undefined) return unverified(input);
  const selection = select(input.carrier, input.route);
  if (!selection) return unverified(input);
  try {
    const facts = selection.provider === 'saver' ? await currentSaver(ctx) :
      selection.provider === 'ups' ? await currentUPS(ctx) : await currentFacts(ctx);
    const range = selection.provider === 'saver' ? facts.targets[selection.destination] :
      selection.provider === 'ups' ? facts.services[selection.service] : facts[selection.range];
    const carrier = range.carrier || selection.carrier;
    const window = range.min === undefined ? `up to ${range.max} business day${range.max === 1 ? '' : 's'}` : `${range.min}–${range.max} business days`;
    const scope = selection.range === 'saver_export' ? `eligible exports from the contiguous United States to ${
      selection.destination === 'CA' ? 'Canada' : selection.destination === 'GB' ? 'the United Kingdom' : 'France'}` :
      selection.range === 'international' ? 'eligible international shipments between different countries' :
      selection.range === 'contiguous' ? 'the contiguous United States' : 'routes to or from Alaska and Hawaii';
    const summary = selection.provider === 'saver' ?
      `${carrier} delivery window for ${selection.route}: a published service target of ${range.max} business day${range.max === 1 ? '' : 's'} for ${scope}. This conditional service-level estimate assumes the shipment qualifies; lane availability, pickup cutoff, customs clearance and parcel tracking have not been checked. It is not an actual-transit upper bound, a ZIP-pair quote or a guaranteed arrival. No minimum transit time is asserted.` :
      `${carrier} delivery window for ${selection.route}: ${window}, the published standard service-level estimate for ${scope}. This is an estimate, not a delivery guarantee or ZIP-pair quote. Route-specific availability, pickup cutoff and a parcel's promised arrival date have not been verified.`;
    return json({answer: summary, intent: INTENT, carrier, route: selection.route,
      ...(input.question !== undefined ? {question: input.question} : {}),
      ...(range.min === undefined ? {} : {transit_days_min: range.min}), transit_days_max: range.max, is_estimate: true, unit: 'business days',
      summary,
      ...(selection.provider === 'saver' ? {window_basis: 'published_conditional_service_target',
        verification_status: 'conditional_service_estimate', service_scope: facts.scope} : {}),
      source: facts.sources[0].url, sources: facts.sources, as_of: facts.as_of,
      data_license: facts.data_license, license_url: LICENSE, attribution: facts.attribution,
      geography_source: geography.source, geography_source_sha256: geography.sha256,
      geography_admin_source: geography.admin_source, geography_admin_sha256: geography.admin_sha256,
      geography_as_of: geography.as_of, geography_license: geography.license,
      geography_license_url: geography.license_url, geography_attribution: geography.attribution,
      geography_postal_source: geography.postal_source, geography_postal_sha256: geography.postal_sha256,
      geography_postal_as_of: geography.postal_as_of, geography_postal_crosscheck_source: geography.postal_crosscheck_source,
      geography_postal_crosscheck_sha256: geography.postal_crosscheck_sha256,
      geography_postal_scope: geography.postal_scope, geography_postal_attribution: geography.postal_attribution,
      geography_alias_source: aliases.source, geography_alias_sha256: aliases.sha256,
      geography_alias_as_of: aliases.as_of, geography_alias_license: aliases.license,
      geography_alias_license_url: aliases.license_url, geography_alias_attribution: aliases.attribution,
       geography_alias_crosschecks: aliases.crosschecks.map(({independent_url, independent_sha256}) =>
         ({url: independent_url, sha256: independent_sha256})),
       geography_complete_postal_as_of: postalGeography.as_of,
       geography_complete_postal_sources: postalGeography.sources,
       geography_complete_postal_license: postalGeography.license,
       geography_complete_postal_license_url: postalGeography.license_url,
       geography_complete_postal_attribution: postalGeography.attribution,
       geography_complete_postal_scope: postalGeography.scope,
         ...(['international', 'saver_export'].includes(selection.range) ? {international_geography_as_of: internationalGeography.as_of,
          international_geography_extensions_as_of: internationalGeography.extensions_as_of,
          international_geography_license: internationalGeography.license,
         international_geography_attribution: internationalGeography.attribution,
         international_geography_sources: internationalGeography.sources,
         international_geography_crosschecks: internationalGeography.crosschecks.map(c => c.independent)} : {})});
  } catch {
    return json({intent: INTENT, error: 'source_unavailable', verdict: 'Insufficient information',
      summary: 'Insufficient information. The sources could not be cross-checked and the audited snapshot has expired. No delivery window is invented.'}, 503);
  }
}
