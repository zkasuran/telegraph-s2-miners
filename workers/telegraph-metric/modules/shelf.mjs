// Open Prices observations, fetched on demand. No stored answer table or scored-ID list.
const API = 'https://prices.openfoodfacts.org/api/v1';
export const VERSION = 'shelf-observation-v12-source-record';
const MAX_PRICE_PAGES = 3;
const cache = new Map();
const fetchedAt = new WeakMap();
const attribution = 'Open Prices / Open Food Facts contributors, Open Database Licence 1.0 (ODbL); https://prices.openfoodfacts.org/; https://opendatacommons.org/licenses/odbl/1-0/';
const normalize = value => String(value || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const quantityUnits = {mg: ['mass', 0.001], g: ['mass', 1], kg: ['mass', 1000],
  ml: ['volume', 1], cl: ['volume', 10], l: ['volume', 1000]};

function multipack(text, trailing = false) {
  const pattern = /(\d+)\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*(mg|kg|g|ml|cl|l)\b/gi;
  const matches = [...String(text || '').matchAll(pattern)];
  if (matches.length !== 1) return null;
  const match = matches[0];
  if (trailing && !/^\s*\)?\s*$/.test(text.slice(match.index + match[0].length))) return null;
  const count = Number(match[1]), amount = Number(match[2].replace(',', '.'));
  if (!Number.isSafeInteger(count) || count < 1 || count > 1000 || !Number.isFinite(amount) || amount <= 0) return null;
  const [dimension, factor] = quantityUnits[match[3].toLowerCase()];
  return {index: match.index, count, amount, unit: match[3].toLowerCase(), dimension, itemValue: amount * factor, value: count * amount * factor};
}

const sameQuantity = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, a, b);

// CLDR display defaults sometimes omit existing minor units (e.g. HUF/IDR).
// These exceptions are ISO 4217 facts from the official 2026-09-17 publication,
// not currency-conversion rates or a price/answer table.
const isoMinorOverrides = {AFN: 2, ALL: 2, COP: 2, HUF: 2, IDR: 2, IRR: 2,
  IQD: 3, KPW: 2, LAK: 2, LBP: 2, MGA: 2, MMK: 2, PKR: 2, SOS: 2, SYP: 2, YER: 2};

export function currencyDecimals(currency) {
  const known = typeof Intl.supportedValuesOf === 'function'
    && Intl.supportedValuesOf('currency').includes(currency);
  if (!known) return null;
  return isoMinorOverrides[currency] ?? new Intl.NumberFormat('en', {style: 'currency', currency})
    .resolvedOptions().maximumFractionDigits;
}

function currencyMinorUnits(row) {
  // ISO-corrected runtime currency metadata. Unknown currencies get no guessed
  // scale. Never round a source amount
  // into an integer that would change it (some contributed prices have fractions).
  const decimals = currencyDecimals(row.currency);
  if (decimals === null) return {decimals: null, scale: null, amount: null};
  const scale = 10 ** decimals;
  const amount = Math.round(row.price * scale);
  return {decimals, scale, amount: Number.isSafeInteger(amount)
    && Math.abs(amount / scale - row.price) < 1e-9 ? amount : null};
}

function packageSelection(product) {
  // A trailing explicit size is a constraint, not a search word to silently drop.
  // Only these unambiguous mass/volume units are supported; all other text remains.
  const pack = multipack(product, true);
  if (pack) {
    const name = product.slice(0, pack.index).replace(/\(\s*$/, '').trim();
    if (!name) throw new Error('product_required');
    return {name, quantity: {dimension: pack.dimension, value: pack.value, count: pack.count, itemValue: pack.itemValue}};
  }
  if (/\d+\s*[x×*]\s*\d+(?:[.,]\d+)?\s*(?:mg|kg|g|ml|cl|l)\b/i.test(product)) {
    throw new Error('invalid_package_quantity');
  }
  const match = product.match(/(?:^|\s)(\d+(?:[.,]\d+)?)\s*(mg|kg|g|ml|cl|l)\s*$/i);
  if (!match) return {name: product, quantity: null};
  const amount = Number(match[1].replace(',', '.'));
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('invalid_package_quantity');
  const [dimension, factor] = quantityUnits[match[2].toLowerCase()];
  const name = product.slice(0, match.index).trim();
  if (!name) throw new Error('product_required');
  return {name, quantity: {dimension, value: amount * factor}};
}

function matchesPackage(product, quantity) {
  if (!quantity) return true;
  const unit = quantityUnits[String(product?.product_quantity_unit || '').toLowerCase()];
  const amount = product?.product_quantity;
  const totalMatches = unit && typeof amount === 'number' && Number.isFinite(amount) && amount > 0
    && unit[0] === quantity.dimension
    && sameQuantity(amount * unit[1], quantity.value);
  if (!totalMatches || !quantity.count) return Boolean(totalMatches);
  // Total weight alone cannot prove a particular multipack. Require the source's
  // declared count and item size too; receipt_quantity is never a pack count.
  const pack = multipack(product.quantity);
  return Boolean(pack && pack.count === quantity.count && pack.dimension === quantity.dimension
    && sameQuantity(pack.itemValue, quantity.itemValue) && sameQuantity(pack.value, quantity.value));
}

function json(answer, status = 200) {
  return new Response(JSON.stringify(answer, null, 1), {status, headers: {
    'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store',
    'access-control-allow-origin': '*', 'x-shelf-version': VERSION
  }});
}

function unavailable(reason, selection, status = 200) {
  return json({intent: 'LIVE_SHELF_PRICE_GENERAL', status: 'unavailable', supported: true,
    price: null, currency: null, product: selection?.product || null,
    product_code: selection?.code || null, store: selection?.store || null, date: null,
    reason, summary: `No verified shelf price is available for this exact request (${reason}). Open Prices contains dated contributed observations; no other product or retailer price is substituted.`,
    confidence: 0, source: 'Open Prices (Open Food Facts)', attribution, as_of: new Date().toISOString()}, status);
}

async function read(url, ttl = 10000, deadline = Date.now() + 18000) {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < ttl) return hit.value;
  const remember = (value, timestamp) => {
    if (value && typeof value === 'object') {
      fetchedAt.set(value, timestamp);
      if (Array.isArray(value.items)) for (const row of value.items) {
        if (row && typeof row === 'object') fetchedAt.set(row, timestamp);
      }
    }
    if (cache.size >= 128) cache.delete(cache.keys().next().value);
    cache.set(url, {value, at: Date.parse(timestamp)});
    return value;
  };
  // Share only successful source responses across isolates, within the original
  // 10s/60s freshness window. Never refresh the fetch timestamp or serve stale
  // data on an outage. Cache API is independent of the Workers KV write budget.
  const edge = globalThis.caches?.default;
  const key = new Request(`https://telegraph-metric.margyn.workers.dev/__shelf-source-cache/${VERSION}?url=${encodeURIComponent(url)}&ttl=${ttl}`);
  if (edge) try {
    const stored = await edge.match(key);
    const timestamp = stored?.headers.get('x-source-fetched-at');
    const age = Date.now() - Date.parse(timestamp);
    if (stored && Number.isFinite(age) && age >= 0 && age < ttl) {
      return remember(await stored.json(), timestamp);
    }
  } catch { /* Cache availability is optional; the live source remains primary. */ }
  for (let attempt = 0; attempt < 2; attempt++) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new Error('source_timeout');
    let response;
    try {
      response = await fetch(url, {headers: {
        'Accept': 'application/json', 'User-Agent': 'MetricWire/2.0 (Telegraph shelf observation audit; https://telegraph-metric.margyn.workers.dev/)'
      // Measured successful upstream requests take 8-14s. Aborting each attempt
      // at 6.5s discards both successes. Keep the original 18s total deadline,
      // allowing the first attempt 15s and one retry only with remaining time.
      }, signal: AbortSignal.timeout(Math.min(15000, remaining))});
    } catch (error) {
      if (attempt === 1) throw new Error('source_timeout');
    }
    if (response?.ok) {
      const value = await response.json();
      const timestamp = new Date().toISOString();
      remember(value, timestamp);
      if (edge) try {
        await edge.put(key, new Response(JSON.stringify(value), {headers: {
          'content-type': 'application/json', 'cache-control': `public, max-age=${Math.floor(ttl / 1000)}`,
          'x-source-fetched-at': timestamp
        }}));
      } catch { /* No KV fallback and no change to source answers. */ }
      return value;
    }
    if (response && response.status !== 429 && response.status < 500) {
      throw new Error(response.status === 404 ? 'observation_not_found' : 'source_unavailable');
    }
    if (attempt === 1) throw new Error('source_unavailable');
    // One gentle retry for transient network/5xx/429 failures, bounded by the
    // request deadline. Permanent 4xx responses are not retried.
    const wait = response?.status === 429 ? Math.max(1000, Number(response.headers.get('retry-after') || 0) * 1000) : 300;
    if (!Number.isFinite(wait) || Date.now() + wait >= deadline) throw new Error('source_timeout');
    await new Promise(resolve => setTimeout(resolve, wait));
  }
}

function observationDate(value) {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) throw new Error('invalid_observation_date');
  const day = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== value ||
      value > new Date().toISOString().slice(0, 10)) throw new Error('invalid_observation_date');
  return value;
}

export function selection(url) {
  const q = url.searchParams;
  const raw = q.get('question') || q.get('query') || q.get('q') || '';
  let product = q.get('product') || '';
  if (!product && url.pathname.startsWith('/shelf/')) product = decodeURIComponent(url.pathname.slice(7));
  let store = (q.get('store') || q.get('retailer') || '').trim();
  const inferredStore = raw.match(/\s+(?:at|from)\s+(.+?)\s*[?.!]?$/i);
  if (!store && inferredStore) store = inferredStore[1].replace(/[?.!]+$/, '').trim();
  const storeLocation = storeIdentity(store);
  // A branch's OSM identifier (or address digits) is not a product barcode.
  // Limit barcode extraction to the product portion of a natural-language query.
  const rawProduct = inferredStore ? raw.slice(0, inferredStore.index) : raw;
  // Pin exact publisher API links by their ID. Never fetch a submitted URL
  // directly or treat an arbitrary URL path as a product name.
  const linkedID = /^https:\/\/prices\.openfoodfacts\.org\/api\/v1\/prices\/([1-9]\d{0,11})\/?$/.exec(product.trim())?.[1];
  if (!linkedID && /^https?:\/\//i.test(product.trim())) throw new Error('unsupported_record_url');
  // One exact observation can have multiple equivalent selectors. Never use
  // parameter precedence to choose between distinct requested records.
  const identifiers = new Set([...q.getAll('price_id'), ...q.getAll('record_id'),
    ...(linkedID ? [linkedID] : []),
    ...[...`${product} ${raw}`.matchAll(/\bprice\s+record\s*(?:#|id\s*)?(\d[\w-]*)\b/gi)].map(m => m[1])]);
  if ([...identifiers].some(value => !/^[1-9]\d{0,11}$/.test(value))) throw new Error('invalid_record_id');
  if (identifiers.size > 1) throw new Error('record_id_mismatch');
  const id = identifiers.values().next().value ?? null;
  if (id && q.getAll('product').some(p => p.trim() !== product.trim())) throw new Error('ambiguous_product');
  const dates = q.getAll('date');
  if (dates.length > 1) throw new Error('duplicate_observation_date');
  if (id) {
    for (const match of `${product} ${rawProduct}`.matchAll(/\bprice\s+record\s*(?:#|id\s*)?(\d+)\s+on\s+(\d\S*)/gi)) {
      if (match[1] !== id) throw new Error('record_id_mismatch');
      dates.push(match[2].replace(/[.,!?]$/, ''));
    }
  }
  const days = new Set(dates.map(observationDate));
  if (days.size > 1) throw new Error('conflicting_observation_dates');
  const date = days.values().next().value ?? null;
  let code = q.get('code') || q.get('barcode') || '';
  if (linkedID && [...q.getAll('code'), ...q.getAll('barcode')].some(value => value !== code)) throw new Error('ambiguous_barcode');
  // A standalone labelled shelf identifier can be printed with digit groups.
  // Never join unlabelled digits in wider prose or discard another product.
  const printed = /^(?:GTIN|EAN|UPC|barcode)(?:[ -](8|12|13|14)\b)?[ \u00a0\u202f]*[:#]?[ \u00a0\u202f]*(\d+(?:[ \u00a0\u202f]+\d+)*)$/i.exec(product.trim());
  if (printed) {
    const candidate = printed[2].replace(/[ \u00a0\u202f]/g, '');
    if (![8,12,13,14].includes(candidate.length) || (printed[1] && Number(printed[1]) !== candidate.length)) throw new Error('invalid_barcode');
    const digits = [...candidate].reverse();
    if (digits.reduce((sum, digit, i) => sum + Number(digit) * (i % 2 ? 3 : 1), 0) % 10 !== 0) throw new Error('invalid_barcode');
    if (['code','barcode'].some(key => q.getAll(key).some(value => value !== candidate))) throw new Error('ambiguous_barcode');
    code = candidate;
  }
  if (!code && /^\d{8,14}$/.test(product)) code = product;
  if (!code && !id) {
    const codes = [...new Set(`${product} ${rawProduct}`.match(/\b\d{8,14}\b/g) || [])];
    if (codes.length > 1) throw new Error('ambiguous_barcode');
    code = codes[0] || '';
  }
  if (code && !/^\d{8,14}$/.test(code)) throw new Error('invalid_barcode');
  if (!product && !id) {
    product = raw.replace(/\s+(?:at|from)\s+.+$/i, '').replace(/[?.!]+$/, '')
      .replace(/^(?:what\s+is\s+(?:the\s+)?(?:current\s+|latest\s+)?(?:retail\s+|shelf\s+)?price\s+(?:of|for)\s+|how\s+much\s+(?:does|is)\s+)/i, '')
      .replace(/\s+cost(?:\s+in\s+store)?$/i, '').trim();
  }
  // A category tag constrains the publisher's price record, not a guessed
  // product taxonomy. Both wire aliases must select the same exact tag.
  const categories = [...q.getAll('category'), ...q.getAll('category_tag')].map(v => v.trim()).filter(Boolean);
  if (categories.some(v => v.length > 120 || !/^(?:[a-z]{2,3}:)?[\p{L}\p{M}\p{N}]+(?:[-_][\p{L}\p{M}\p{N}]+)*$/u.test(v))) throw new Error('invalid_category_tag');
  if (new Set(categories).size > 1) throw new Error('conflicting_category_tags');
  const category = categories[0] || '';
  const bases = q.getAll('price_per').map(value => value.trim().toUpperCase());
  if (bases.some(value => !['KILOGRAM','LITER','UNIT'].includes(value))) throw new Error('invalid_price_basis');
  if (new Set(bases).size > 1) throw new Error('conflicting_price_bases');
  const pricePer = bases[0] || null;
  const pack = packageSelection(product);
  return {id, code, date, product: product || (id ? `price record ${id}` : code), store, storeLocation, category, pricePer,
    searchName: pack.name, packageQuantity: pack.quantity,
    wantsCents: /\bcents?\b/i.test(raw), wantsMinorUnits: /minor currency units/i.test(raw)};
}

function storeIdentity(store) {
  let path = store;
  if (/^https?:\/\/(?:www\.)?openstreetmap\.org(?:[/:?#]|$)/i.test(store)) {
    const url = new URL(store);
    if (url.username || url.password || url.port) throw new Error('invalid_store_location');
    path = url.pathname.slice(1);
  } else if (!/^(?:osm:)?(?:node|way|relation)[/:]/i.test(store)) {
    return null;
  }
  const match = path.match(/^(?:osm:)?(node|way|relation)[/:]([1-9]\d{0,15})\/?$/i);
  if (!match || !Number.isSafeInteger(Number(match[2]))) throw new Error('invalid_store_location');
  return {type: match[1].toUpperCase(), id: match[2]};
}

function matchesStore(row, store) {
  if (!store) return true;
  const exact = storeIdentity(store);
  if (exact) {
    const loc = row.location || {};
    return Number.isSafeInteger(loc.osm_id) && String(loc.osm_id) === exact.id && loc.osm_type === exact.type;
  }
  const wanted = normalize(store);
  const loc = row.location || {};
  return [loc.osm_name, loc.osm_brand, loc.osm_display_name].some(name => {
    const actual = normalize(name);
    return actual && wanted && (actual === wanted || normalize(`${name} ${loc.osm_address_city || ''}`) === wanted);
  });
}

function valid(row) {
  return row && Number.isFinite(row.price) && row.price >= 0.01 && row.price <= 100000
    && /^[A-Z]{3}$/.test(row.currency || '') && /^\d{4}-\d{2}-\d{2}$/.test(row.date || '')
    && row.date <= new Date().toISOString().slice(0, 10);
}

async function resolveProducts(sel) {
  // Public Open Prices product metadata, with all supplied name/brand terms
  // checked locally. A search hit alone is never treated as an exact product.
  const name = sel.searchName || sel.product;
  const terms = name.split(/[^\p{L}\p{N}]+/u).map(normalize).filter(Boolean);
  // Preserve the existing unqualified name searches first. If they fail,
  // try at most three prefix-brand/suffix-name splits using the API's separate
  // metadata fields. EVERY original term, inferred brand term, and package
  // constraint is validated below; a search hit alone is never an answer.
  const words = name.trim().split(/\s+/u);
  const queries = [...new Set([name, words.slice(-3).join(' ')])].map(name => ({name}));
  for (const n of [3, 2, 1]) {
    if (words.length > n) queries.push({name: words.slice(-n).join(' '), brand: words.slice(0, -n).join(' ')});
  }
  for (const query of queries) {
    const params = new URLSearchParams({product_name__like: query.name, price_count__gte: '1', size: '100'});
    if (query.brand) params.set('brands__like', query.brand);
    const page = await read(`${API}/products?${params}`, 60000, sel.deadline);
    if (!Array.isArray(page.items) || !Number.isInteger(page.total) || page.total < page.items.length) {
      throw new Error('invalid_source_page');
    }
    // An incomplete search cannot establish uniqueness of a product name.
    if (page.total > page.items.length) continue;
    const brandTerms = (query.brand || '').split(/[^\p{L}\p{N}]+/u).map(normalize).filter(Boolean);
    const products = page.items.filter(p => {
      const words = new Set(`${p.product_name || ''} ${p.brands || ''}`.split(/[^\p{L}\p{N}]+/u).map(normalize));
      const brandWords = new Set(String(p.brands || '').split(/[^\p{L}\p{N}]+/u).map(normalize));
      return /^\d{8,14}$/.test(p.code || '') && terms.every(term => words.has(term))
        && brandTerms.every(term => brandWords.has(term))
        && matchesPackage(p, sel.packageQuantity);
    });
    if (products.length) return products;
    if (queries.length > 1 && query !== queries[queries.length - 1]) await new Promise(resolve => setTimeout(resolve, 150));
  }
  return [];
}

export function observedAnswer(row, sel, sourceURL) {
  if (!valid(row)) throw new Error('invalid_observation');
  if (sel.id && String(row.id) !== sel.id) throw new Error('record_id_mismatch');
  if (sel.date && row.date !== sel.date) throw new Error('observation_date_mismatch');
  if (sel.code && String(row.product_code || row.product?.code) !== sel.code) throw new Error('barcode_mismatch');
  if (sel.category && row.category_tag !== sel.category) throw new Error('category_mismatch');
  if (sel.pricePer && row.price_per !== sel.pricePer) throw new Error('price_basis_mismatch');
  if (!matchesPackage(row.product, sel.packageQuantity)) throw new Error('package_quantity_mismatch');
  if (!matchesStore(row, sel.store)) throw new Error('retailer_mismatch');
  const loc = row.location || {};
  const product = row.product_name || row.product?.product_name
    || (row.category_tag ? `category ${row.category_tag}` : `barcode ${row.product_code || row.product?.code || 'not recorded'}`);
  const cents = Math.round(row.price * 100);
  const exactCents = Math.abs(cents / 100 - row.price) < 1e-9;
  const minor = currencyMinorUnits(row);
  const where = [loc.osm_name, loc.osm_address_city, loc.osm_address_country].filter(Boolean).join(', ');
  // The protocol's cents alias is mathematical hundredths, not proof that this
  // currency has cents. Keep the numeric alias without mislabelling JPY or TND.
  const minorText = minor.amount !== null ? `${minor.amount} minor currency units` : null;
  const headline = sel.wantsMinorUnits && minorText
    ? `${minorText} (${row.price} ${row.currency})`
    : sel.wantsCents && exactCents
      ? `${cents} hundredths of a major currency unit (${row.price} ${row.currency})`
      : `${row.price} ${row.currency}${minorText && minor.decimals > 0 ? ` (${minorText})` : ''}`;
  const basis = {KILOGRAM: 'per kilogram', LITER: 'per liter', UNIT: 'per unit'}[row.price_per] || null;
  const basisUnit = {KILOGRAM: 'kg', LITER: 'L', UNIT: 'unit'}[row.price_per] || null;
  const packText = typeof row.product?.quantity === 'string' && row.product.quantity.trim() ? row.product.quantity.trim() : null;
  const pack = multipack(packText);
  const promotion = row.price_is_discounted === true
    ? ` Discounted observation${row.discount_type ? ` (${row.discount_type})` : ''}${Number.isFinite(row.price_without_discount) ? `; recorded undiscounted price ${row.price_without_discount} ${row.currency}${basis ? ` ${basis}` : ''}` : ''}. Detailed eligibility and validity period are not recorded here.` : '';
  const summary = `${headline}${basis ? ` ${basis}` : ''} — ${product}${packText ? ` [${packText}]` : ''}${where ? ` at ${where}` : ''}, observed ${row.date}. Open Prices record ${row.id}; ${sel.id || sel.date ? 'this exact dated observation, not a current quote' : 'latest matching recorded observation, not a guaranteed current in-store quote'}.${promotion}`;
  return {intent: 'LIVE_SHELF_PRICE_GENERAL', status: 'ok', supported: true,
    price: row.price, price_cents: exactCents ? cents : null, price_unit: 'major currency units',
    price_cents_unit: 'hundredths of a major currency unit (protocol alias)',
    price_minor_units: minor.amount, minor_currency_decimals: minor.decimals,
    minor_currency_scale: minor.scale,
    unit_price: basisUnit ? row.price : null, unit_price_unit: basisUnit,
    unit_price_currency: basisUnit ? row.currency : null, unit_price_kind: basisUnit ? 'source_reported' : null,
    price_basis: basis || 'not recorded', category_tag: row.category_tag || null,
    currency: row.currency, product, product_code: row.product_code || row.product?.code || null,
    store: loc.osm_name || loc.osm_brand || null, city: loc.osm_address_city || null,
    store_osm_id: Number.isSafeInteger(loc.osm_id) ? loc.osm_id : null,
    store_osm_type: loc.osm_type || null,
    store_url: Number.isSafeInteger(loc.osm_id) && ['NODE', 'WAY', 'RELATION'].includes(loc.osm_type)
      ? `https://www.openstreetmap.org/${loc.osm_type.toLowerCase()}/${loc.osm_id}` : null,
    country: loc.osm_address_country || null, date: row.date, record_id: row.id,
    observation_kind: sel.id ? 'pinned_record' : 'latest_matching_record',
    matched_by: sel.id ? 'price_record' : sel.code ? 'code' : sel.category ? 'category' : 'name',
    summary, confidence: 0.9, source: 'Open Prices (Open Food Facts)', source_url: sourceURL,
    proof_id: row.proof_id || null, location_id: row.location_id || null,
    price_per: row.price_per || null, price_is_discounted: row.price_is_discounted ?? null,
    price_without_discount: row.price_without_discount ?? null, discount_type: row.discount_type || null,
    package_quantity: packText, product_quantity: row.product?.product_quantity ?? null,
    product_quantity_unit: row.product?.product_quantity_unit || null,
    package_count: pack?.count ?? null, item_quantity: pack?.amount ?? null, item_quantity_unit: pack?.unit ?? null,
    receipt_quantity: row.receipt_quantity ?? null,
    source_created_at: row.created || null, source_updated_at: row.updated || null,
    source_fetched_at: fetchedAt.get(row) || null,
    attribution, readings: summary, as_of: new Date().toISOString()};
}

export async function shelfRequest(request) {
  let sel;
  try {
    const url = new URL(request.url);
    if (request.method !== 'GET') return unavailable('method_not_allowed', null, 405);
    if (request.url.length > 4096 || [...url.searchParams].length > 16) return unavailable('invalid_params', null, 400);
    sel = selection(url);
    sel.deadline = Date.now() + 18000;
    if (sel.id) {
      const sourceURL = `${API}/prices/${sel.id}`;
      return json(observedAnswer(await read(sourceURL, 60000, sel.deadline), sel, sourceURL));
    }
    if (!sel.code && !sel.product && !sel.category) return unavailable('product_required', sel);
    let products = [];
    if (!sel.code && sel.product) {
      products = await resolveProducts(sel);
      if (!products.length) return unavailable('product_not_resolved', sel);
    }
    const params = new URLSearchParams({order_by: '-date,-id', size: '100'});
    if (sel.storeLocation) {
      // Filter before pagination, so unrelated branches cannot crowd out a match.
      // Every returned record is still checked against both source type and ID.
      params.set('location_osm_id', sel.storeLocation.id);
      params.set('location_osm_type', sel.storeLocation.type);
      params.set('date__lte', new Date().toISOString().slice(0, 10));
    }
    if (sel.date) params.set('date', sel.date);
    if (sel.code) params.set('product_code', sel.code);
    else if (products.length) params.set('product_code__in', products.map(p => p.code).join(','));
    if (sel.category) params.set('category_tag', sel.category);
    const allowedCodes = new Set(sel.code ? [sel.code] : products.map(p => p.code));
    let candidates = [], complete = false, lastRow = null, total = null;
    const seen = new Set();
    for (let number = 1; number <= MAX_PRICE_PAGES; number++) {
      // Keep the original first-page fast path. Fetch older observations only
      // when retailer coverage or multi-product uniqueness requires them.
      if (number > 1) params.set('page', String(number));
      const page = await read(`${API}/prices?${params}`, 10000, sel.deadline);
      if (!Array.isArray(page.items) || !Number.isInteger(page.total) || page.total < 0
        || page.items.length > 100) throw new Error('invalid_source_page');
      if (total !== null && total !== page.total) throw new Error('inconsistent_source_pagination');
      total = page.total;
      for (const row of page.items) {
        // Repeated, changing or unordered pages cannot establish a latest match.
        if (!Number.isInteger(row.id) || !/^\d{4}-\d{2}-\d{2}$/.test(row.date || '')
          || seen.has(row.id) || (lastRow && (row.date > lastRow.date
            || (row.date === lastRow.date && row.id >= lastRow.id)))) {
          throw new Error('inconsistent_source_pagination');
        }
        seen.add(row.id);
        lastRow = row;
        if (valid(row) && (!sel.date || row.date === sel.date) && (!sel.category || row.category_tag === sel.category)
          && (!sel.pricePer || row.price_per === sel.pricePer)
          && matchesStore(row, sel.store) && matchesPackage(row.product, sel.packageQuantity)
          && (!allowedCodes.size || allowedCodes.has(row.product_code || row.product?.code))) {
          candidates.push(row);
        }
      }
      if (seen.size > total) throw new Error('inconsistent_source_pagination');
      complete = seen.size === total;
      if (!complete && page.items.length < 100) throw new Error('incomplete_source_page');
      const codes = new Set(candidates.map(row => row.product_code || row.product?.code));
      if (products.length > 1 && codes.size > 1) return unavailable('ambiguous_product_at_retailer', sel);
      // The first exact-barcode match is already latest in descending order.
      // Multiple name matches require completion to establish uniqueness.
      if (complete || (candidates.length && products.length <= 1)) break;
      if (number < MAX_PRICE_PAGES) await new Promise(resolve => setTimeout(resolve, 150));
    }
    if (!candidates.length) return unavailable(complete ? 'no_matching_record' : 'no_matching_record_in_latest_300', sel);
    if (products.length) {
      const codes = [...new Set(candidates.map(row => row.product_code || row.product?.code))];
      if (codes.length !== 1) return unavailable('ambiguous_product_at_retailer', sel);
      // If more than one metadata match exists, a truncated price page cannot
      // prove that only one product was observed at the requested retailer.
      if (products.length > 1 && !complete) return unavailable('ambiguous_product_search_incomplete', sel);
      sel.code = codes[0];
    }
    candidates.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
    return json(observedAnswer(candidates[0], sel, `${API}/prices/${candidates[0].id}`));
  } catch (error) {
    return unavailable(/^[a-z_]{1,64}$/.test(error.message) ? error.message : 'source_unavailable', sel);
  }
}
