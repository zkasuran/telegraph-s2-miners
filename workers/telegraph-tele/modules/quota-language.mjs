// Original language adapter for the fetched publisher's quota fields.
// Never supplies counters, assumes private access, or converts service health to usage.
import {publicQuota} from "./public-quota.mjs";
const INTENT = "CLOUD_RESOURCE_USAGE_GENERAL";
const KEYS = ["question", "query", "q", "text", "input", "content"];
const DATA = ["data", "metrics", "readings"];
const object = x => x !== null && typeof x === "object" && !Array.isArray(x);
const missing = reason => ({intent: INTENT, ok: false, error: "invalid_or_unavailable_reading",
  verdict: "Insufficient information", summary: `Insufficient information. ${reason}`,
  source: "No verified usage value available", model_used: false, as_of: new Date().toISOString()});

function questionOnly(q) {
  let question = "";
  const set = value => {
    if (typeof value !== "string") throw new Error("Question aliases must be strings.");
    value = value.trim();
    if (question && value && question !== value) throw new Error("Conflicting question aliases.");
    question ||= value;
  };
  for (const key of [...KEYS, ...DATA]) {
    if (new Set(q.getAll(key).map(v => v.trim())).size > 1) throw new Error("Conflicting repeated parameters.");
    const value = q.get(key)?.trim();
    if (!value) continue;
    if (/^[{[]/.test(value)) {
      const parsed = JSON.parse(value), payload = parsed.params ?? parsed;
      if (!object(payload) || Object.keys(payload).some(k => ![...KEYS, "intent"].includes(k))) return null;
      for (const alias of KEYS) if (payload[alias] !== undefined) set(payload[alias]);
    } else {
      if (!KEYS.includes(key)) return null;
      set(value);
    }
  }
  return question;
}

function operation(question) {
  // "Rate limit" identifies the source/allowance and is not a second operation.
  // Keep every real operation anywhere in the question: no truncation at "for".
  const hasRateLimit = /\brate[ -]limit\b/i.test(question);
  let rest = question.toLowerCase().replace(/\brate[ -]limit\b/g, "quota")
    .replace(/\b(?:code[ -]search|code_search|integration_manifest|actions_runner_registration|code_scanning_upload|dependency_snapshots|graphql|search|core)\b/g, " ")
    .replace(/\bresource\s+"[^"\n]+"/g, " ");
  const found = [];
  if (/\b(?:percent|percentage)\b/.test(rest) && /\b(?:used|consumed)\b/.test(rest) &&
      /\b(?:remaining|remains?|left|available|unused)\b/.test(rest))
    throw new Error("A percentage question must select used or remaining, not both.");
  const take = (pattern, name) => {
    if (pattern.test(rest)) {found.push(name); rest = rest.replace(pattern, " ");}
  };
  take(/\bremaining[ _-]*(?:percent|percentage)\b|\b(?:percent|percentage)\b[^.;?]*?\b(?:remain(?:ing|s)?|left|available|unused)\b|\b(?:remaining|available|unused)\b[^.;?]*?\b(?:percent|percentage)\b/g, "remaining_percent");
  take(/\butili[sz]ation\b|\busage[ _-]*(?:percent|percentage)\b|\b(?:percent|percentage)\b[^.;?]*?\b(?:used|consumed)\b|\b(?:used|consumed)\b[^.;?]*?\b(?:percent|percentage)\b/g, "utilization");
  take(/\breset\b/g, "reset");
  take(/\b(?:remaining|remains?|available|headroom|unused|left)\b/g, "remaining");
  take(/\b(?:used|consumed)\b|\busage\s+(?:amount|in\s+(?:requests|points))\b/g, "used");
  take(/\b(?:capacity|limit|allowance|allowed|maximum|max)\b/g, "capacity");
  const unique = [...new Set(found)];
  if (unique.length > 1) throw new Error("Request exactly one quota figure; multiple operations are ambiguous.");
  if (unique.length) return unique[0];
  if (hasRateLimit && /\b(?:what is|report|show)\b/i.test(question)) return "capacity";
  return null;
}

export async function quotaLanguage(q, fetcher = fetch) {
  if ([...q.values()].some(v => v.length > 8000)) return null;
  let question;
  try {question = questionOnly(q);} catch {return null;}
  if (!question || !/\bgithub\b/i.test(question) || !/\b(?:public|unauthenticated)\b/i.test(question) ||
      !/\b(?:quota|rate[ -]limit|api usage)\b/i.test(question)) return null;
  // Do not normalize a private, physical, billing or otherwise unsupported request
  // into public origin quota; the established handler retains its refusal behavior.
  if (/\b(?:my|our|private|authenticated|cpu|memory|storage|billing|cost|instance)\b/i.test(question)) return null;
  try {
    // Normalizing an entire question could hide numeric readings or modifiers.
    // Use this grammar only for a plain one-figure quota query without measurements.
    if (/\d/.test(question)) return null;
    if (/\b(?:since|between|yesterday|historical|per second|per minute|average|mean|total usage|reset in|until|time zone|timezone)\b/i.test(question))
      return missing("This source supplies a quota snapshot and UTC reset time, not a historical series, request rate, or relative countdown.");
    const op = operation(question);
    if (!op) return null;
    const keyword = {capacity:"capacity", remaining:"remaining", used:"used", reset:"reset",
      utilization:"utilization", remaining_percent:"remaining percent"}[op];
    // Preserve the full original scope for the immutable resource selector. Put it
    // after "for" so its words cannot be reinterpreted as requested operations.
    const canonical = new URLSearchParams({question:`Report ${keyword} for ${question}`});
    const answer = await publicQuota(canonical, fetcher);
    if (answer?.ok) {
      answer.request_operation = op;
      const labels = {capacity:"allowed per quota window", remaining:"remaining", used:"used",
        utilization:"of the quota used", remaining_percent:"of the quota remaining", reset:"(UTC reset timestamp)"};
      const prefix = `${answer.value} ${answer.unit}.`;
      if (answer.summary.startsWith(prefix))
        answer.summary = `${answer.value} ${answer.unit} ${labels[op]}.` + answer.summary.slice(prefix.length);
    }
    return answer;
  } catch (err) {return missing(err.message);}
}
