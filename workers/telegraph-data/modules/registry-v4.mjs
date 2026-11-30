// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// Identity safeguards and bounded national-register fallback around the deployed
// registry implementation. All entity fields come from actual public responses.
import { lookupCompany as deployedLookup, jurisdictionCode, nameKey, parseUK, parseNO } from "./corporate.mjs";

const UA = "zkasuran-TelegraphS2-registry/4.0 (public registry lookup; zkasuran@gmail.com)";
const UK = "https://find-and-update.company-information.service.gov.uk";
const NO = "https://data.brreg.no/enhetsregisteret/api/enheter";
const compact = value => String(value || "").replace(/\s+/g, "").toUpperCase();
const LEI = /\b[0-9A-Z]{18}[0-9]{2}\b/gi;
const compatible = (a, b) => !a || !b || a === b || a.startsWith(b + "-") || b.startsWith(a + "-");

function repeatedConstraint(params, key, normalize) {
  const values = params.getAll(key);
  if (values.length < 2) return false;
  try { return new Set(values.map(normalize)).size !== 1; }
  catch { return true; }
}

export function parseIdentity(raw, params) {
  const query = params.get("company") || params.get("name") || params.get("lei") || params.get("ticker") || raw || "";
  // URLSearchParams.get takes the first value. Do not silently select one of
  // several identities or codes. Only the same canonical jurisdiction may repeat.
  if (repeatedConstraint(params, "jurisdiction", jurisdictionCode)) return { query, reason: "conflicting_jurisdictions" };
  for (const key of ["company", "name", "lei", "ticker", "question", "query", "q"]) {
    if (repeatedConstraint(params, key, value => value.trim())) return { query, reason: "conflicting_identifiers" };
  }
  let text = query.trim();
  let jur = jurisdictionCode(params.get("jurisdiction"));
  // Only a terminal jurisdiction clause in a documented question form is read.
  // A country mentioned inside a legal name or address never becomes formation jurisdiction.
  const questionForm = /^(?:look up|lookup|check|find|pull|is\b|where is\b|what (?:is|are)\b)/i.test(text);
  const tail = questionForm && text.match(/\s+(?:registered in|incorporated in|in)\s+(?:the\s+)?([^?]+?)[?.]*$/i);
  if (tail) {
    let embedded;
    try { embedded = jurisdictionCode(tail[1].trim().replace(/[?.]+$/, "")); } catch {}
    if (embedded) {
      if (!compatible(jur, embedded)) return { query, reason: "conflicting_jurisdictions" };
      if (!jur || embedded.length > jur.length) jur = embedded;
      text = text.slice(0, tail.index).trim();
    }
  }
  text = text.replace(/^(?:look up|lookup|check|find|pull)\s+(?:the (?:registry )?record for\s+)?/i, "")
    .replace(/^(?:is|where is|what is|what are)\s+(?:the legal entity\s+)?/i, "")
    .replace(/\s+(?:still active|active|registered|incorporated|an active company)\b.*[?]?$/i, "")
    .trim();
  const quoted = text.match(/^["“]([^"”]+)["”]/);
  if (quoted) text = quoted[1];
  const leis = [...new Set(([query, params.get("lei"), raw].filter(Boolean).join(" ").match(LEI) || []).map(x => x.toUpperCase()))];
  // Strip only an explicitly labelled LEI suffix. Parentheses that form part of
  // a legal name, e.g. APL (UK) LIMITED, are retained.
  text = text.replace(/\s*\(\s*LEI\s+[0-9A-Z]{20}\s*\)\s*$/i, "")
    .replace(/\s+LEI\s+[0-9A-Z]{20}\s*$/i, "").trim();
  const bareIdentifier = /^[0-9A-Z]{18}[0-9]{2}$/i.test(text) || /^[A-Z]{0,2}[0-9\s]{6,12}$/i.test(text);
  const ticker = params.has("ticker") || /^\$?[A-Z.\-]{1,6}$/.test(text);
  const requestedName = text && !bareIdentifier && !ticker ? text : null;
  const named = params.get("name");
  const company = params.get("company");
  if (named && company && !/^[0-9A-Z]{18}[0-9]{2}$/i.test(company) && nameKey(named) !== nameKey(company)) {
    return { query, reason: "conflicting_names" };
  }
  return { query, search: text || query, requestedName, jur, leis };
}

const plain = value => String(value || "").replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"')
  .replace(/&#(?:39|x27);/g, "'").replace(/&nbsp;/g, " ").trim().replace(/\s+/g, " ");
export function ukExactCandidate(html, name) {
  const section = html.match(/<table\b[^>]*>([\s\S]*?)<\/table>/i)?.[1];
  const total = html.match(/<p\b[^>]*class="govuk-heading-m"[^>]*>\s*([0-9,]+) results?\s*<\/p>/i)?.[1];
  if (!section || !total) return null;
  const all = [...section.matchAll(/<a\b[^>]*href=["']?\/company\/([0-9A-Z]{8})["']?[^>]*>([\s\S]*?)<\/a>/gi)];
  if (Number(total.replace(/,/g, "")) !== all.length) return null;
  const rows = all.filter(m => nameKey(plain(m[2].replace(/<span\b[^>]*class="govuk-visually-hidden"[^>]*>[\s\S]*?<\/span>/gi, ""))) === nameKey(name));
  const ids = [...new Set(rows.map(m => m[1]))];
  return ids.length === 1 ? ids[0] : null;
}
export function noExactCandidate(data, name) {
  const rows = data._embedded?.enheter || [];
  if (!Number.isInteger(data.page?.totalElements) || data.page.totalElements > rows.length || data.page?.number !== 0) return null;
  const exact = rows.filter(r => nameKey(r.navn) === nameKey(name));
  return exact.length === 1 ? exact[0].organisasjonsnummer : null;
}

function decline(query, reason, message, base = {}) {
  return { intent: "CORPORATE_REGISTRY_LOOKUP_GENERAL", query, found: false, active: null, status_active: null,
    reason, summary: message, confidence: 0, sources: base.sources || [], attribution: base.attribution,
    observed_at: base.observed_at || new Date().toISOString(), as_of: base.as_of || new Date().toISOString() };
}

export async function lookupCompany(raw, params, options = {}) {
  let identity;
  try { identity = parseIdentity(raw, params); }
  catch { return deployedLookup(raw, params, options); }
  if (identity.reason) return decline(identity.query, identity.reason, "The supplied identity constraints conflict; specify one legal name and one jurisdiction.");
  if (identity.leis.length > 1) return decline(identity.query, "ambiguous_identifier", "More than one LEI was supplied; specify one entity.");
  const adjusted = new URLSearchParams(params);
  if (identity.jur) adjusted.set("jurisdiction", identity.jur);
  // For a question-only call the legacy YAML has no jurisdiction parameter;
  // pass the parsed legal name while preserving the original query in the answer.
  if (!params.has("company") && !params.has("name") && !params.has("lei") && !params.has("ticker")) adjusted.set("company", identity.search);
  const base = await deployedLookup(raw, adjusted, options);
  if (identity.leis.length && identity.requestedName && base.legal_name && nameKey(identity.requestedName) !== nameKey(base.legal_name)) {
    return decline(identity.query, "name_identifier_mismatch", "The supplied LEI and legal name identify different entities; no active-status verdict is asserted.", base);
  }
  base.query = identity.query;
  // National profiles supplement missing LEI coverage. Ambiguous or truncated
  // GLEIF result sets are not overridden with a convenient national candidate.
  if (!identity.jur || identity.leis.length || !["no_exact_match", "registry_unavailable", "identifier_not_found"].includes(base.reason)) return base;
  if (!["GB", "NO"].includes(identity.jur)) return base;
  const seen = [...(base.sources || [])];
  async function get(url, html = false) {
    const loader = async () => {
      const fetcher = options.fetch || fetch;
      for (let i = 0; i < 2; i++) {
        const r = await fetcher(url, { headers: { "User-Agent": UA, Accept: html ? "text/html" : "application/json" }, signal: AbortSignal.timeout(8000) });
        if (!r.ok) {
          if (!i && [429, 500, 502, 503, 504].includes(r.status)) { await new Promise(resolve => setTimeout(resolve, 1000)); continue; }
          throw new Error(`National registry HTTP ${r.status}`);
        }
        return { body: html ? await r.text() : await r.json(), observed_at: new Date().toISOString() };
      }
    };
    const result = options.cachedFeed ? await options.cachedFeed(`registry-v4:${url}`, 60000, loader) : await loader();
    if (!result) throw new Error("National registry unavailable");
    seen.push({ url, observed_at: result.observed_at });
    return result;
  }
  try {
    let number = compact(identity.search), profile;
    if (identity.jur === "GB") {
      if (!/^(?:[A-Z]{2}[0-9]{6}|[0-9]{8})$/.test(number)) {
        const result = await get(`${UK}/advanced-search/get-results?companyNameIncludes=${encodeURIComponent(identity.search)}`, true);
        number = ukExactCandidate(result.body, identity.search);
      }
      if (!number) return { ...base, sources: seen };
      const url = `${UK}/company/${number}`;
      const result = await get(url, true);
      profile = { ...parseUK(result.body, number, url), observed_at: result.observed_at };
    } else {
      if (!/^[0-9]{9}$/.test(number)) {
        // The registry's multi-word name search broadens results (OR-like).
        // One longest token is a superset of full-name matches, then require a
        // complete page and exactly one full legal-name match locally.
        const token = (identity.search.match(/[\p{L}\p{N}]+/gu) || []).sort((a, b) => b.length - a.length)[0];
        if (!token || token.length < 4) return base;
        const result = await get(`${NO}?navn=${encodeURIComponent(token)}&size=20`);
        number = noExactCandidate(result.body, identity.search);
      }
      if (!number) return { ...base, sources: seen };
      const url = `${NO}/${number}`;
      const result = await get(url);
      profile = { ...parseNO(result.body, number, url), observed_at: result.observed_at };
    }
    if (identity.requestedName && nameKey(profile.legal_name) !== nameKey(identity.requestedName)) return decline(identity.query, "name_identifier_mismatch", "The national profile did not confirm the requested legal name.", { ...base, sources: seen });
    const status = profile.active === true ? "ACTIVE" : profile.active === false ? "INACTIVE" : "UNDETERMINED";
    return { intent: "CORPORATE_REGISTRY_LOOKUP_GENERAL", query: identity.query, found: true,
      legal_name: profile.legal_name, registration_id: profile.registration_id, active: profile.active,
      jurisdiction: profile.jurisdiction, registered_address: profile.registered_address, incorporated: profile.incorporated,
      summary: `${profile.legal_name}: ${status} in ${profile.jurisdiction}, registration identifier ${profile.registration_id}. Registered address: ${profile.registered_address || "not reported"}. Entity creation date: ${profile.incorporated || "not reported"}. Source: ${profile.source}; observed ${profile.observed_at}. The source does not provide a record-last-updated timestamp.`,
      ...profile, company_number: profile.registration_id, registration_id_type: "national_registry_id",
      status_active: profile.active === null ? null : Number(profile.active), entity_status: profile.raw_status,
      source: profile.source, match_method: "unique_exact_national_name_and_profile" , sources: seen,
      field_sources: { legal_name: "national register profile", registration_id: "national register profile", active: "national status (see raw_status/status_basis)", registered_address: "national register profile", incorporated: "national entity creation date" },
      attribution: base.attribution, confidence: 0.95, as_of: profile.observed_at,
      status_basis: profile.status_basis || "Companies House status; intermediate statuses remain undetermined; not a certificate of good standing",
      search_scope: identity.requestedName && identity.jur === "GB" ? "Complete returned advanced-search page; this national index includes dissolved companies only since 2010-01-01, not a historical uniqueness certificate" : "Exact current national profile; bounded complete name-result page when searching by name",
      lei_coverage: "No unique GLEIF identity was available; status comes from the national register, not absence from GLEIF" };
  } catch (e) {
    return { ...base, sources: seen, national_lookup: { available: false, error: String(e.message) } };
  }
}
