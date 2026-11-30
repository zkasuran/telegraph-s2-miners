// Extension of authenticated production; source/temporal/metadata modules retained.
import core from "./vessel-core.mjs";
import {adjustMetadataTime} from "./temporal-metadata.mjs";
import {adjustMetadataReport} from "./metadata-report.mjs";
import {adjustTelemetryReport} from "./telemetry-report.mjs";
import {adjustHullReport} from "./hull-report.mjs";

const VERSION = "2.58.0";
function sourceImoPredicate(raw) {
  // The complete source-field comparison is not an additional identity.
  const text = String(raw || "").replace(/^\s*(?:please\s+)?(?:(?:can|could|would)\s+you\s+(?:please\s+)?)?(?:verify|check|confirm)\s+(?:(?:whether|if|that)\s+)?/i, "");
  const subject = "(?:(?:the\\s+)?(?:vessel|ship)\\s+)?MMSI\\s*[:#]?\\s*(\\d{9})\\b";
  const field = "(?:(?:reported|AIS-reported|source-reported|self-reported)\\s+)?IMO(?:\\s+number)?";
  const relation = "(not equal to|is not|equal to|equals?|is|!=|={1,2}|:)";
  const literal = '(?:"(\\d{7})"|\'(\\d{7})\'|(\\d{7}))';
  const tail = "(?:\\s+(?:now|currently|according to AIS))?\\s*[?.!]*\\s*$";
  const forms = [
    `^\\s*does\\s+${subject}\\s+(?:currently\\s+)?report\\s+(?:(?:a|the)\\s+)?${field}\\s*(?:${relation}\\s*)?${literal}${tail}`,
    `^\\s*${subject}\\s+(?:currently\\s+)?reports\\s+(?:(?:a|the)\\s+)?${field}\\s*(?:${relation}\\s*)?${literal}${tail}`,
    `^\\s*is\\s+(?:the\\s+)?(?:reported|AIS-reported|source-reported|self-reported|AIS)\\s+IMO(?:\\s+number)?\\s+(?:for|of)\\s+${subject}\\s+${relation}\\s*${literal}${tail}`
  ];
  for (const form of forms) {
    const match = text.match(new RegExp(form, "i"));
    if (match) return {mmsi: Number(match[1]), requested: Number(match[3] || match[4] || match[5]),
      negated: /^(?:not equal to|is not|!=)$/i.test(match[2] || ""), requestText: String(raw)};
  }
  return null;
}
function validImo(imo) {
  if (!Number.isInteger(imo) || !/^[1-9]\d{6}$/.test(String(imo))) return null;
  const digits = String(imo).split("").map(Number);
  const sum = digits.slice(0, 6).reduce((n, d, i) => n + d * (7 - i), 0);
  return sum % 10 === digits[6] ? imo : null;
}
function compareReportedImo(answer, predicate) {
  const observed = validImo(answer.raw_ais?.imo);
  const equal = observed == null ? null : observed === predicate.requested;
  const supported = equal == null ? null : predicate.negated ? !equal : equal;
  const current = answer.metadata_freshness === "fresh";
  const verdict = supported == null || !current ? "Unverifiable" : supported ? "Confirmed" : "Contradicted";
  const relation = predicate.negated ? "not equal" : "equal";
  const reason = `${current ? "" : `No current comparison: metadata freshness is ${answer.metadata_freshness || "unknown"} under the six-hour policy. `}Self-reported AIS IMO number is ${observed ?? "unavailable (absent or invalid seven-digit checksum)"}; requested ${relation} to ${predicate.requested}. ${supported == null ? "No valid reported IMO is available to compare." : supported ? "That equality/inequality is supported by the report." : "That equality/inequality is contradicted by the report."} Only the source-reported number is compared, not independently verified identity, ownership, physical presence or telemetry.`;
  answer.verdict = verdict;
  answer.claim = {verdict, text: predicate.requestText, reason,
    comparison_kind: "reported_imo", source_field: "imo", observed_value: observed,
    requested_value: predicate.requested, comparison: relation, negated: predicate.negated,
    request_text: predicate.requestText, assessed_text: predicate.requestText,
    scope: "Fintraffic AIS static metadata report only; valid-checksum reported number comparison, not an identity lookup"};
  answer.summary = `${answer.vessel_name || "Vessel"} (MMSI ${answer.mmsi}): ${verdict} against AIS metadata only. Assessed claim: "${predicate.requestText}". ${reason} Provider metadata record observed ${answer.metadata_observed_at || "time unavailable"} (${answer.metadata_freshness || "unknown"}; six-hour policy). Evidence: Fintraffic / digitraffic.fi (CC BY 4.0), ${answer.metadata_source_url || "https://meri.digitraffic.fi/api/ais/v1/vessels/" + answer.mmsi}. AIS reports are not independent vessel verification.`;
  answer.attribution += " Modified: complete reported-IMO equality/inequality compared.";
  return answer;
}
const jsonResponse = (body, status = 200) => new Response(JSON.stringify(body, null, 1), {
  status, headers: {"content-type": "application/json; charset=utf-8", "cache-control": "no-store", "access-control-allow-origin": "*"}
});
const handler = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    if (path === "/health") {
      const response = await core.fetch(request, env, ctx);
      const answer = await response.json();
      return jsonResponse({...answer, version: VERSION});
    }
    const q = url.searchParams;
    const key = ["question", "query", "q"].find(k => q.get(k));
    const raw = key ? q.get(key) : "";
    const predicate = path === "/vessel-telemetry-verify" && request.method === "GET" && raw.length <= 400
      ? sourceImoPredicate(raw) : null;
    if (!predicate || q.getAll(key).length !== 1 || ["question", "query", "q"].some(k => k !== key && q.get(k))) {
      const response = await core.fetch(request, env, ctx);
      if (path !== "/vessel-telemetry-verify" || request.method !== "GET") return response;
      const timed = await adjustMetadataTime(response, raw);
      if (!key || q.getAll(key).length !== 1 || ["question", "query", "q"].some(k => k !== key && q.get(k))) return timed;
      const metadata = await adjustMetadataReport(timed, raw);
      const telemetry = await adjustTelemetryReport(metadata, raw);
      return adjustHullReport(telemetry, raw);
    }
    q.set(key, `MMSI ${predicate.mmsi}`);
    const response = await core.fetch(new Request(url, request), env, ctx);
    if (!response.ok) return response;
    const answer = await response.clone().json();
    if (answer.error || answer.clarification_required || answer.mmsi !== predicate.mmsi) return response;
    return jsonResponse(compareReportedImo(answer, predicate));
  }
};
export default {
  async fetch(request, env, ctx) {
    let response = await handler.fetch(request, env, ctx);
    const path = new URL(request.url).pathname.replace(/\/+$/, "");
    if (path === "/vessel-telemetry-verify" && request.method === "GET") {
      const answer = await response.clone().json();
      if (typeof answer.summary === "string") {
        const ordered = {};
        for (const key of ["summary", "verdict", "mmsi"]) {
          if (Object.hasOwn(answer, key)) ordered[key] = answer[key];
        }
        for (const [key, value] of Object.entries(answer)) {
          if (!Object.hasOwn(ordered, key)) ordered[key] = value;
        }
        response = new Response(JSON.stringify(ordered, null, 1), {
          status: response.status, statusText: response.statusText, headers: response.headers
        });
      }
    }
    const headers = new Headers(response.headers);
    headers.set("x-vesselwire-version", VERSION);
    return new Response(response.body, {status: response.status, statusText: response.statusText, headers});
  }
};
