// Public registry reads and deterministic normalization; no generated entity facts.
const GLEIF = "https://api.gleif.org/api/v1/lei-records";
const UA = "zkasuran-TelegraphS2-registry/2.0 (public registry lookup; zkasuran@gmail.com)";
const CREDITS = "GLEIF Global LEI Index: CC0 1.0. Companies House: Crown copyright, Open Government Licence v3.0. Contains data under the Norwegian Licence for Open Government Data (NLOD 2.0) distributed by Brønnøysundregistrene; fields selected and reformatted. French Annuaire des Entreprises: Licence Ouverte 2.0, INSEE/RNE data. SEC EDGAR: US Government public records.";
const ALIASES = {
  "united states": "US", "united states of america": "US", usa: "US", us: "US",
  "united kingdom": "GB", uk: "GB", "great britain": "GB", britain: "GB",
  norway: "NO", france: "FR", germany: "DE", canada: "CA", japan: "JP",
  switzerland: "CH", netherlands: "NL", ireland: "IE", australia: "AU",
  california: "US-CA", washington: "US-WA", texas: "US-TX", delaware: "US-DE",
  "new york": "US-NY", florida: "US-FL", "new jersey": "US-NJ",
};
const now = () => new Date().toISOString();
export const nameKey = value => String(value || "").normalize("NFKC").toLocaleUpperCase("en-US").replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/\s+/g, " ");
const compact = value => String(value || "").replace(/\s+/g, "").toUpperCase();
export function jurisdictionCode(value) {
  const text = String(value || "").trim();
  if (!text) return null;
  if (ALIASES[text.toLowerCase()]) return ALIASES[text.toLowerCase()];
  if (/^[a-z]{2}(?:-[a-z0-9]{1,3})?$/i.test(text)) return text.toUpperCase();
  throw new Error("Unsupported jurisdiction text; supply an ISO country or subdivision code.");
}
const sameJurisdiction = (actual, requested) => !requested || actual === requested || (requested.length === 2 && String(actual || "").startsWith(requested + "-"));
export const gleifActive = status => status === "ACTIVE" ? true : status === "INACTIVE" ? false : null;
const fullAddress = a => [a?.mailRouting, ...(a?.addressLines || []), a?.addressNumber, a?.addressNumberWithinBuilding, a?.city, a?.region, a?.postalCode, a?.country].filter(Boolean).join(", ") || null;
const dateOnly = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}(?:$|T)/.test(value) ? value.slice(0, 10) : null;

export function normalizeGleif(rec, query, searchMeta = {}) {
  const a = rec.attributes || {}, e = a.entity || {}, r = a.registration || {};
  const lei = a.lei || rec.id;
  const active = gleifActive(e.status);
  const observed = now();
  return {
    intent: "CORPORATE_REGISTRY_LOOKUP_GENERAL", query, found: true,
    legal_name: e.legalName?.name || null, registration_id: e.registeredAs || lei,
    registration_id_type: e.registeredAs ? "registration_authority_entity_id" : "LEI",
    lei, company_number: e.registeredAs || null, registration_authority: e.registeredAt?.id || null,
    jurisdiction: e.jurisdiction || null, active, status_active: active === null ? null : Number(active),
    entity_status: e.status || null, registration_status: r.status || null,
    registered_address: fullAddress(e.legalAddress), legal_address: e.legalAddress || null,
    headquarters_address: fullAddress(e.headquartersAddress),
    incorporated: dateOnly(e.creationDate), entity_creation_date: e.creationDate || null,
    initial_registration: r.initialRegistrationDate || null,
    last_update: r.lastUpdateDate || null, record_last_updated: r.lastUpdateDate || null,
    record_last_updated_source: "GLEIF registration.lastUpdateDate",
    source_published_at: searchMeta?.goldenCopy?.publishDate || null,
    legal_form: e.legalForm?.id || e.legalForm?.other || null,
    status_basis: "GLEIF entity.status as of registration.lastUpdateDate; not LEI renewal status or a certificate of good standing",
    field_sources: { active: "entity.status", registered_address: "entity.legalAddress", incorporated: "entity.creationDate", registration_id: e.registeredAs ? "entity.registeredAs" : "attributes.lei", record_last_updated: "registration.lastUpdateDate" },
    source: "Global LEI Index (GLEIF, CC0)", source_url: `${GLEIF}/${lei}`,
    attribution: CREDITS, observed_at: observed, as_of: observed,
    confidence: 0.95,
  };
}

const plain = s => String(s || "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#(?:39|x27);/g, "'").replace(/&nbsp;/g, " ").replace(/&#(\d+);/g, (_, x) => String.fromCodePoint(Number(x))).trim().replace(/\s+/g, " ");
const htmlField = (html, id) => plain(html.match(new RegExp(`<([a-z]+)[^>]*\\bid=["']${id}["'][^>]*>([\\s\\S]*?)<\\/\\1>`, "i"))?.[2]);
const MONTHS = { January: 1, February: 2, March: 3, April: 4, May: 5, June: 6, July: 7, August: 8, September: 9, October: 10, November: 11, December: 12 };
function ukDate(s) {
  const m = s.match(/^(\d{1,2}) ([A-Za-z]+) (\d{4})$/);
  return m && MONTHS[m[2]] ? `${m[3]}-${String(MONTHS[m[2]]).padStart(2, "0")}-${m[1].padStart(2, "0")}` : null;
}
export function parseUK(html, number, url) {
  const actualNumber = htmlField(html, "company-number").replace(/^Company number\s*/i, "");
  const legalName = plain(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
  const status = htmlField(html, "company-status");
  if (compact(actualNumber) !== number || !legalName || !status) throw new Error("Companies House profile could not be verified");
  const active = /^active$/i.test(status) ? true : /^(dissolved|converted\s*\/\s*closed|closed|removed)$/i.test(status) ? false : null;
  return { available: true, source: "Companies House", source_url: url, legal_name: legalName, registration_id: number, jurisdiction: "GB", active, raw_status: status,
    incorporated: ukDate(htmlField(html, "company-creation-date")), registered_address: htmlField(html, "roa-address") || null,
    record_last_updated: null, record_last_updated_source: null, observed_at: now(), licence_url: "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" };
}
export function parseNO(d, number, url) {
  if (compact(d.organisasjonsnummer) !== number || !d.navn) throw new Error("Norwegian organization number mismatch");
  const flags = [d.konkurs, d.underAvvikling, d.underTvangsavviklingEllerTvangsopplosning];
  const active = d.slettedato ? false : flags.every(x => x === false) ? true : null;
  const a = d.forretningsadresse || {};
  return { available: true, source: "Brønnøysundregistrene Enhetsregisteret", source_url: url, legal_name: d.navn, registration_id: number, jurisdiction: "NO", active,
    raw_status: { slettedato: d.slettedato || null, konkurs: d.konkurs ?? null, underAvvikling: d.underAvvikling ?? null, underTvangsavviklingEllerTvangsopplosning: d.underTvangsavviklingEllerTvangsopplosning ?? null },
    status_basis: "Deletion is inactive; existing entity with all bankruptcy/liquidation flags explicitly false is active; otherwise undetermined",
    incorporated: dateOnly(d.stiftelsesdato), register_entry_date: dateOnly(d.registreringsdatoEnhetsregisteret),
    registered_address: [...(a.adresse || []), a.postnummer, a.poststed, a.landkode].filter(Boolean).join(", ") || null,
    record_last_updated: null, record_last_updated_source: null, observed_at: now(), licence_url: "https://data.norge.no/nlod/en/2.0/" };
}
export function parseFR(data, number, url) {
  const d = (data.results || []).find(x => x.siren === number);
  if (!d || !d.nom_raison_sociale) throw new Error("French SIREN not found exactly");
  return { available: true, source: "Annuaire des Entreprises (INSEE/RNE)", source_url: url, legal_name: d.nom_raison_sociale, registration_id: number, jurisdiction: "FR",
    active: d.etat_administratif === "A" ? true : d.etat_administratif === "C" ? false : null, raw_status: d.etat_administratif || null,
    incorporated: dateOnly(d.date_creation), registered_address: d.siege?.adresse || null,
    record_last_updated: d.date_mise_a_jour || null, record_last_updated_source: "date_mise_a_jour (API index, timezone not specified)",
    insee_last_updated: d.date_mise_a_jour_insee || null, rne_last_updated: d.date_mise_a_jour_rne || null,
    observed_at: now(), licence_url: "https://www.etalab.gouv.fr/licence-ouverte-open-licence/" };
}

function summary(body) {
  const status = body.active === true ? "ACTIVE" : body.active === false ? "INACTIVE" : "UNDETERMINED";
  const updated = body.record_last_updated ? ` Record last updated ${body.record_last_updated}.` : " The source does not provide a record-last-updated timestamp.";
  body.summary = `${body.legal_name}: ${status} in ${body.jurisdiction}, ${body.company_number ? `registration identifier ${body.company_number}${body.registration_authority ? ` at ${body.registration_authority}` : ""}, ` : ""}${body.lei ? `LEI ${body.lei}.` : `registration identifier ${body.registration_id}.`} Registered address: ${body.registered_address || "not reported"}. Entity creation date: ${body.incorporated || "not reported"}.${updated}${body.cross_check?.available ? ` Independent ${body.cross_check.source} identity/status check: ${body.cross_check.agreement === true ? "agrees" : body.cross_check.agreement === false ? "conflicts; no active verdict asserted" : "undetermined"}.` : ""}`;
  // Put the canonical answer and its concise explanation before detailed provenance.
  return { intent: body.intent, query: body.query, found: body.found, legal_name: body.legal_name, registration_id: body.registration_id, active: body.active,
    jurisdiction: body.jurisdiction, registered_address: body.registered_address, incorporated: body.incorporated, summary: body.summary, ...body };
}

export function selectExact(data, query, jur, isNumber = false) {
  const rows = (data.data || []).filter(r => sameJurisdiction(r.attributes?.entity?.jurisdiction, jur));
  const exact = rows.filter(r => isNumber ? compact(r.attributes?.entity?.registeredAs) === compact(query) : nameKey(r.attributes?.entity?.legalName?.name) === nameKey(query));
  const total = data.meta?.pagination?.total ?? rows.length;
  // Never assume the first page contains every exact-name match.
  return { selected: total <= (data.data || []).length && exact.length === 1 ? exact[0] : null, exact_count: exact.length, total, complete: total <= (data.data || []).length,
    candidates: rows.slice(0, 8).map(r => ({ legal_name: r.attributes?.entity?.legalName?.name, lei: r.id, jurisdiction: r.attributes?.entity?.jurisdiction, registration_id: r.attributes?.entity?.registeredAs || null })) };
}

function extractName(raw) {
  const s = String(raw || "").trim();
  const quoted = s.match(/["“]([^"”]{2,256})["”]/);
  if (quoted) return quoted[1];
  const patterns = [
    /^(?:where is|is|what is|what are)\s+(.+?)\s+(?:registered|incorporated|active|still active|an active company)\b/i,
    /^(?:look up|lookup|check|find|pull)\s+(?:the (?:registry )?record for\s+)?(.+?)(?:\s+(?:in|registered in|incorporated in)\s+.+)?[?.]*$/i,
  ];
  for (const re of patterns) { const m = s.match(re); if (m) return m[1].trim(); }
  return s;
}

export async function lookupCompany(raw, params, options = {}) {
  const fetcher = options.fetch || fetch;
  const seen = [];
  async function get(url, text = false, sec = false) {
    const read = async () => {
      for (let attempt = 0; attempt < 2; attempt++) {
        const response = await fetcher(url, { headers: { "User-Agent": sec ? "zkasuran Telegraph DataWire miner zkasuran@gmail.com" : UA, Accept: text ? "text/html" : "application/json" }, signal: AbortSignal.timeout(8000), redirect: "follow" });
        if (!response.ok) {
          if (attempt === 0 && [429, 500, 502, 503, 504].includes(response.status)) {
            await new Promise(resolve => setTimeout(resolve, 1000)); continue;
          }
          const error = new Error(`HTTP ${response.status}`); error.status = response.status; throw error;
        }
        return { data: text ? await response.text() : await response.json(), observed_at: now() };
      }
    };
    const result = options.cachedFeed ? await options.cachedFeed(`corporate-v2:${url}`, 60000, read) : await read();
    if (!result) throw new Error("Registry unavailable");
    seen.push({ url, observed_at: result.observed_at });
    return result;
  }
  async function national(jur, number) {
    const id = compact(number);
    let url;
    if (jur === "GB" && /^(?:[A-Z]{2}[0-9]{6}|[0-9]{8})$/.test(id)) {
      url = `https://find-and-update.company-information.service.gov.uk/company/${id}`;
      const result = await get(url, true); return { ...parseUK(result.data, id, url), observed_at: result.observed_at };
    }
    if (jur === "NO" && /^[0-9]{9}$/.test(id)) {
      url = `https://data.brreg.no/enhetsregisteret/api/enheter/${id}`;
      const result = await get(url); return { ...parseNO(result.data, id, url), observed_at: result.observed_at };
    }
    if (jur === "FR" && /^[0-9]{9}$/.test(id)) {
      url = `https://recherche-entreprises.api.gouv.fr/search?q=${id}&page=1&per_page=1`;
      const result = await get(url); return { ...parseFR(result.data, id, url), observed_at: result.observed_at };
    }
    return { available: false, reason: "No supported keyless national profile for this jurisdiction and identifier" };
  }
  const value = k => params.get(k)?.trim();
  const query = value("company") || value("name") || value("lei") || value("ticker") || raw || "";
  const unknown = (reason, message, extra = {}) => ({ intent: "CORPORATE_REGISTRY_LOOKUP_GENERAL", query: query || null, found: reason === "registry_unavailable" ? null : false, active: null, status_active: null, reason,
    summary: message, confidence: 0, sources: seen, attribution: CREDITS, observed_at: now(), as_of: now(), ...extra });
  let jur;
  try { jur = jurisdictionCode(value("jurisdiction")); }
  catch (e) { return unknown("invalid_jurisdiction", e.message); }
  if (!query || query.length > 512 || /^\{.*\}$/.test(query)) return unknown("invalid_params", "Supply a legal company name, registry identifier, or LEI.");
  try {
    const all = [query, value("lei"), raw].filter(Boolean).join(" ");
    const leis = [...new Set((all.toUpperCase().match(/\b[0-9A-Z]{18}[0-9]{2}\b/g) || []))];
    if (leis.length > 1) return unknown("ambiguous_identifier", "More than one LEI was supplied; specify one entity.");
    let record, meta = {}, matched;
    if (leis.length === 1) {
      const result = await get(`${GLEIF}/${leis[0]}`);
      if (result.data.data?.id !== leis[0]) throw new Error("GLEIF returned a different LEI");
      record = result.data.data;
      if (!sameJurisdiction(record.attributes?.entity?.jurisdiction, jur)) return unknown("jurisdiction_mismatch", "The supplied LEI belongs to a different jurisdiction; no verdict is asserted for the requested company/jurisdiction.", { resolved_lei: leis[0], resolved_jurisdiction: record.attributes?.entity?.jurisdiction || null });
    } else {
      let searchName = extractName(query);
      const isNumber = /^[A-Z]{0,2}[0-9\s]{6,12}$/i.test(searchName);
      const ticker = value("ticker") || (/^\$?[A-Z.\-]{1,6}$/.test(searchName) ? searchName.replace(/^\$/, "") : null);
      let secRecord = null;
      if (ticker && options.resolveFiler) {
        const filer = await options.resolveFiler(ticker);
        if (filer) {
          const result = await get(`https://data.sec.gov/submissions/CIK${filer.cik}.json`, false, true);
          secRecord = result.data;
          searchName = secRecord.name || searchName;
        }
      }
      const url = new URL(GLEIF);
      // Commas mean OR in GLEIF's public filter grammar. Send sanitized name text,
      // then verify full legal names in returned records; never pass user operators.
      url.searchParams.set(isNumber ? "filter[entity.registeredAs]" : "filter[entity.legalName]", isNumber ? compact(searchName) : nameKey(searchName));
      // US and Canadian country requests also cover their legal subdivisions.
      // Check jurisdiction locally instead of narrowing those requests to only US/CA.
      if (jur && !["US", "CA"].includes(jur)) url.searchParams.set("filter[entity.jurisdiction]", jur);
      url.searchParams.set("page[size]", "100");
      const result = await get(url.toString());
      meta = result.data.meta || {};
      matched = selectExact(result.data, searchName, jur, isNumber);
      record = matched.selected;
      if (!record && isNumber && jur) {
        const n = await national(jur, searchName);
        if (n.available) return summary({ intent: "CORPORATE_REGISTRY_LOOKUP_GENERAL", query, found: true, ...n, company_number: n.registration_id, status_active: n.active === null ? null : Number(n.active), entity_status: n.raw_status,
          source: n.source, as_of: n.observed_at, confidence: 0.95, sources: seen, attribution: CREDITS, status_basis: n.status_basis || "National registry status; unresolved intermediate statuses remain null" });
      }
      if (!record && secRecord && matched.total === 0 && sameJurisdiction(`US-${secRecord.stateOfIncorporation}`, jur)) {
        const a = secRecord.addresses?.business || {};
        return unknown("sec_identity_only", `${secRecord.name} is an SEC registrant (CIK ${secRecord.cik}), but EDGAR does not certify active status or its registered office. No legal-status verdict is asserted.`, {
          found: true, legal_name: secRecord.name, cik: secRecord.cik, registration_id: secRecord.cik, registration_id_type: "SEC_CIK", jurisdiction: `US-${secRecord.stateOfIncorporation}`,
          business_address: [a.street1, a.street2, a.city, a.stateOrCountry, a.zipCode].filter(Boolean).join(", "), registered_address: null, incorporated: null, record_last_updated: null,
          source: "SEC EDGAR submissions API", source_url: `https://data.sec.gov/submissions/CIK${secRecord.cik}.json` });
      }
      if (!record) return unknown(!matched.complete ? "incomplete_search" : matched.total ? "ambiguous_or_nonexact_name" : "no_exact_match",
        "No unique exact legal identity was verified in the requested jurisdiction. Supply the full registered legal name or a registry identifier/LEI; candidate names are not a status verdict.", { match_count: matched.total, search_complete: matched.complete, candidates: matched.candidates });
    }
    const body = normalizeGleif(record, query, meta);
    body.observed_at = seen.find(x => x.url.startsWith(GLEIF))?.observed_at || body.observed_at;
    body.as_of = body.observed_at;
    body.match_count = matched?.total || 1;
    body.match_method = leis.length ? "direct_lei" : "unique_exact_name_or_number_and_jurisdiction";
    const ent = record.attributes?.entity || {};
    let check;
    try { check = await national(ent.jurisdiction, ent.registeredAs); }
    catch (e) { check = { available: false, reason: "National registry could not be read", error: String(e.message) }; }
    if (check.available) {
      check.identity_agrees = nameKey(check.legal_name) === nameKey(body.legal_name) && compact(check.registration_id) === compact(body.company_number);
      check.status_agrees = check.active === null || body.active === null ? null : check.active === body.active;
      check.agreement = !check.identity_agrees || check.status_agrees === false ? false : check.status_agrees === true ? true : null;
      if (check.agreement === false) {
        body.active = null; body.status_active = null; body.source_conflict = true; body.confidence = 0;
      }
      check.entity_creation_date_agrees = body.incorporated && check.incorporated ? body.incorporated === check.incorporated : null;
    }
    body.cross_check = check;
    body.sources = seen;
    return summary(body);
  } catch (e) {
    if (e.status === 404) return unknown("identifier_not_found", "The supplied registry identifier was not found by the public source. This does not establish that the company is inactive.");
    return unknown("registry_unavailable", "The public registry could not be read. No absence or legal-status verdict is asserted.", { error: String(e.message).slice(0, 160) });
  }
}
