// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// National identifier formatting only. Registry records, never this helper,
// establish legal identity/status. Preserve original input in final provenance.
import { lookupCompany as baselineLookup, parseIdentity } from "./registry-v4.mjs";

export function normalizeRegistryInput(identity) {
  if (identity.reason || identity.leis?.length || !identity.jur) return null;
  const compact = String(identity.search || "").replace(/\s+/g, "").toUpperCase();
  // UK numeric company numbers are displayed as eight characters by the public
  // register. A padded lookup is accepted only after the downstream profile/LEI
  // identity checks, never by assuming that a number denotes an active company.
  if (identity.jur === "GB" && /^[0-9]{1,8}$/.test(compact)) {
    const normalized = compact.padStart(8, "0");
    if (normalized !== identity.search) return { normalized, rule: "GB_numeric_company_number_eight_characters" };
  }
  // The country prefix is notation, not part of the nine-digit organization
  // number in the Enhetsregisteret. Only accept it with explicit NO jurisdiction.
  if (identity.jur === "NO" && /^NO[0-9]{9}$/.test(compact)) {
    return { normalized: compact.slice(2), rule: "NO_country_prefix_removed_from_nine_digit_org_number" };
  }
  if (identity.jur === "NO" && identity.search.length <= 80) {
    const labelled = /^(?:org\.?[ \t]+(?:no\.?|nr\.?)|organi[sz]ation[ \t]+(?:no\.?|number)|organisasjonsnummer)[ \t]*(?::[ \t]*|[ \t]+)([0-9]{9}|[0-9]{3}[ \t]+[0-9]{3}[ \t]+[0-9]{3})$/i.exec(identity.search);
    if (labelled) return { normalized: labelled[1].replace(/[ \t]/g, ""), rule: "NO_explicit_organization_number_label" };
  }
  return null;
}

export async function lookupCompany(raw, params, options = {}) {
  let identity;
  try { identity = parseIdentity(raw, params); }
  catch { return baselineLookup(raw, params, options); }
  const normalization = normalizeRegistryInput(identity);
  if (!normalization) return baselineLookup(raw, params, options);
  const adjusted = new URLSearchParams(params);
  adjusted.set("company", normalization.normalized);
  adjusted.set("jurisdiction", identity.jur);
  // If a duplicate legacy name is also a national number, normalize both inputs
  // identically. Distinct names/identifiers already declined in parseIdentity.
  if (params.has("name")) adjusted.set("name", normalization.normalized);
  const answer = await baselineLookup(normalization.normalized, adjusted, options);
  answer.query = identity.query;
  answer.identifier_normalization = { input: identity.search, ...normalization };
  return answer;
}
