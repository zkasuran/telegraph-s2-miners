// Original RFC 7489 policy discovery. PSL data remains a separately licensed module.
import { PSL_RULES, PSL_META } from "./email-psl-data.js";
const suffixes = new Set(PSL_RULES);

export function organizationalDomain(raw) {
  if (typeof raw !== "string") return null;
  const domain = raw.toLowerCase().replace(/\.$/, "");
  if (domain.length > 253 || !domain.split(".").every(v => /^[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?$/.test(v)) || /^\d+(?:\.\d+){3}$/.test(domain)) return null;
  const labels = domain.split(".");
  let length = 1;
  for (let i = 0; i < labels.length; i++) {
    const suffix = labels.slice(i).join(".");
    // A matching exception takes priority over exact and wildcard matches.
    if (suffixes.has("!" + suffix)) return labels.slice(i).join(".");
    if (suffixes.has(suffix)) length = Math.max(length, labels.length - i);
    if (i > 0 && suffixes.has("*." + suffix)) length = Math.max(length, labels.length - i + 1);
  }
  return labels.length > length ? labels.slice(-length - 1).join(".") : null;
}

const policies = new Set(["none", "quarantine", "reject"]);
const isDmarc = text => /^v[ \t]*=[ \t]*DMARC1(?:[ \t]*;|[ \t]*$)/.test(text);
// RFC 7489 6.6.3 selects on an empty DMARC record set, not on whether the
// queried name exists. Complete NOERROR/NODATA and NXDOMAIN responses both
// establish no TXT record. Preserve the DNS status disagreement/lookup_ok=null;
// this consensus is usable only for policy-record absence, never lookup success.
const absentConsensus = o => o.lookup_ok === null && o.cross_check === "status_disagreement" &&
  o.records_agree === true && o.records.length === 0 && o.evidence.length === 2 &&
  o.evidence.every(e => e.data && [0, 3].includes(e.status) && e.data.Status === e.status &&
    e.data.TC !== true && (e.data.Answer || []).every(rr => rr.type !== 16));
const reliable = o => (o.lookup_ok !== null && [0, 3].includes(o.Status) && o.records_agree !== false) || absentConsensus(o);
const records = o => reliable(o) ? o.records.filter(isDmarc) : [];

export function parseDmarc(record) {
  const result = { valid: false, usable: false, policy: null, subdomain_policy: null, pct: 100, adkim: "r", aspf: "r", warnings: [] };
  const tags = new Map();
  for (const part of record.replace(/;[ \t]*$/, "").split(";")) {
    const match = part.match(/^[ \t]*([A-Za-z][A-Za-z0-9_]*)[ \t]*=[ \t]*([^\r\n]*?)[ \t]*$/);
    if (!match || tags.has(match[1])) return { ...result, error: "Malformed or duplicate tag" };
    tags.set(match[1], match[2]);
  }
  if (!isDmarc(record) || tags.get("v") !== "DMARC1") return { ...result, error: "Unsupported version or version not first" };
  if (!policies.has(tags.get("p")) || (tags.has("sp") && !policies.has(tags.get("sp")))) {
    // RFC 7489 6.6.3 step 6 permits reporting-only fallback for a valid rua URI.
    const reporting = (tags.get("rua") || "").split(",").some(value => {
      const uri = value.trim().replace(/!\d+[kmgt]?$/i, "");
      if (!/^[a-z][a-z0-9+.-]*:[^\s]+$/i.test(uri) || /%(?![a-f0-9]{2})/i.test(uri)) return false;
      try { new URL(uri); return true; } catch { return false; }
    });
    return { ...result, usable: reporting, policy: reporting ? "none" : null,
      reporting_only_fallback: reporting, error: "Missing/invalid p or invalid sp" };
  }
  if ([...tags.keys()][1] !== "p") return { ...result, error: "p must follow v (RFC 7489 section 6.4)" };
  for (const key of ["adkim", "aspf"]) {
    if (tags.has(key)) {
      if (["r", "s"].includes(tags.get(key))) result[key] = tags.get(key);
      else result.warnings.push(`Invalid ${key}; default r used (RFC 7489 6.3)`);
    }
  }
  if (tags.has("pct")) {
    if (/^\d{1,3}$/.test(tags.get("pct")) && Number(tags.get("pct")) <= 100) result.pct = Number(tags.get("pct"));
    else result.warnings.push("Invalid pct; default 100 used (RFC 7489 6.3)");
  }
  return { ...result, valid: true, usable: true, policy: tags.get("p"), subdomain_policy: tags.get("sp") || null };
}

export async function discoverDmarc(domain, get) {
  const org = organizationalDomain(domain);
  const direct = await get(`_dmarc.${domain}`, "TXT");
  let selected = direct, policyDomain = domain;
  const result = { organizational_domain: org, public_suffix_list: PSL_META,
    scope: "RFC 7489 direct name then organizational domain; complete NOERROR/NODATA and NXDOMAIN may agree on TXT absence while lookup status remains unknown; PSL ICANN+PRIVATE, ASCII/punycode; no intermediate-parent traversal or message authentication",
    direct_record: records(direct).length === 1 ? records(direct)[0] : null,
    direct_present: reliable(direct) ? records(direct).length === 1 : null,
    inherited: false, record: null, policy: null, policy_domain: null, status: "dns_unknown", valid: false, usable: false,
    pct: null, subdomain_policy: null, observations: [direct], record_absence_consensus: [] };
  const noteAbsence = o => {
    if (!absentConsensus(o)) return;
    result.record_absence_consensus.push(o.name);
    (result.warnings ||= []).push(`DNS status differs for ${o.name}, but both complete NOERROR/NODATA or NXDOMAIN responses contain no TXT record; DMARC discovery uses record-absence consensus, not a successful-lookup claim.`);
  };
  noteAbsence(direct);
  if (!reliable(direct)) return result;
  if (records(direct).length === 0 && org && org !== domain) {
    selected = await get(`_dmarc.${org}`, "TXT");
    policyDomain = org;
    result.observations.push(selected);
    noteAbsence(selected);
    if (!reliable(selected)) return result;
  }
  const candidates = records(selected);
  if (candidates.length !== 1) return { ...result, status: candidates.length ? "multiple_records" : "not_found" };
  const parsed = parseDmarc(candidates[0]);
  const inherited = policyDomain !== domain;
  return { ...result, ...parsed, record: candidates[0], inherited, policy_domain: policyDomain,
    warnings: [...(result.warnings || []), ...(parsed.warnings || [])],
    policy: inherited && parsed.usable ? parsed.subdomain_policy || parsed.policy : parsed.policy,
    applied_tag: inherited && parsed.subdomain_policy ? "sp" : "p",
    status: parsed.valid ? "policy_found" : parsed.usable ? "reporting_only" : "invalid_record" };
}
