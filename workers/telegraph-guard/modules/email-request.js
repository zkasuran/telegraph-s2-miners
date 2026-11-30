// Original request parser. Types come from explicit caller wording, never inferred
// from the domain's security posture or from a model. DNS meaning remains in the
// unchanged RFC-based email-evidence.js implementation.
import { emailType } from "./email-evidence.js";

export function requestedEmailType(raw, explicit = null) {
  if (explicit !== null) return emailType(explicit);
  if (typeof raw !== "string" || !/\s/.test(raw)) return null;
  // Remove names/URLs before parsing prose: a .mx TLD, TXT label, or _dmarc
  // name is input data, not a type token or a request for a posture assessment.
  const prose = raw.replace(/https?:\/\/\S+|(?:[_\p{L}\p{N}\p{M}-]+[.\u3002\uFF0E\uFF61])+[_\p{L}\p{N}\p{M}-]+\.?/giu, " ");
  // A security term can explain the purpose of an explicitly requested DNS
  // lookup (e.g. "Show TXT records ... for DMARC"). It does not replace that
  // request with a posture assessment. Require a leading typed lookup command
  // before allowing this exception; broad security questions stay in posture
  // mode. The type collector below still rejects multiple record types.
  const directLookup = /^(?:please\s+)?(?:show|list|get|return|display|what (?:are|is)|look up|query)\s+(?:the\s+)?(?:DNS\s+)?(?:TYPE\d+|[A-Za-z]+)\s+(?:DNS\s+)?(?:records?|lookups?|queries|query)\b/i.test(prose.trim());
  if (/\b(?:SPF|DKIM|DMARC|spoofing|posture|authentication)\b/i.test(prose) && !directLookup) return null;
  const types = new Map();
  const add = token => {
    // The English article "a" is not an explicit A-record request.
    if (token === "a") return;
    try { const type = emailType(token); types.set(type.number, type); }
    catch { /* Unknown words are not DNS types. */ }
  };
  // A record/lookup noun must be adjacent to a type or an explicit type list.
  // Lists are collected in full so "MX and TXT records" cannot select only TXT.
  const preceding = /\b((?:TYPE\d+|[A-Za-z]+)(?:\s*(?:,\s*(?:and\s+)?|\band\b|\bor\b|\/)\s*(?:TYPE\d+|[A-Za-z]+))*)\s+(?:DNS\s+)?(?:records?|lookups?|queries|query)\b/gi;
  for (const match of prose.matchAll(preceding)) {
    for (const token of match[1].split(/\s*(?:,|\band\b|\bor\b|\/)\s*/i).filter(Boolean)) add(token);
  }
  const following = /\b(?:DNS\s+)?(?:lookup|query|record)\s+(?:type\s*[:=]?\s*)?(TYPE\d+|[A-Za-z]+)\b/gi;
  for (const match of prose.matchAll(following)) add(match[1]);
  const field = /\b(?:record_type|rrtype)\s*[:=]\s*(TYPE\d+|[A-Za-z]+|\d+)\b/gi;
  for (const match of prose.matchAll(field)) add(match[1]);
  if (types.size > 1) throw new Error("Conflicting record types; request one lookup");
  return types.values().next().value ?? null;
}
