var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.mjs
var TTL = 900;
var FALLBACK_TTL = 3600;
const CACHE_READ_WAIT_MS = 200;
const CSV_WAIT_MS = 6000;
const COLD_JSON_WAIT_MS = 3000;
const RECENT_JSON_MAX_WAIT_MS = 750;
const CACHE_READ_TIMED_OUT = Symbol("cache read timed out");
var SOURCES = {
  mesa: {
    api: "https://citydata.mesaaz.gov/resource/ghh3-25pq.json",
    page: "https://citydata.mesaaz.gov/d/ghh3-25pq",
    terms: "https://data.mesaaz.gov/stories/s/2dcd-j2nx/",
    fields: "warehouse_code,stock_item,stock_item_description,current_on_hand_quantity,fiscal_month_and_year",
    order: "fiscal_month_and_year DESC,warehouse_code,stock_item",
    limit: 5e3,
    bytes: 4 * 1024 * 1024,
    attribution: "City of Mesa, Arizona \u2014 Business Services",
    license: "City of Mesa Open Data Terms of Use, sections 3(a), 3(e), 3(f)"
  },
  austin: {
    api: "https://datahub.austintexas.gov/resource/etm9-t3cx.json",
    page: "https://datahub.austintexas.gov/d/etm9-t3cx",
    terms: "https://data.austintexas.gov/stories/s/ranj-cccq",
    fields: "id,published_date,financial_name,common_name,tracking_type,stock_number,unit_of_measure,status,total_on_hand,re_order_threshold,re_order_status,re_order_turnaround_time,modified_date",
    order: "published_date DESC,stock_number,id",
    limit: 3e3,
    bytes: 1024 * 1024,
    attribution: "City of Austin \u2014 Austin Transportation and Public Works, Arterial Management",
    license: "Public domain unless otherwise noted in metadata; City of Austin Open Data Terms of Use, Licensing Summary"
  }
};
var memory = /* @__PURE__ */ new Map();
var pending = /* @__PURE__ */ new Map();
var InventoryError = class extends Error {
  static {
    __name(this, "InventoryError");
  }
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
};
var normalize = /* @__PURE__ */ __name((value) => value.trim().toUpperCase().replace(/\s+/g, " "), "normalize");
function stockKey(value) {
  const text = normalize(value), match = text.match(/^(\d{5})[ -]?(\d{3})$/);
  return match ? match[1] + match[2] : text;
}
__name(stockKey, "stockKey");
function location(value) {
  let text = normalize(value);
  // One explicit city and a known site code in parentheses are equivalent
  // to the canonical city:site form. Never strip arbitrary qualifiers.
  const mesaSite = /^(?:CITY OF )?MESA *\( *(CENTRAL|EAST) *\)$/.exec(text);
  if (mesaSite) text = `MESA:${mesaSite[1]}`;
  else if (/^(?:CITY OF )?AUSTIN *\( *TPW-ARTERIAL *\)$/.test(text)) text = "AUSTIN:TPW-ARTERIAL";
  // A city-state prefix is display context only. It must agree with the
  // city and the remaining text must still identify one supported site.
  const prefix = /^(?:CITY OF )?(MESA|AUSTIN)\s*,\s*(AZ|ARIZONA|TX|TEXAS)(?:\s*:\s*([^(),:]+)|\s+\(([^(),:]+)\))$/.exec(text);
  if (prefix && (prefix[1] === "MESA" ? ["AZ", "ARIZONA"] : ["TX", "TEXAS"]).includes(prefix[2])) {
    const city = prefix[1], site = (prefix[3] ?? prefix[4]).trim();
    text = city === "AUSTIN" && ["ARTERIAL", "TPW-ARTERIAL"].includes(site) ? `${city}:${site}` : `${city} ${site}`;
  }
  // Accept the complete publisher department and program hierarchy. The
  // department alone does not identify the Arterial Management inventory.
  const agency = /^(?:CITY OF )?AUSTIN(?: *: *| )(?:TPW|TRANSPORTATION AND PUBLIC WORKS)(?: *, *| *: *| )ARTERIAL MANAGEMENT$/;
  // The publisher also exposes these as two separately labeled fields.
  // Require both exact values once, regardless of their display order.
  const ownership = text.split(/ *; */);
  const exactOwnership = ownership.length === 2 &&
    ownership.some(field => /^DEPARTMENT NAME *: *AUSTIN TRANSPORTATION AND PUBLIC WORKS$/.test(field)) &&
    ownership.some(field => /^PROGRAM NAME *: *ARTERIAL MANAGEMENT$/.test(field));
  if (exactOwnership || agency.test(text) || /^AUSTIN *: *(?:TPW-ARTERIAL|ARTERIAL)$/.test(text) || [
    "AUSTIN TPW ARTERIAL MANAGEMENT",
    "CITY OF AUSTIN TPW ARTERIAL MANAGEMENT",
    "AUSTIN ARTERIAL MANAGEMENT",
    "AUSTIN ARTERIAL MANAGEMENT MATERIALS WAREHOUSE",
    "AUSTIN ARTERIAL MANAGEMENT MATERIALS WAREHOUSE INVENTORY",
    "CURRENT ARTERIAL MANAGEMENT MATERIALS WAREHOUSE INVENTORY", // Austin publisher's exact dataset title.
    "CITY OF AUSTIN ARTERIAL MANAGEMENT MATERIALS WAREHOUSE",
    "AUSTIN TRANSPORTATION AND PUBLIC WORKS ARTERIAL MANAGEMENT"
  ].includes(text) || /^(?:CITY OF )?AUSTIN(?: *: *| )(?:CURRENT )?ARTERIAL MANAGEMENT MATERIALS WAREHOUSE INVENTORY$/.test(text)) {
    return { dataset: "austin", code: "TPW-ARTERIAL", warehouse: "Austin:TPW-ARTERIAL" };
  }
  const qualified = /^(?:CITY OF )?MESA(?:\s*:\s*| )(CENTRAL|EAST)(?: WAREHOUSE)?\s*,\s*(?:AZ|ARIZONA)$/.exec(text)
    || /^(CENTRAL|EAST) WAREHOUSE\s*,\s*(?:CITY OF )?MESA\s*,\s*(?:AZ|ARIZONA)$/.exec(text);
  // Mesa's published title covers both sites. Require one exact site code,
  // optionally copied with the publisher name and the field label.
  const published = /^(?:CITY OF MESA *: *)?BUSINESS SERVICES [-\u2013\u2014] WAREHOUSE INVENTORY \( *(?:WAREHOUSE CODE *: *)?(CENTRAL|EAST) *\)$/.exec(text)
    || /^(?:CITY OF MESA *: *)?BUSINESS SERVICES [-\u2013\u2014] WAREHOUSE INVENTORY *; *WAREHOUSE CODE *: *(CENTRAL|EAST)$/.exec(text);
  const labeledCode = /^(?:CITY OF )?MESA(?: *: *| )WAREHOUSE CODE *: *(CENTRAL|EAST)$/.exec(text);
  const code = published?.[1] ?? qualified?.[1] ?? labeledCode?.[1] ?? text.replace(/^(?:CITY OF )?MESA(?:\s*:\s*| )/, "").replace(/ WAREHOUSE$/, "");
  if (["CENTRAL", "EAST"].includes(code)) return { dataset: "mesa", code, warehouse: "Mesa:" + code };
  throw new InventoryError(422, "unsupported_warehouse", "Supported locations are Mesa:CENTRAL, Mesa:EAST, and Austin:TPW-ARTERIAL; no substitute warehouse is inferred.");
}
__name(location, "location");
function sourceQuery(dataset, format = "json") {
  const source = SOURCES[dataset], url = new URL(source.api.replace(/\.json$/, "." + format));
  url.searchParams.set("$select", source.fields);
  url.searchParams.set("$order", source.order);
  url.searchParams.set("$limit", String(source.limit));
  return url.toString();
}
__name(sourceQuery, "sourceQuery");
function parseCsv(text, dataset) {
  const source = SOURCES[dataset], rows = [];
  let row = [], field = "", state = "start";
  const endField = /* @__PURE__ */ __name(() => {
    row.push(field);
    field = "";
    state = "start";
  }, "endField");
  const endRow = /* @__PURE__ */ __name(() => {
    endField();
    rows.push(row);
    row = [];
    if (rows.length > source.limit + 1) throw new InventoryError(503, "invalid_csv", "Too many source CSV rows.");
  }, "endRow");
  text = text.replace(/^\uFEFF/, "");
  // Terminal empty lines carry no fields. Interior blank lines and malformed
  // records still fail width checks. An open quoted field still fails below.
  let end = text.length;
  while (end > 0 && (text[end - 1] === "\r" || text[end - 1] === "\n")) end--;
  for (let i = 0; i < end; i++) {
    const c = text[i];
    if (state === "quoted") {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else state = "closed";
    } else if (c === ",") endField();
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      endRow();
    } else if (c === '"' && state === "start") state = "quoted";
    else if (c === '"' || state === "closed") throw new InventoryError(503, "invalid_csv", "Invalid source CSV quoting.");
    else {
      field += c;
      state = "plain";
    }
  }
  if (state === "quoted") throw new InventoryError(503, "invalid_csv", "Unclosed source CSV field.");
  if (row.length || field.length || state !== "start") endRow();
  const headers = rows.shift(), expected = source.fields.split(",");
  if (!headers || headers.length !== expected.length || new Set(headers).size !== headers.length || expected.some((k) => !headers.includes(k))) {
    throw new InventoryError(503, "invalid_csv", "Unexpected source CSV schema.");
  }
  return rows.map((values) => {
    if (values.length !== headers.length) throw new InventoryError(503, "invalid_csv", "Unexpected source CSV width.");
    return Object.fromEntries(headers.map((key, i) => [key, values[i]]));
  });
}
__name(parseCsv, "parseCsv");
async function fetchRows(dataset, format, timeout) {
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), timeout);
  const source = SOURCES[dataset];
  try {
    const response = await fetch(sourceQuery(dataset, format), {
      headers: {
        Accept: format === "csv" ? "text/csv" : "application/json",
        "User-Agent": "Telegraph-S2-Warehouse/5.0 (zkasuran; attributed municipal stock verification)"
      },
      signal: controller.signal,
      redirect: "manual",
      cf: { cacheEverything: true, cacheTtl: TTL }
    });
    // A range or delta can parse cleanly while omitting stock or conflicts.
    // Only a full representation can populate the inventory snapshot.
    if (response.status !== 200) {
      void response.body?.cancel().catch(() => {});
      throw new InventoryError(503, "source_unavailable", `Public inventory source returned HTTP ${response.status}.`);
    }
    if (Number(response.headers.get("content-length") || 0) > source.bytes) {
      controller.abort();
      throw new InventoryError(503, "source_too_large", "Source exceeds its bounded response size.");
    }
    const reader = response.body.getReader(), chunks = [];
    let size = 0;
    try {
      for (; ; ) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > source.bytes) {
          // Stop the transfer without making fallback wait for source cleanup.
          void reader.cancel().catch(() => {});
          controller.abort();
          throw new InventoryError(503, "source_too_large", "Source exceeds its bounded response size.");
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const rows = format === "csv" ? parseCsv(text, dataset) : JSON.parse(text);
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    return { rows, sha256: Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join(""), bytes: size };
  } finally {
    clearTimeout(timer);
  }
}
__name(fetchRows, "fetchRows");
function integer(raw) {
  if (typeof raw !== "string" || !/^\d+(?:\.0+)?$/.test(raw) || !Number.isSafeInteger(Number(raw)) || Number(raw) > 1e12) {
    throw new InventoryError(503, "invalid_quantity", "Source quantity is missing, negative, nonintegral, or outside canonical bounds; no zero is substituted.");
  }
  return Number(raw);
}
__name(integer, "integer");
function sameQuantity(a, b) {
  if (a === b) return true; // Identical invalid values still fail at answer time.
  try {
    return integer(a) === integer(b);
  } catch {
    return false;
  }
}
function publicationNominal(dataset, label) {
  const pattern = dataset === "mesa" ? /^\d{4}-\d{2}-01T00:00:00(?:\.000)?$/ : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?$/;
  if (typeof label !== "string" || !pattern.test(label)) throw new InventoryError(503, "invalid_period", "Invalid source calendar label.");
  // Z is only an ordering convention here, not the publisher's timezone.
  const normalized = (label.length === 19 ? label + ".000" : label) + "Z";
  const nominal = Date.parse(normalized);
  if (!Number.isFinite(nominal) || new Date(nominal).toISOString() !== normalized) throw new InventoryError(503, "invalid_period", "Invalid source calendar label.");
  return nominal;
}
function validatePeriod(dataset, label, now = Date.now()) {
  const nominal = publicationNominal(dataset, label);
  const oldest = dataset === "austin" ? nominal - 14 * 36e5 : nominal;
  const ageLimit = dataset === "mesa" ? 93 : 7;
  if (oldest > now + 3e5 || now - oldest > ageLimit * 864e5) throw new InventoryError(503, "stale_source", "The published source is future-dated or outside its freshness bound.");
  return nominal;
}
__name(validatePeriod, "validatePeriod");
function buildSnapshot(dataset, rows, now = Date.now()) {
  const source = SOURCES[dataset];
  if (!Array.isArray(rows) || !rows.length || rows.length > source.limit) throw new InventoryError(503, "invalid_source", "No usable bounded source snapshot.");
  const dateField = dataset === "mesa" ? "fiscal_month_and_year" : "published_date", label = rows[0]?.[dateField];
  const current = validatePeriod(dataset, label, now), periods = new Map([[label, current]]);
  const periodOf = (row) => {
    const value = row?.[dateField];
    if (!periods.has(value)) periods.set(value, publicationNominal(dataset, value));
    return periods.get(value);
  };
  if (rows.length === source.limit && (dataset === "austin" || periodOf(rows.at(-1)) === current)) {
    throw new InventoryError(503, "incomplete_snapshot", "Bounded source snapshot may be truncated; no partial inventory is served.");
  }
  const items = /* @__PURE__ */ Object.create(null), names = /* @__PURE__ */ Object.create(null), recordIds = /* @__PURE__ */ Object.create(null);
  const mesaDescriptions = Object.create(null);
  const mesaCompoundDescriptions = Object.create(null);
  let previous = current, count = 0;
  const index = /* @__PURE__ */ __name((map, name, key) => {
    const n = normalize(name);
    if (!n) return;
    if (map[n] && map[n] !== key) map[n] = "ambiguous";
    else if (!map[n]) map[n] = key;
  }, "index");
  for (const row of rows) {
    const period = periodOf(row);
    if (period > previous) throw new InventoryError(503, "unordered_source", "Source did not honor newest-period ordering.");
    previous = period;
    if (dataset === "austin" && period !== current) throw new InventoryError(503, "mixed_publication", "Current Austin view contains mixed publication labels.");
    if (period !== current) continue;
    if (dataset === "mesa") {
      if (typeof row.stock_item !== "string" || typeof row.warehouse_code !== "string" || typeof row.stock_item_description !== "string") throw new InventoryError(503, "invalid_identity", "Missing source item identity.");
      const code = normalize(row.warehouse_code), key = code + ":" + stockKey(row.stock_item);
      const record = {
        stock_item: row.stock_item,
        warehouse_code: code,
        raw_quantity: row.current_on_hand_quantity,
        description: row.stock_item_description,
        descriptions: [row.stock_item_description],
        source_record_count: 1
      };
      const previousItem = items[key];
      if (previousItem && (previousItem.conflict || previousItem.stock_item !== record.stock_item || !sameQuantity(previousItem.raw_quantity, record.raw_quantity))) {
        items[key] = { conflict: true, stock_item: previousItem.stock_item,
          raw_id_conflict: previousItem.raw_id_conflict || previousItem.stock_item !== record.stock_item };
      }
      else if (!items[key]) items[key] = record;
      else {
        items[key].source_record_count++;
        if (!items[key].descriptions.includes(record.description)) items[key].descriptions.push(record.description);
        items[key].descriptions.sort();
        items[key].description = items[key].descriptions.join(" | ");
      }
      index(names, code + ":" + row.stock_item_description, key);
      const descKey = code + ":" + normalize(record.description);
      const prior = mesaDescriptions[descKey];
      if (!prior) mesaDescriptions[descKey] = { key, ...record };
      else if (prior.conflict || prior.key !== key || prior.description !== record.description ||
          prior.stock_item !== record.stock_item || !sameQuantity(prior.raw_quantity, record.raw_quantity)) {
        mesaDescriptions[descKey] = { conflict: true };
      } else prior.source_record_count++;
      const compoundKey = JSON.stringify([key, normalize(record.description)]);
      const compoundPrior = mesaCompoundDescriptions[compoundKey];
      if (!compoundPrior) mesaCompoundDescriptions[compoundKey] = { key, ...record, descriptions: [record.description] };
      else if (compoundPrior.conflict || compoundPrior.description !== record.description ||
          compoundPrior.stock_item !== record.stock_item || !sameQuantity(compoundPrior.raw_quantity, record.raw_quantity)) {
        mesaCompoundDescriptions[compoundKey] = { conflict: true };
      } else compoundPrior.source_record_count++;
    } else {
      if (typeof row.stock_number !== "string" || !row.stock_number.trim() || typeof row.common_name !== "string" || typeof row.financial_name !== "string" || typeof row.id !== "string") throw new InventoryError(503, "invalid_identity", "Missing source item identity.");
      const key = normalize(row.stock_number);
      items[key] = items[key] ? { conflict: true } : row;
      index(names, row.common_name, key);
      index(names, row.financial_name, key);
      index(recordIds, row.id, key);
    }
    count++;
  }
  // Only retain the description rows needed to resolve conflicts in the SKU index.
  const descriptionRows = Object.fromEntries(Object.entries(mesaDescriptions).filter(([name, row]) =>
    !row.conflict && names[name] === row.key && items[row.key]?.conflict && !items[row.key].raw_id_conflict));
  const compoundDescriptionRows = Object.fromEntries(Object.entries(mesaCompoundDescriptions).filter(([_, row]) =>
    !row.conflict && items[row.key]?.conflict && !items[row.key].raw_id_conflict &&
    names[row.warehouse_code + ":" + normalize(row.description)] === "ambiguous"));
  return {
    dataset,
    label,
    period: label,
    items,
    names,
    recordIds,
    ...(Object.keys(descriptionRows).length ? { descriptionRows } : {}),
    ...(Object.keys(compoundDescriptionRows).length ? { compoundDescriptionRows } : {}),
    current_period_rows: count,
    fetched_at: new Date(now).toISOString(),
    expires: now + TTL * 1e3,
    fallback_expires: now + FALLBACK_TTL * 1e3
  };
}
__name(buildSnapshot, "buildSnapshot");
function recentSnapshot(snapshot, dataset, now = Date.now()) {
  if (!snapshot || snapshot.dataset !== dataset || !Number.isFinite(snapshot.fallback_expires) || snapshot.fallback_expires <= now || !/^[0-9a-f]{64}$/.test(snapshot.source_content_sha256)) return false;
  const fetched = Date.parse(snapshot.fetched_at);
  if (!Number.isFinite(fetched) || fetched > now || now - fetched > FALLBACK_TTL * 1e3) return false;
  try {
    validatePeriod(dataset, snapshot.label, now);
  } catch {
    return false;
  }
  return true;
}
__name(recentSnapshot, "recentSnapshot");
function usableCachedIndexes(snapshot, dataset) {
  const index = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  const count = snapshot?.current_period_rows;
  if (!Number.isSafeInteger(count) || count < 1 || count > SOURCES[dataset].limit ||
      snapshot.period !== snapshot.label || !["csv", "json"].includes(snapshot.source_transport) ||
      !Number.isFinite(snapshot.expires) || snapshot.expires > snapshot.fallback_expires ||
      !index(snapshot.items) || !index(snapshot.names) || !index(snapshot.recordIds) ||
      (snapshot.descriptionRows !== void 0 && !index(snapshot.descriptionRows)) ||
      (snapshot.compoundDescriptionRows !== void 0 && !index(snapshot.compoundDescriptionRows))) return false;
  const items = Object.entries(snapshot.items);
  if (!items.length || items.length > count) return false;
  // A key can exist and still point at the wrong product or location.
  for (const [key, row] of items) {
    if (!index(row)) return false;
    if (dataset === "austin") {
      // Austin conflict sentinels deliberately contain no selected source row.
      if (row.conflict !== true && (typeof row.stock_number !== "string" || normalize(row.stock_number) !== key)) return false;
    } else {
      if (typeof row.stock_item !== "string") return false;
      const stock = stockKey(row.stock_item);
      if (row.conflict === true) {
        const separator = key.indexOf(":");
        if (separator < 1 || key.slice(separator + 1) !== stock) return false;
      } else if (typeof row.warehouse_code !== "string" || `${row.warehouse_code}:${stock}` !== key) return false;
    }
  }
  // A readable cache can still have an incomplete item index. Never turn a
  // broken reference into an authoritative publisher not-found response.
  const equalsAlias = (value, alias) => typeof value === "string" && normalize(value) === alias;
  const bindsAlias = ([alias, key], recordId) => {
    if (key === "ambiguous") return true;
    if (typeof key !== "string" || !Object.hasOwn(snapshot.items, key)) return false;
    const row = snapshot.items[key];
    // Conflict markers do not contain a selected record and cannot alone
    // establish a quantity. For Mesa they must still stay in their site.
    if (dataset === "austin") {
      return row.conflict === true || (recordId ? equalsAlias(row.id, alias) :
        equalsAlias(row.common_name, alias) || equalsAlias(row.financial_name, alias));
    }
    if (recordId) return false;
    const prefix = key.slice(0, key.indexOf(":") + 1);
    return alias.startsWith(prefix) && (row.conflict === true || Array.isArray(row.descriptions) &&
      row.descriptions.some(title => equalsAlias(title, alias.slice(prefix.length))));
  };
  const names = Object.entries(snapshot.names), ids = Object.entries(snapshot.recordIds);
  return names.length <= count * 2 && ids.length <= count &&
    names.every(entry => bindsAlias(entry, false)) && ids.every(entry => bindsAlias(entry, true));
}
async function readCachedSnapshot(cache, key) {
  if (!cache) return undefined;
  let timer;
  try {
    const timeout = new Promise(resolve => { timer = setTimeout(() => resolve(CACHE_READ_TIMED_OUT), CACHE_READ_WAIT_MS); });
    const read = (async () => {
      const saved = await cache.match(key);
      return saved ? await saved.json() : undefined;
    })();
    return await Promise.race([read, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
async function getSnapshot(dataset, request, ctx) {
  const hot = memory.get(dataset), now = Date.now();
  if (hot?.expires > now && recentSnapshot(hot, dataset, now)) return hot;
  if (pending.has(dataset)) return pending.get(dataset);
  const key = new Request(new URL(`/_inventory_snapshot/g5b/${dataset}`, request.url));
  const promise = (async () => {
    let fallback = recentSnapshot(memory.get(dataset), dataset) ? memory.get(dataset) : void 0;
    const publicationTime = (value) => value ? Date.parse(value.label + "Z") : -Infinity;
    let newestPublication = publicationTime(hot);
    let cache, cacheReadComplete = false;
    try {
      cache = globalThis.caches?.default;
      const snapshot2 = await readCachedSnapshot(cache, key);
      cacheReadComplete = snapshot2 !== CACHE_READ_TIMED_OUT;
      if (snapshot2 && cacheReadComplete) {
        if (recentSnapshot(snapshot2, dataset) && usableCachedIndexes(snapshot2, dataset) &&
            publicationTime(snapshot2) >= newestPublication) {
          newestPublication = publicationTime(snapshot2);
          if (!fallback || newestPublication > publicationTime(fallback) ||
              Date.parse(snapshot2.fetched_at) > Date.parse(fallback.fetched_at)) fallback = snapshot2;
          if (snapshot2.expires > Date.now()) {
            memory.set(dataset, snapshot2);
            return snapshot2;
          }
        }
      }
    } catch {
      // An unreadable edge cache is not a publisher snapshot.
    }
    // HTTP 200 is not a successful refresh until the whole snapshot validates.
    const loadSnapshot = async (format, timeout) => {
      const result = await fetchRows(dataset, format, timeout);
      const parsed = buildSnapshot(dataset, result.rows);
      if (publicationTime(parsed) < newestPublication) {
        throw new InventoryError(503, "older_publication", "The publisher response predates the latest known publication.");
      }
      return {
        ...parsed,
        source_api: sourceQuery(dataset, format),
        source_transport: format,
        source_content_sha256: result.sha256,
        source_content_bytes: result.bytes,
        cache_state: "verified_snapshot"
      };
    };
    let snapshot;
    const csvStarted = performance.now();
    try {
      snapshot = await loadSnapshot("csv", CSV_WAIT_MS);
    } catch {
      if (recentSnapshot(fallback, dataset)) {
        // Use the short budget only if the fallback will still be usable at
        // its end. Otherwise allow the existing cold budget for one JSON read.
        const stillUsable = recentSnapshot(fallback, dataset, Date.now() + RECENT_JSON_MAX_WAIT_MS);
        const remaining = stillUsable ? Math.min(RECENT_JSON_MAX_WAIT_MS, CSV_WAIT_MS - (performance.now() - csvStarted)) : COLD_JSON_WAIT_MS;
        if (remaining >= 250) {
          try { snapshot = await loadSnapshot("json", remaining); } catch { /* Preserve verified fallback only. */ }
        }
        if (!snapshot) {
          if (!recentSnapshot(fallback, dataset)) throw new InventoryError(503, "stale_source", "The cached snapshot expired during refresh.");
          // Preserve the original fetched time and never write a failed refresh.
          memory.set(dataset, fallback);
          return { ...fallback, cache_state: "refresh_failed_recent_snapshot" };
        }
      } else {
        snapshot = await loadSnapshot("json", COLD_JSON_WAIT_MS);
      }
    }
    memory.set(dataset, snapshot);
    try {
      // A timed-out or rejected read is not a confirmed miss. Do not overwrite an
      // unseen shared publication with this request's local fallback.
      if (cache && cacheReadComplete && typeof ctx?.waitUntil === "function") {
        const write = cache.put(key, new Response(JSON.stringify(snapshot), {
          headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${FALLBACK_TTL}` }
        }));
        ctx.waitUntil(Promise.resolve(write).catch(() => {}));
      }
    } catch {
      // Optional persistence cannot invalidate a snapshot already verified.
    }
    return snapshot;
  })();
  pending.set(dataset, promise);
  try {
    return await promise;
  } finally {
    pending.delete(dataset);
  }
}
__name(getSnapshot, "getSnapshot");
const MESA_DISPLAY_SKU = /^(\d{5})[ \u2010\u2011-]?(\d{3}|\d{2}[A-Z])$/;
function mesaDisplayKey(snapshot, prefix, stock) {
  const key = prefix + stockKey(stock);
  if (snapshot.items[key]) return key;
  const split = MESA_DISPLAY_SKU.exec(stock);
  if (!split) return key;
  const [, left, right] = split;
  // The publisher's stock_item field is text. Letter-suffix IDs keep their
  // exact source spelling in the index and need a unique in-warehouse match.
  const separators = /[A-Z]$/.test(right) ? ["", " ", "-", "\u2010", "\u2011"]
    : /[\u2010\u2011]/.test(stock) ? ["", "\u2010", "\u2011"] : [];
  const matches = separators.map(separator => prefix + left + separator + right).filter(id => snapshot.items[id]);
  if (matches.length > 1) throw new InventoryError(409, "ambiguous_item", "Source stock numbers differ only by separator; supply the exact stock number.");
  return matches[0] ?? key;
}
function quotedVariants(text) {
  const paired = (text.startsWith('"') && text.endsWith('"')) || (text.startsWith("“") && text.endsWith("”"));
  const title = paired ? text.slice(1, -1).trim() : text;
  if (!title || /^["“”]|["“”]$/.test(title)) return [];
  // Only try the whole description with one wrapper changed. Never fold an
  // internal mark or use the description index to guess an identifier.
  return [title, `"${title}"`, `“${title}”`].filter(value => value !== text);
}
function quotedDescription(snapshot, prefix, sku) {
  const matches = quotedVariants(normalize(sku)).map(value => ({ value, key: snapshot.names[prefix + value] })).filter(match => match.key);
  if (matches.some(match => match.key === "ambiguous") || new Set(matches.map(match => match.key)).size > 1 ||
      (matches.length > 1 && snapshot.items[matches[0].key]?.conflict)) {
    throw new InventoryError(409, "ambiguous_item", "Quoted descriptions match competing source records; supply the exact stock number and description.");
  }
  return matches[0] ?? null;
}
function unwrappedStockCode(text) {
  const match = /^(?:"([^"]+)"|“([^“”]+)”)$/.exec(text);
  return match ? (match[1] ?? match[2]).trim() : null;
}
function qualifiedAustinName(snapshot, column, value) {
  let match;
  // The common index combines both name columns. A qualified lookup can
  // safely narrow that collision using the same bounded publisher snapshot.
  for (const [key, row] of Object.entries(snapshot.items)) {
    // A duplicate stock marker does not retain the original field values.
    if (row.conflict || typeof row[column] !== "string") return "ambiguous";
    if (normalize(row[column]) !== value) continue;
    if (match !== void 0) return "ambiguous";
    match = key;
  }
  return match;
}
function answer(snapshot, sku, warehouse, now = Date.now()) {
  const loc = location(warehouse), source = SOURCES[loc.dataset];
  if (snapshot.dataset !== loc.dataset) throw new InventoryError(503, "invalid_source", "Snapshot does not belong to the requested source.");
  validatePeriod(loc.dataset, snapshot.label, now);
  const code = loc.dataset === "mesa" ? loc.code + ":" : "";
  let key = code + (loc.dataset === "mesa" ? stockKey(sku) : normalize(sku));
  let matchedDescription = false;
  let descriptionText = sku;
  let exactCompoundRow;
  if (!snapshot.items[key]) {
    const matches = [snapshot.names[code + normalize(sku)], snapshot.recordIds?.[normalize(sku)]].filter(Boolean);
    if (matches.includes("ambiguous") || new Set(matches).size > 1) throw new InventoryError(409, "ambiguous_item", "Source item identifier or description is ambiguous; supply the exact stock number.");
    if (matches[0]) {
      key = matches[0];
      matchedDescription = loc.dataset === "mesa";
    }
    else {
      // Labels are display text, not permission to search for a number in prose.
      const text = normalize(sku);
      const labeled = /^(?:SKU|STOCK NUMBER|STOCK ITEM(?: ID)?)\s*[:#]\s*(.+)$/.exec(text) ||
        (loc.dataset === "mesa" ? /^STOCK ITEM(?: ID)? (\d.*)$/ : /^STOCK NUMBER (\d.*)$/).exec(text);
      // The entire description must belong to the stock code in this snapshot.
      const compound = /^([0-9A-Z]+(?:[ \u2010\u2011-][0-9A-Z]+)*)\s+\((.+)\)$/.exec(labeled?.[1] ?? text);
      const validShape = compound && (loc.dataset === "mesa" ? MESA_DISPLAY_SKU.test(compound[1]) : /^\d+(?:-\d+)*$/.test(compound[1]));
      if (validShape) {
        const stock = compound[1];
        key = loc.dataset === "mesa" ? mesaDisplayKey(snapshot, code, stock) : stock;
        const item = snapshot.items[key];
        descriptionText = normalize(compound[2]);
        // A site-wide title collision does not make an exact stock-and-title
        // lookup ambiguous. Never use this scoped index for title-only aliases.
        if (loc.dataset === "mesa" && item?.conflict && !item.raw_id_conflict) {
          exactCompoundRow = snapshot.compoundDescriptionRows?.[JSON.stringify([key, descriptionText])];
        }
        const titles = loc.dataset === "mesa" ? item?.descriptions : item && !item.conflict ? [item.common_name, item.financial_name] : [];
        const belongs = (value) => titles?.some(name => normalize(name) === value) ||
          (loc.dataset === "mesa" && item?.conflict && !item.raw_id_conflict && snapshot.descriptionRows?.[code + value]?.key === key);
        if (!exactCompoundRow && !belongs(descriptionText)) {
          // Match only within the designated stock number and warehouse.
          const variants = quotedVariants(descriptionText), matches = variants.filter(belongs);
          const undecided = (value) => {
            const indexed = snapshot.names[code + value];
            return indexed === "ambiguous" || (indexed === key && !belongs(value));
          };
          if (item?.conflict && (matches.length !== 1 || [descriptionText, ...variants].some(undecided))) {
            throw new InventoryError(409, "conflicting_records", "Source has conflicting records for this stock number.");
          }
          if (!matches.length) throw new InventoryError(404, "item_not_found", "No record matches the stock number and complete description at this warehouse.");
          descriptionText = matches[0];
        }
        matchedDescription = loc.dataset === "mesa";
      } else if (labeled) {
        const id = unwrappedStockCode(labeled[1]) ?? labeled[1];
        if (loc.dataset === "mesa" && MESA_DISPLAY_SKU.test(id)) key = mesaDisplayKey(snapshot, code, id);
        if (loc.dataset === "austin" && /^\d+(?:-\d+)*$/.test(id)) key = id;
      } else if (loc.dataset === "mesa") {
        // Accept display separators only for Mesa's five/three stock shape.
        // Exact publisher IDs and descriptions always take precedence.
        key = mesaDisplayKey(snapshot, code, normalize(sku));
      }
    }
  }
  if (!snapshot.items[key]) {
    // The labeled Austin Record ID belongs only to the publisher record-ID
    // index. Never resolve its value as a stock number or a description.
    const record = loc.dataset === "austin" && /^RECORD ID *: *(\S+)$/.exec(normalize(sku));
    if (record) {
      const target = snapshot.recordIds?.[record[1]];
      if (target === "ambiguous") throw new InventoryError(409, "ambiguous_item", "Publisher record ID is ambiguous; supply the exact stock number.");
      const item = target && Object.hasOwn(snapshot.items, target) ? snapshot.items[target] : null;
      if (item?.conflict) throw new InventoryError(409, "conflicting_records", "Source has conflicting records for this stock number.");
      if (typeof item?.id === "string" && normalize(item.id) === record[1]) key = target;
    }
  }
  if (!snapshot.items[key]) {
    // The complete label and value must refer to a field on the selected
    // publisher row. Do not reinterpret a name as an ID or another field.
    const field = /^(COMMON NAME|FINANCIAL NAME|STOCK ITEM DESCRIPTION) *: *(.+)$/.exec(normalize(sku));
    if (field && (loc.dataset === "mesa") === (field[1] === "STOCK ITEM DESCRIPTION")) {
      const austinColumn = field[1] === "COMMON NAME" ? "common_name" : "financial_name";
      let target = snapshot.names[code + field[2]];
      if (loc.dataset === "austin" && target === "ambiguous") {
        target = qualifiedAustinName(snapshot, austinColumn, field[2]);
      }
      if (target === "ambiguous") throw new InventoryError(409, "ambiguous_item", "Source description is ambiguous; supply the exact stock number.");
      const item = target && Object.hasOwn(snapshot.items, target) ? snapshot.items[target] : null;
      if (item && loc.dataset === "mesa") {
        key = target;
        matchedDescription = true;
        descriptionText = field[2];
      } else if (item) {
        if (item.conflict) throw new InventoryError(409, "conflicting_records", "Source has conflicting records for this stock number.");
        const value = item[austinColumn];
        if (typeof value === "string" && normalize(value) === field[2]) key = target;
      }
    }
  }
  if (!snapshot.items[key]) {
    const alias = quotedDescription(snapshot, code, sku);
    if (alias) {
      key = alias.key;
      matchedDescription = loc.dataset === "mesa";
      descriptionText = alias.value;
    }
  }
  if (!snapshot.items[key]) {
    // Apply one balanced display wrapper only to an entire stock code.
    // Exact stock, description and record-ID matches retain precedence.
    const id = unwrappedStockCode(normalize(sku)) ?? "";
    if (loc.dataset === "mesa" && MESA_DISPLAY_SKU.test(id)) key = mesaDisplayKey(snapshot, code, id);
    else if (loc.dataset === "austin" && /^\d+(?:-\d+)*$/.test(id)) key = id;
  }
  let row = snapshot.items[key];
  const described = matchedDescription && row?.conflict && !row.raw_id_conflict
    ? exactCompoundRow ?? snapshot.descriptionRows?.[code + normalize(descriptionText)] : null;
  const resolvedByDescription = described?.key === key && described.stock_item === row.stock_item;
  if (resolvedByDescription) row = described;
  if (!row) throw new InventoryError(404, "item_not_found", "No record exists for this item and warehouse in the published snapshot; absence is not zero stock.");
  if (row.conflict) throw new InventoryError(409, "conflicting_records", "Source has duplicate/conflicting item records; no quantity is asserted.");
  const check = new URL(source.api.replace(/\.json$/, ".csv"));
  const quote = /* @__PURE__ */ __name((value) => "'" + value.replace(/'/g, "''") + "'", "quote");
  const provenance = {
    status: "ok",
    unit: "units",
    source_fetched_at: snapshot.fetched_at,
    source_cache_state: snapshot.cache_state || "verified_snapshot",
    source_snapshot_age_seconds: Math.max(0, Math.floor((now - Date.parse(snapshot.fetched_at)) / 1e3)),
    source_content_sha256: snapshot.source_content_sha256,
    source_content_bytes: snapshot.source_content_bytes,
    source_api: snapshot.source_api || sourceQuery(loc.dataset),
    source_transport: snapshot.source_transport || "json",
    attribution: source.attribution,
    license: source.license,
    license_url: source.terms
  };
  if (loc.dataset === "mesa") {
    const quantity2 = integer(row.raw_quantity), compact = stockKey(row.stock_item);
    const id = /^\d{8}$/.test(compact) ? compact.slice(0, 5) + "-" + compact.slice(5) : row.stock_item.trim();
    check.searchParams.set("$where", `warehouse_code=${quote(loc.code)} AND stock_item=${quote(row.stock_item)} AND fiscal_month_and_year=${quote(snapshot.label)}` +
      (resolvedByDescription ? ` AND stock_item_description=${quote(row.description)}` : ""));
    check.searchParams.set("$limit", "20");
    return {
      quantity: quantity2,
      sku: id,
      warehouse: loc.warehouse,
      as_of: null,
      summary: `City of Mesa reports ${quantity2} stock units of ${id} (${row.description}) at ${loc.code} for ${snapshot.label.slice(0, 7)}; physical reading time is not published.` +
        (resolvedByDescription ? " Exact item description selected this record; the shared SKU alone is ambiguous." : ""),
      source: source.page,
      reporting_period: snapshot.label.slice(0, 7),
      as_of_precision: "unknown_physical_reading_time",
      source_reporting_date: snapshot.label,
      as_of_basis: "Source date is a reporting-month label, not a physical inventory-reading timestamp.",
      ...provenance,
      item_description: row.description,
      source_stock_item: row.stock_item,
      source_descriptions: row.descriptions,
      source_record_count: row.source_record_count,
      source_record_check: check.toString(),
      duplicate_record_basis: row.source_record_count > 1 ? (resolvedByDescription
        ? "Identical source stock ID, description, warehouse, reporting period and on-hand count; no summation."
        : "Same exact stock ID, warehouse, reporting period and on-hand count; descriptions retained without summation.") : void 0
    };
  }
  if (normalize(row.common_name) === "NO INVENTORY USED" && normalize(row.financial_name) === "NO INVENTORY USED") {
    throw new InventoryError(422, "non_inventory_record", "The publisher identifies this record as No Inventory Used; no physical stock quantity is asserted.");
  }
  if (row.status !== "ACTIVE") throw new InventoryError(422, "inactive_item", "The source item is not ACTIVE.");
  if (row.unit_of_measure !== "EA") throw new InventoryError(422, "unsupported_unit", "Only each-measured Austin stock is expressible as canonical units; lengths are not converted to each counts.");
  const quantity = integer(row.total_on_hand);
  check.searchParams.set("$where", `stock_number=${quote(row.stock_number)} AND published_date=${quote(snapshot.label)}`);
  check.searchParams.set("$limit", "20");
  let threshold = null, thresholdInvalid = false;
  if (row.re_order_threshold != null && row.re_order_threshold !== "") {
    try {
      threshold = integer(row.re_order_threshold);
    } catch (error) {
      if (!(error instanceof InventoryError) || error.code !== "invalid_quantity") throw error;
      // Reorder metadata is not evidence for the already validated count.
      thresholdInvalid = true;
    }
  }
  return {
    quantity,
    sku: row.stock_number,
    warehouse: loc.warehouse,
    as_of: null,
    summary: `City of Austin TPW Arterial Management publishes ${quantity} each of ${row.stock_number} (${row.common_name}) on hand for ${snapshot.label.slice(0, 10)}; physical reading time is not published.`,
    source: source.page,
    source_publication_label: snapshot.label,
    source_unit: row.unit_of_measure,
    reorder_threshold: threshold,
    ...(thresholdInvalid ? { reorder_threshold_status: "invalid_source_value" } : {}),
    source_reorder_status: row.re_order_status ?? null,
    source_reorder_turnaround_time: row.re_order_turnaround_time ?? null,
    as_of_precision: "unknown_physical_reading_time",
    as_of_basis: "Publication has a floating local-time label without timezone; it is not an exact physical inventory reading.",
    ...provenance,
    source_record_id: row.id,
    item_description: row.common_name,
    source_financial_name: row.financial_name,
    source_record_check: check.toString(),
    source_record_modified_at: row.modified_date,
    warehouse_scope: "Published TPW Arterial Management Materials Warehouse Inventory population; no individual building or private facility inferred."
  };
}
__name(answer, "answer");
function json(value, status = 200) {
  return new Response(JSON.stringify(value), { status, headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  } });
}
__name(json, "json");
var worker_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method !== "GET") return json({ status: "error", error: { code: "method_not_allowed", message: "Use GET." } }, 405);
    // Both inventory endpoints accept one trailing slash. Do not rewrite
    // unknown paths or redirect a caller that has supplied query parameters.
    if (!["/", "/health", "/inventory", "/inventory/", "/public-inventory", "/public-inventory/"].includes(url.pathname)) return json({ status: "error", error: { code: "not_found", message: "Use /inventory." } }, 404);
    const skuValues = url.searchParams.getAll("sku"), warehouseValues = url.searchParams.getAll("warehouse");
    const [sku] = skuValues, [warehouse] = warehouseValues;
    const discovery = url.pathname === "/" || url.pathname === "/health";
    const repeated = skuValues.length > 1 || warehouseValues.length > 1;
    // Discovery is independent of query fields. An inventory lookup cannot
    // hide a repeated field behind an empty value or a template placeholder.
    if (discovery || !repeated && (!sku && !warehouse || /\{(?:sku|warehouse)\}/.test((sku || "") + (warehouse || "")))) {
      return json({
        status: "template_probe",
        intent: "WAREHOUSE_INVENTORY_GENERAL",
        summary: "Provide a real municipal stock ID and Mesa:CENTRAL, Mesa:EAST, or Austin:TPW-ARTERIAL to retrieve published warehouse inventory.",
        request_template: "/inventory?sku={sku}&warehouse={warehouse}",
        as_of: null,
        sources: Object.values(SOURCES).map((s) => ({ source: s.page, license_url: s.terms }))
      });
    }
    let source;
    try {
      if (skuValues.length !== 1 || warehouseValues.length !== 1 || !sku?.trim() || !warehouse?.trim() || new TextEncoder().encode(sku).length > 256 || new TextEncoder().encode(warehouse).length > 256 || /[\x00-\x1f]/.test(sku + warehouse)) {
        throw new InventoryError(400, "invalid_params", "sku and warehouse must each be a single nonempty string up to 256 UTF-8 bytes, without control characters.");
      }
      const loc = location(warehouse);
      source = SOURCES[loc.dataset];
      return json(answer(await getSnapshot(loc.dataset, request, ctx), sku, warehouse));
    } catch (error) {
      // A question about a warehouse or an item this miner has no record of is answered, not refused: the honest answer is "insufficient data",
      // said plainly, with what the miner can read and why this question is outside it. No quantity is guessed and a missing record is never zero.
      if (error instanceof InventoryError && (error.code === "unsupported_warehouse" || error.code === "item_not_found")) {
        const covered = ["Mesa:CENTRAL", "Mesa:EAST", "Austin:TPW-ARTERIAL"];
        const why = error.code === "unsupported_warehouse"
          ? `${String(warehouse).slice(0, 80)} is not a warehouse this miner can read. It reads the published inventories of ${covered.join(", ")} and infers no substitute.`
          : `The published snapshot has no record for item ${String(sku).slice(0, 80)} at ${String(warehouse).slice(0, 80)}. A missing record is not zero stock.`;
        return json({
          status: "ok",
          found: false,
          verdict: "Insufficient data",
          answer: "Insufficient data",
          sku,
          warehouse,
          quantity: null,
          unit: "units",
          as_of: new Date().toISOString(),
          confidence: 0.8,
          summary: `Insufficient data. ${why} No quantity is guessed.`,
          reason: error.message,
          reason_code: error.code,
          coverage: covered,
          source: source?.page ?? null,
          attribution: source?.attribution ?? null
        });
      }
      return json({
        status: "error",
        error: {
          code: error.code || "source_unavailable",
          message: error instanceof InventoryError ? error.message : "The public source could not be read; no quantity is asserted."
        },
        source: source?.page,
        attribution: source?.attribution
      }, error.status || 503);
    }
  }
};
export {
  FALLBACK_TTL,
  InventoryError,
  SOURCES,
  TTL,
  answer,
  buildSnapshot,
  worker_default as default,
  fetchRows,
  getSnapshot,
  integer,
  location,
  parseCsv,
  recentSnapshot,
  sourceQuery,
  stockKey,
  validatePeriod
};
