var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.mjs
var UA = "zkasuran-telegraph-s2-corp-atlas/1.0 (keyless public registry lookup; cached, bounded requests)";
var TTL = 120;
var memory = /* @__PURE__ */ new Map();
var pending = /* @__PURE__ */ new Map();
var GLEIF = "https://api.gleif.org/api/v1/lei-records";
var CH = "https://find-and-update.company-information.service.gov.uk";
var BRREG = "https://data.brreg.no/enhetsregisteret/api/enheter";
var FR = "https://recherche-entreprises.api.gouv.fr/search";
var LICENSES = {
  gleif: { name: "CC0-1.0", url: "https://www.gleif.org/en/meta/lei-data-terms-of-use", attribution: "Global Legal Entity Identifier Foundation (GLEIF), Global LEI Index." },
  uk: { name: "OGL-3.0", url: "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/", attribution: "Contains public sector information licensed under the Open Government Licence v3.0. Source: Companies House." },
  no: { name: "NLOD-2.0", url: "https://data.norge.no/nlod/en/2.0", attribution: "Contains data under the Norwegian licence for Open Government data (NLOD) distributed by the Br\xF8nn\xF8ysund Register Centre." },
  fr: { name: "Licence Ouverte 2.0", url: "https://www.etalab.gouv.fr/licence-ouverte-open-licence/", attribution: "Source: data.gouv.fr API Recherche d\u2019entreprises, INSEE Sirene / Annuaire des Entreprises, Licence Ouverte 2.0." }
};
var RegistryError = class extends Error {
  static {
    __name(this, "RegistryError");
  }
  constructor(status, code, message, details = void 0) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
};
function normalizeName(value) {
  return String(value).normalize("NFKD").replace(/\p{M}/gu, "").toUpperCase().replace(/&/g, " AND ").replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/\s+/g, " ");
}
__name(normalizeName, "normalizeName");
function compact(value) {
  return String(value ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}
__name(compact, "compact");
var aliases = {
  UK: "GB",
  "UNITED KINGDOM": "GB",
  "GREAT BRITAIN": "GB",
  BRITAIN: "GB",
  "UNITED STATES": "US",
  "UNITED STATES OF AMERICA": "US",
  USA: "US",
  AMERICA: "US",
  "CALIFORNIA": "US-CA",
  "WASHINGTON": "US-WA",
  "WASHINGTON STATE": "US-WA",
  "DELAWARE": "US-DE",
  "NEW YORK": "US-NY",
  "NEVADA": "US-NV",
  "TEXAS": "US-TX",
  "MASSACHUSETTS": "US-MA",
  "FLORIDA": "US-FL",
  "ILLINOIS": "US-IL",
  "SOUTH KOREA": "KR",
  "KOREA REPUBLIC OF": "KR",
  "REPUBLIC OF KOREA": "KR",
  "CZECH REPUBLIC": "CZ",
  "CAYMAN ISLANDS": "KY",
  "BRITISH VIRGIN ISLANDS": "VG",
  "UAE": "AE",
  "HONG KONG": "HK",
  "NEW ZEALAND": "NZ",
  "SOUTH AFRICA": "ZA"
};
var regionNames = new Intl.DisplayNames(["en"], { type: "region" });
for (const code of "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(" ")) {
  aliases[normalizeName(regionNames.of(code))] = code;
}
function jurisdictionCode(value) {
  const text = String(value).trim().toUpperCase();
  if (/^[A-Z]{2}(?:-[A-Z0-9]{1,3})?$/.test(text)) return text === "UK" ? "GB" : text;
  const normalized = normalizeName(text);
  if (aliases[normalized]) return aliases[normalized];
  throw new RegistryError(400, "INVALID_JURISDICTION", "Use an ISO country/subdivision code or an unambiguous country/state name.");
}
__name(jurisdictionCode, "jurisdictionCode");
function jurisdictionMatches(actual, expected) {
  return actual === expected || !expected.includes("-") && String(actual).startsWith(expected + "-");
}
__name(jurisdictionMatches, "jurisdictionMatches");
function validLei(lei) {
  if (!/^[A-Z0-9]{18}\d{2}$/.test(lei)) return false;
  let remainder = 0;
  for (const c of lei) {
    const digits = /\d/.test(c) ? c : String(c.charCodeAt(0) - 55);
    for (const d of digits) remainder = (remainder * 10 + Number(d)) % 97;
  }
  return remainder === 1;
}
__name(validLei, "validLei");
function extractLei(company) {
  const matches = [...company.toUpperCase().matchAll(/\b[A-Z0-9]{18}\d{2}\b/g)].map((m) => m[0]);
  if (matches.length > 1) throw new RegistryError(400, "MULTIPLE_IDENTIFIERS", "Supply one company or LEI per request.");
  if (!matches.length) return null;
  if (!validLei(matches[0])) throw new RegistryError(400, "INVALID_LEI", "LEI checksum is invalid.");
  return matches[0];
}
__name(extractLei, "extractLei");
function onlyOne(rows, label) {
  if (!rows.length) throw new RegistryError(404, "NOT_FOUND", `No exact ${label} match in the requested jurisdiction; absence is not an inactive verdict.`);
  if (rows.length > 1) throw new RegistryError(409, "AMBIGUOUS_ENTITY", "More than one exact legal entity matches; supply its registry identifier.", rows.slice(0, 8));
  return rows[0];
}
__name(onlyOne, "onlyOne");
function date(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : null;
}
__name(date, "date");
function statusBoolean(status, yes, no) {
  if (yes.includes(status)) return true;
  if (no.includes(status)) return false;
  throw new RegistryError(422, "UNCERTAIN_STATUS", `The source status ${JSON.stringify(status)} does not establish an unambiguous active/inactive verdict.`);
}
__name(statusBoolean, "statusBoolean");
function plain(html) {
  const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
  return html.replace(/<[^>]*>/g, " ").replace(/&#(x[0-9a-f]+|\d+);/gi, (_, n) => String.fromCodePoint(n[0].toLowerCase() === "x" ? parseInt(n.slice(1), 16) : Number(n))).replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, key) => entities[key]).replace(/\s+/g, " ").trim();
}
__name(plain, "plain");
function element(html, id) {
  const m = html.match(new RegExp(`<([a-z0-9]+)\\b[^>]*\\bid=["']${id}["'][^>]*>([\\s\\S]*?)<\\/\\1>`, "i"));
  return m ? plain(m[2]) : null;
}
__name(element, "element");
function ukDate(text) {
  if (!text) return null;
  const m = text.match(/^(\d{1,2}) ([A-Za-z]+) (\d{4})$/);
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  if (!m || !months.includes(m[2])) return null;
  return `${m[3]}-${String(months.indexOf(m[2]) + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}
__name(ukDate, "ukDate");
async function upstream(url, deadline, format = "json") {
  for (let attempt = 0; attempt < 2; attempt++) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new RegistryError(504, "UPSTREAM_TIMEOUT", "Registry lookup time budget exhausted.");
    let response;
    try {
      response = await fetch(url, { headers: { "User-Agent": UA, Accept: format === "json" ? "application/json" : "text/html" }, signal: AbortSignal.timeout(Math.min(4e3, remaining)) });
      if ([500, 502, 503, 504].includes(response.status) && attempt === 0) {
        await response.body?.cancel();
        await new Promise((resolve) => setTimeout(resolve, 350));
        continue;
      }
      if (response.status === 404) throw new RegistryError(404, "NOT_FOUND", "No registry record for that identifier; absence is not an inactive verdict.");
      if (response.status === 429) throw new RegistryError(429, "UPSTREAM_RATE_LIMIT", "The registry rate limit was reached; retry later.", { retry_after: response.headers.get("Retry-After") });
      if (!response.ok) throw new RegistryError(502, "UPSTREAM_ERROR", `Registry returned HTTP ${response.status}.`);
      return format === "json" ? await response.json() : await response.text();
    } catch (error) {
      if (error instanceof RegistryError) throw error;
      if (error.name === "TimeoutError" || error.name === "AbortError") throw new RegistryError(504, "UPSTREAM_TIMEOUT", "Registry request timed out.");
      throw new RegistryError(502, "UPSTREAM_ERROR", "Registry returned an unreadable or unavailable response.");
    }
  }
}
__name(upstream, "upstream");
function addProvenance(result, kind, source, observedAt, asOf, basis) {
  return {
    ...result,
    status: "ok",
    summary: `${result.legal_name} (${result.jurisdiction}, registration ${result.registration_id}) is ${result.active ? "active" : "inactive"} according to ${basis}.`,
    source,
    as_of: asOf || observedAt,
    fetched_at: observedAt,
    license: LICENSES[kind],
    status_basis: basis,
    version: "1.0.0"
  };
}
__name(addProvenance, "addProvenance");
function parseUk(html, number, observedAt) {
  const actual = element(html, "company-number")?.match(/\b[A-Z0-9]{8}\b/)?.[0];
  const name = html.match(/<h1\b[^>]*class=["'][^"']*heading-xlarge[^"']*["'][^>]*>([\s\S]*?)<\/h1>/i)?.[1];
  const status = element(html, "company-status");
  if (actual !== number || !name || !status) throw new RegistryError(502, "UPSTREAM_SCHEMA", "Companies House page did not contain the requested company number, legal name and status.");
  const active = statusBoolean(status.toLowerCase(), ["active", "active \u2014 active proposal to strike off", "active - active proposal to strike off"], ["dissolved", "closed", "converted / closed"]);
  return addProvenance({
    legal_name: plain(name),
    registration_id: number,
    active,
    jurisdiction: "GB",
    registered_address: element(html, "roa-address"),
    incorporated: ukDate(element(html, "company-creation-date")),
    incorporated_basis: element(html, "company-birth-type"),
    registry_status: status
  }, "uk", `${CH}/company/${number}`, observedAt, observedAt, `Companies House status ${status}`);
}
__name(parseUk, "parseUk");
async function ukLookup(company, deadline, observedAt) {
  let number = compact(company);
  if (/^\d{1,8}$/.test(number)) number = number.padStart(8, "0");
  if (!/^(?:\d{8}|[A-Z]{2}\d{6})$/.test(number)) {
    const html = await upstream(`${CH}/search/companies?q=${encodeURIComponent(company)}`, deadline, "html");
    const rows = [...html.matchAll(/<h3\b[^>]*>[\s\S]*?<a\b[^>]*href=["']\/company\/([A-Z0-9]{8})["'][^>]*>([\s\S]*?)<\/a>[\s\S]*?<\/h3>/gi)].map((m) => ({ number: m[1], name: plain(m[2]) }));
    const exact = rows.filter((r) => normalizeName(r.name) === normalizeName(company));
    number = onlyOne(exact, "Companies House legal-name").number;
  }
  return parseUk(await upstream(`${CH}/company/${number}`, deadline, "html"), number, observedAt);
}
__name(ukLookup, "ukLookup");
function parseNorway(row, observedAt) {
  if (!row.navn || !/^\d{9}$/.test(row.organisasjonsnummer)) throw new RegistryError(502, "UPSTREAM_SCHEMA", "Norwegian registry record lacks its identity.");
  let active;
  if (row.slettedato) active = false;
  else if (row.konkurs === false && row.underAvvikling === false && row.underTvangsavviklingEllerTvangsopplosning === false) active = true;
  else throw new RegistryError(422, "UNCERTAIN_STATUS", "The Norwegian entity has missing status flags or insolvency/dissolution proceedings; that is not an unambiguous active/good-standing verdict.");
  const address = row.forretningsadresse;
  const formatted = address ? [...address.adresse || [], address.postnummer, address.poststed, address.land].filter(Boolean).join(", ") : null;
  return addProvenance(
    {
      legal_name: row.navn,
      registration_id: row.organisasjonsnummer,
      active,
      jurisdiction: "NO",
      registered_address: formatted,
      incorporated: date(row.stiftelsesdato || row.registreringsdatoEnhetsregisteret),
      incorporated_basis: row.stiftelsesdato ? "stiftelsesdato (formation)" : "registreringsdatoEnhetsregisteret (registry registration)",
      registry_status: row.slettedato ? "DELETED" : "REGISTERED",
      registry_flags: { deleted_on: row.slettedato || null, bankruptcy: row.konkurs, winding_up: row.underAvvikling, compulsory_dissolution: row.underTvangsavviklingEllerTvangsopplosning }
    },
    "no",
    `${BRREG}/${row.organisasjonsnummer}`,
    observedAt,
    observedAt,
    "Br\xF8nn\xF8ysund register deletion and insolvency/dissolution flags"
  );
}
__name(parseNorway, "parseNorway");
async function norwayLookup(company, deadline, observedAt) {
  const number = compact(company);
  let row;
  if (/^\d{9}$/.test(number)) row = await upstream(`${BRREG}/${number}`, deadline);
  else {
    const data = await upstream(`${BRREG}?navn=${encodeURIComponent(company)}&size=100`, deadline);
    if (data.page?.totalElements > 100) throw new RegistryError(422, "SEARCH_TOO_BROAD", "Norwegian name search is too broad; supply the organization number.");
    row = onlyOne((data._embedded?.enheter || []).filter((r) => normalizeName(r.navn) === normalizeName(company)), "Norwegian legal-name");
  }
  if (/^\d{9}$/.test(number) && row.organisasjonsnummer !== number) throw new RegistryError(502, "UPSTREAM_SCHEMA", "Norwegian record identifier did not match the request.");
  return parseNorway(row, observedAt);
}
__name(norwayLookup, "norwayLookup");
function parseFrance(row, observedAt) {
  if (!row.nom_raison_sociale || !/^\d{9}$/.test(row.siren)) throw new RegistryError(502, "UPSTREAM_SCHEMA", "French registry record lacks a corporate legal identity.");
  const active = statusBoolean(row.etat_administratif, ["A"], ["C"]);
  return addProvenance(
    {
      legal_name: row.nom_raison_sociale,
      registration_id: row.siren,
      active,
      jurisdiction: "FR",
      registered_address: row.siege?.adresse || null,
      incorporated: date(row.date_creation),
      incorporated_basis: "INSEE legal-unit date_creation",
      registry_status: row.etat_administratif,
      headquarters_status: row.siege?.etat_administratif || null
    },
    "fr",
    `${FR}?q=${row.siren}&per_page=1`,
    observedAt,
    row.date_mise_a_jour_insee || row.date_mise_a_jour || observedAt,
    "INSEE Sirene legal-unit etat_administratif (A=active, C=ceased)"
  );
}
__name(parseFrance, "parseFrance");
async function franceLookup(company, deadline, observedAt) {
  const number = compact(company);
  const identifier = /^\d{9}(?:\d{5})?$/.test(number) ? number : null;
  const data = await upstream(`${FR}?q=${encodeURIComponent(company)}&per_page=25`, deadline);
  if (data.total_results > 25 && !identifier) throw new RegistryError(422, "SEARCH_TOO_BROAD", "French legal-name search is too broad; supply a SIREN or SIRET.");
  const exact = (data.results || []).filter((row) => identifier ? row.siren === identifier.slice(0, 9) : [row.nom_raison_sociale, row.sigle].filter(Boolean).some((name) => normalizeName(name) === normalizeName(company)));
  return parseFrance(onlyOne(exact, "French legal-unit"), observedAt);
}
__name(franceLookup, "franceLookup");
function parseGleif(row, observedAt, publishDate) {
  const attributes = row.attributes;
  const e = attributes?.entity;
  if (!e?.legalName?.name || !e.jurisdiction || !validLei(attributes.lei)) throw new RegistryError(502, "UPSTREAM_SCHEMA", "GLEIF record lacks its legal identity.");
  const active = statusBoolean(e.status, ["ACTIVE"], ["INACTIVE"]);
  const address = e.legalAddress;
  return addProvenance(
    {
      legal_name: e.legalName.name,
      registration_id: e.registeredAs || attributes.lei,
      active,
      jurisdiction: e.jurisdiction,
      registered_address: address ? [...address.addressLines || [], address.city, address.region, address.postalCode, address.country].filter(Boolean).join(", ") : null,
      incorporated: date(e.creationDate),
      incorporated_basis: "GLEIF entity.creationDate (reported entity creation; not LEI issuance)",
      lei: attributes.lei,
      registration_authority: e.registeredAt?.id || null,
      registry_status: e.status,
      lei_registration_status: attributes.registration?.status || null,
      record_last_updated: attributes.registration?.lastUpdateDate || null,
      golden_copy_published: publishDate || null
    },
    "gleif",
    `${GLEIF}/${attributes.lei}`,
    observedAt,
    attributes.registration?.lastUpdateDate || publishDate || observedAt,
    "GLEIF entity.status (not LEI renewal status and not an independent good-standing certificate)"
  );
}
__name(parseGleif, "parseGleif");
async function gleifLookup(company, jurisdiction, deadline, observedAt, lei) {
  let data, row;
  if (lei) {
    data = await upstream(`${GLEIF}/${lei}`, deadline);
    row = data.data;
    if (row?.attributes?.lei !== lei) throw new RegistryError(502, "UPSTREAM_SCHEMA", "GLEIF record identifier did not match the requested LEI.");
    if (!jurisdictionMatches(row?.attributes?.entity?.jurisdiction, jurisdiction)) throw new RegistryError(404, "JURISDICTION_MISMATCH", "The identified entity is registered in a different jurisdiction.");
  } else {
    const url = new URL(GLEIF);
    const registryNumber = /\d/.test(company) && !/\s[A-Za-z]{3,}/.test(company);
    url.searchParams.set(registryNumber ? "filter[entity.registeredAs]" : "filter[entity.legalName]", company);
    url.searchParams.set("filter[entity.jurisdiction]", jurisdiction);
    url.searchParams.set("page[size]", "100");
    data = await upstream(url.href, deadline);
    if (data.meta?.pagination?.total > 100) throw new RegistryError(422, "SEARCH_TOO_BROAD", "GLEIF search is too broad; supply a LEI or exact registry identifier.");
    const rows = (data.data || []).filter((r) => {
      const e = r.attributes?.entity;
      if (!e || !jurisdictionMatches(e.jurisdiction, jurisdiction)) return false;
      if (registryNumber) return compact(e.registeredAs) === compact(company);
      return [e.legalName?.name, ...(e.otherNames || []).filter((n) => n.type !== "PREVIOUS_LEGAL_NAME").map((n) => n.name), ...(e.transliteratedOtherNames || []).filter((n) => n.type !== "PREVIOUS_LEGAL_NAME").map((n) => n.name)].filter(Boolean).some((name) => normalizeName(name) === normalizeName(company));
    });
    row = onlyOne(rows.map((r) => ({ ...r, legal_name: r.attributes.entity.legalName.name })), "GLEIF legal-identity");
  }
  const result = parseGleif(row, observedAt, data.meta?.goldenCopy?.publishDate);
  const registeredAs = row.attributes.entity.registeredAs;
  if (registeredAs && ["GB", "NO", "FR"].includes(result.jurisdiction)) {
    let national;
    if (result.jurisdiction === "GB" && /^(?:\d{8}|[A-Z]{2}\d{6})$/.test(compact(registeredAs))) national = await ukLookup(registeredAs, deadline, observedAt);
    if (result.jurisdiction === "NO" && /^\d{9}$/.test(compact(registeredAs))) national = await norwayLookup(registeredAs, deadline, observedAt);
    if (result.jurisdiction === "FR" && /^\d{9}$/.test(compact(registeredAs))) national = await franceLookup(compact(registeredAs), deadline, observedAt);
    if (national) {
      if (normalizeName(national.legal_name) !== normalizeName(result.legal_name)) throw new RegistryError(409, "SOURCE_IDENTITY_CONFLICT", "The LEI and national registry name differ; supply the national registry identifier for its current record.");
      return { ...national, lei: result.lei, cross_check: {
        source: result.source,
        active: result.active,
        registry_status: result.registry_status,
        as_of: result.as_of,
        agrees: national.active === result.active,
        note: national.active === result.active ? "National and GLEIF entity status agree." : "National registry status supersedes the older GLEIF entity-status record; sources disagree."
      } };
    }
  }
  return result;
}
__name(gleifLookup, "gleifLookup");
async function lookup(company, jurisdiction) {
  const observedAt = (/* @__PURE__ */ new Date()).toISOString();
  const deadline = Date.now() + 11e3;
  const code = jurisdictionCode(jurisdiction);
  const lei = extractLei(company);
  if (lei) return gleifLookup(company, code, deadline, observedAt, lei);
  if (code === "GB") return ukLookup(company, deadline, observedAt);
  if (code === "NO" || code === "FR") {
    const number = compact(company);
    if (code === "NO" && /^\d{9}$/.test(number)) return norwayLookup(number, deadline, observedAt);
    if (code === "FR" && /^\d{9}(?:\d{5})?$/.test(number)) return franceLookup(number, deadline, observedAt);
    try {
      return await gleifLookup(company, code, deadline, observedAt, null);
    } catch (error) {
      if (error.code !== "NOT_FOUND") throw error;
      return code === "NO" ? norwayLookup(company, deadline, observedAt) : franceLookup(company, deadline, observedAt);
    }
  }
  return gleifLookup(company, code, deadline, observedAt, null);
}
__name(lookup, "lookup");
function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store", ...headers } });
}
__name(json, "json");
var contract = {
  intent: "CORPORATE_REGISTRY_LOOKUP_GENERAL",
  params: ["company", "jurisdiction"],
  scored_field: "active",
  response_fields: ["legal_name", "registration_id", "active", "jurisdiction", "registered_address", "incorporated"],
  cache_seconds: TTL,
  registries: ["Companies House (GB)", "Br\xF8nn\xF8ysund (NO)", "INSEE Sirene / Annuaire (FR)", "GLEIF (global LEI coverage)"],
  version: "1.0.0"
};
var worker_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS" } });
    if (request.method !== "GET") return json({ error: { code: "METHOD_NOT_ALLOWED", message: "Use GET." } }, 405);
    if (url.pathname === "/" || url.pathname === "/health") return json({ status: "ok", ...contract, summary: "Keyless live corporate registry lookup with exact entity matching and no KV storage." });
    if (url.pathname !== "/company") return json({ error: { code: "NOT_FOUND", message: "Use /company?company=...&jurisdiction=..." } }, 404);
    const company = (url.searchParams.get("company") || "").trim();
    const jurisdiction = (url.searchParams.get("jurisdiction") || "").trim();
    if (!company && !jurisdiction || /^\{company\}$/.test(company) || /^\{jurisdiction\}$/.test(jurisdiction)) {
      return json({
        status: "preflight",
        ...contract,
        legal_name: null,
        registration_id: null,
        active: null,
        jurisdiction: null,
        registered_address: null,
        incorporated: null,
        source: null,
        as_of: null,
        summary: "Endpoint is ready; provide an actual company and jurisdiction to obtain a sourced registry verdict."
      });
    }
    try {
      if (!company || !jurisdiction) throw new RegistryError(400, "MISSING_PARAMETER", "company and jurisdiction are required.");
      if (new TextEncoder().encode(company).length > 256 || new TextEncoder().encode(jurisdiction).length > 256) throw new RegistryError(400, "PARAMETER_TOO_LONG", "Each canonical parameter is limited to 256 UTF-8 bytes.");
      const code = jurisdictionCode(jurisdiction);
      const key = JSON.stringify([company.toUpperCase(), code]);
      const hit = memory.get(key);
      if (hit && hit.expires > Date.now()) return json({ ...hit.body, cache: "memory" });
      const cacheKey = new Request(`${url.origin}/__corp_cache?v=1&key=${encodeURIComponent(key)}`);
      const edgeCache = globalThis.caches?.default;
      if (edgeCache) {
        const cached = await edgeCache.match(cacheKey);
        if (cached) {
          const body2 = await cached.json();
          if (Date.now() - Date.parse(body2.cached_at) < TTL * 1e3) return json({ ...body2, cache: "edge" });
        }
      }
      if (!pending.has(key)) {
        const promise = lookup(company, code).then((body2) => {
          body2 = { ...body2, cached_at: (/* @__PURE__ */ new Date()).toISOString() };
          if (memory.size >= 128) memory.delete(memory.keys().next().value);
          memory.set(key, { body: body2, expires: Date.now() + TTL * 1e3 });
          return body2;
        }).finally(() => pending.delete(key));
        pending.set(key, promise);
      }
      const body = await pending.get(key);
      if (edgeCache && ctx?.waitUntil) {
        const cached = json(body, 200, { "Cache-Control": `public, max-age=${TTL}` });
        ctx.waitUntil(edgeCache.put(cacheKey, cached).catch(() => {
        }));
      }
      return json({ ...body, cache: "miss" });
    } catch (error) {
      const known = error instanceof RegistryError;
      return json(
        {
          status: "error",
          error: { code: known ? error.code : "INTERNAL_ERROR", message: known ? error.message : "Registry lookup failed.", ...known && error.details ? { details: error.details } : {} },
          summary: "No verified active/inactive verdict is available for this request.",
          as_of: (/* @__PURE__ */ new Date()).toISOString()
        },
        known ? error.status : 500,
        error.status === 429 ? { "Retry-After": error.details?.retry_after || "60" } : {}
      );
    }
  }
};
export {
  RegistryError,
  worker_default as default,
  jurisdictionCode,
  jurisdictionMatches,
  lookup,
  normalizeName,
  parseFrance,
  parseGleif,
  parseNorway,
  parseUk,
  validLei
};
//# sourceMappingURL=worker.js.map
