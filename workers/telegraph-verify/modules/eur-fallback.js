// Two official public deliveries of the same ECB reference fixing.
export const ECB_URL = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml';
export const ECB_CSV_URL = 'https://data-api.ecb.europa.eu/service/data/EXR/D.USD.EUR.SP00.A?lastNObservations=1&format=csvdata';
const TERMS_URL = 'https://www.ecb.europa.eu/services/disclaimer/html/index.en.html';
const DAY = 86400000;
const TTL = 60000;

function fixingDate(date, now) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) throw new Error('Missing ECB fixing date');
  const timestamp = Date.parse(date + 'T00:00:00Z');
  if (!Number.isFinite(timestamp) || !Number.isFinite(now) || new Date(timestamp).toISOString().slice(0, 10) !== date ||
      timestamp > now || now - timestamp > 7 * DAY) throw new Error('Invalid or over-age ECB fixing date');
  return date;
}

export function parseEcbUsd(xml, now = Date.now()) {
  if (typeof xml !== 'string' || xml.length > 16384 || /<!DOCTYPE|<!ENTITY/i.test(xml) ||
      !xml.includes('http://www.ecb.int/vocabulary/2002-08-01/eurofxref') ||
      !/<gesmes:Envelope\b/.test(xml) || !/<\/gesmes:Envelope>\s*$/.test(xml)) {
    throw new Error('Invalid ECB reference document');
  }
  const blocks = [...xml.matchAll(/<Cube\s+time\s*=\s*(['"])(\d{4}-\d{2}-\d{2})\1\s*>([\s\S]*?)<\/Cube>/g)];
  if (blocks.length !== 1) throw new Error('Missing or ambiguous ECB fixing date');
  const date = fixingDate(blocks[0][2], now);
  const pattern = /<Cube\s+currency\s*=\s*(['"])([A-Z]{3})\1\s+rate\s*=\s*(['"])(\d+(?:\.\d+)?)\3\s*\/>/g;
  const rows = [...blocks[0][3].matchAll(pattern)];
  const residue = blocks[0][3].replace(pattern, '').trim();
  const currencies = rows.map(row => row[2]);
  if (residue || rows.length === 0 || new Set(currencies).size !== rows.length) throw new Error('Malformed or duplicate ECB currency rows');
  const usd = rows.find(row => row[2] === 'USD');
  const value = usd ? Number(usd[4]) : NaN;
  if (!Number.isFinite(value) || value <= 0) throw new Error('Missing positive ECB USD fixing');
  return {date, usdPerEur: value};
}

// A bounded CSV decoder handles the quoted ECB title; no string splitting on commas.
function csvRows(text) {
  const rows = [], row = [];
  let field = '', quoted = false, closed = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else { quoted = false; closed = true; }
      } else field += c;
    } else if (c === '"') {
      if (field || closed) throw new Error('Malformed ECB CSV quoting');
      quoted = true;
    } else if (c === ',' || c === '\n' || c === '\r') {
      row.push(field); field = ''; closed = false;
      if (c !== ',') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        rows.push(row.splice(0));
      }
    } else {
      if (closed) throw new Error('Malformed ECB CSV trailing field');
      field += c;
    }
  }
  if (quoted) throw new Error('Unterminated ECB CSV quoting');
  if (field || row.length || closed) {row.push(field); rows.push(row);}
  return rows;
}

export function parseEcbCsv(text, now = Date.now()) {
  if (typeof text !== 'string' || text.length > 16384 || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text)) throw new Error('Invalid ECB CSV document');
  const rows = csvRows(text.replace(/^\uFEFF/, ''));
  if (rows.length !== 2 || rows[0].length !== rows[1].length || new Set(rows[0]).size !== rows[0].length) throw new Error('Expected exactly one ECB CSV observation');
  const data = Object.fromEntries(rows[0].map((key, i) => [key, rows[1][i]]));
  for (const [key, value] of Object.entries({KEY: 'EXR.D.USD.EUR.SP00.A', FREQ: 'D', CURRENCY: 'USD',
    CURRENCY_DENOM: 'EUR', EXR_TYPE: 'SP00', EXR_SUFFIX: 'A', UNIT: 'USD', UNIT_MULT: '0'})) {
    if (data[key] !== value) throw new Error('Unexpected ECB CSV series or units');
  }
  if (!/^\d+(?:\.\d+)?$/.test(data.OBS_VALUE || '')) throw new Error('Invalid ECB CSV rate');
  const usdPerEur = Number(data.OBS_VALUE);
  if (!Number.isFinite(usdPerEur) || usdPerEur <= 0) throw new Error('Missing positive ECB CSV fixing');
  return {date: fixingDate(data.TIME_PERIOD, now), usdPerEur};
}

// Frankfurter's unconverted EUR-base observation retains the ECB denominator.
export function parseFrankfurterUsd(data, now = Date.now()) {
  const usdPerEur = data?.rates?.USD;
  if (data?.base !== 'EUR' || data?.amount !== 1 || typeof usdPerEur !== 'number' ||
      !Number.isFinite(usdPerEur) || usdPerEur <= 0 ||
      !Number.isFinite(1 / usdPerEur) || 1 / usdPerEur <= 0) {
    throw new Error('Invalid native EUR-base ECB observation via Frankfurter');
  }
  return {date: fixingDate(data.date, now), usdPerEur};
}

export function createEurFallback(fetchImpl = (...args) => fetch(...args), clock = () => Date.now()) {
  let cached = null, pending = null, retryAfter = 0;
  async function retrieve(url, parse, accept) {
    const response = await fetchImpl(url, {headers: {
      'User-Agent': 'VerifyWire-FX/12.0 (Telegraph; attributed official ECB reference delivery)', Accept: accept},
      signal: AbortSignal.timeout(2500), redirect: 'follow'});
    if (!response.ok) throw new Error(`ECB delivery HTTP ${response.status}`);
    if (Number(response.headers.get('content-length')) > 16384) throw new Error('Oversize ECB document');
    const parsed = parse(await response.text(), clock());
    return {...parsed, sourceUrl: url, readAt: clock()};
  }
  async function load() {
    const now = clock();
    if (cached && now - cached.readAt < TTL && now - Date.parse(cached.date + 'T00:00:00Z') <= 7 * DAY) return cached;
    if (pending) return pending;
    if (now < retryAfter) throw new Error('ECB retry cooldown');
    pending = (async () => {
      // Start both bounded deliveries after the primary has failed. XML wins
      // ties and can return at once when dated today. If it is older, wait
      // for the already-started SDMX read: the two releases can arrive apart.
      const csv = retrieve(ECB_CSV_URL, parseEcbCsv, 'text/csv').then(
        fixing => ({fixing}), error => ({error}));
      try {
        const xml = await retrieve(ECB_URL, parseEcbUsd, 'application/xml,text/xml');
        if (xml.date === new Date(clock()).toISOString().slice(0, 10)) return xml;
        const result = await csv;
        return result.fixing && result.fixing.date > xml.date ? result.fixing : xml;
      }
      catch (xmlError) {
        try {
          const result = await csv;
          if (!result.fixing) throw result.error;
          return {...result.fixing, xmlDeliveryError: String(xmlError.message || xmlError).slice(0, 120)};
        } catch (csvError) {
          throw new Error(`ECB XML: ${String(xmlError.message || xmlError).slice(0, 100)}; SDMX: ${String(csvError.message || csvError).slice(0, 100)}`);
        }
      }
    })();
    try {cached = await pending; return cached;}
    catch (error) {retryAfter = clock() + TTL; throw error;}
    finally {pending = null;}
  }
  return async function recover(failed) {
    if (failed.error !== 'rate_unavailable' || !((failed.base === 'USD' && failed.quote === 'EUR') ||
        (failed.base === 'EUR' && failed.quote === 'USD'))) throw new Error('Unsupported failover pair');
    const fixing = await load();
    const rate = failed.base === 'USD' ? 1 / fixing.usdPerEur : fixing.usdPerEur;
    if (!Number.isFinite(rate) || rate <= 0) throw new Error('Invalid ECB-derived rate');
    const pair = `${failed.base}/${failed.quote}`;
    const answer = {
      intent: 'FX_NOW', pair, base: failed.base, quote: failed.quote,
      mid_price: rate, rate, rate_unit: `${failed.quote} per ${failed.base}`,
      reference_usd_per_eur: fixing.usdPerEur,
      rate_calculation: failed.base === 'USD' ? '1 / reference_usd_per_eur; no intermediate decimal rounding' : 'Published USD per EUR fixing; no conversion',
      fixing_date: fixing.date, bid: null, ask: null, spread: null, confidence: 0.95, supported: true,
      source: 'European Central Bank direct daily reference rates', source_url: fixing.sourceUrl,
      source_status: fixing.sourceUrl === ECB_URL ? 'direct_ecb_fallback' : 'direct_ecb_sdmx_fallback',
      rate_type: 'daily_reference_fixing',
      primary_source_status: failed.primary_recently_unavailable ? 'recently_unavailable_cooldown' : 'unavailable',
      ...(fixing.xmlDeliveryError ? {xml_delivery_error: fixing.xmlDeliveryError} : {}),
      summary: `The ${pair} European Central Bank reference fixing is ${rate} ${failed.quote} per ${failed.base}, dated ${fixing.date}. This is a daily reference, not a live executable quote; no bid-ask spread is published.`,
      readings: `pair ${pair}, mid ${rate}, fixing date ${fixing.date}, source ${fixing.sourceUrl}`,
      attribution: 'European Central Bank; reciprocal calculation by VerifyWire for USD/EUR.',
      data_notice: `European Central Bank reference rates are available free of charge at ${fixing.sourceUrl} . Reuse under ${TERMS_URL} . USD/EUR is our reciprocal of the published USD per EUR fixing without intermediate decimal rounding. Extra output digits describe the calculation, not extra source or market precision. Source data is free; any service fee is for retrieval and formatting. This is a daily reference fixing, not a live executable quote. Neither ECB nor Frankfurter endorses this service.`,
      as_of: new Date(fixing.readAt).toISOString(), cache_age_seconds: Math.max(0, (clock() - fixing.readAt) / 1000)
    };
    return new Response(JSON.stringify(answer), {status: 200, headers: {
      'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=10',
      'Access-Control-Allow-Origin': '*'}});
  };
}
