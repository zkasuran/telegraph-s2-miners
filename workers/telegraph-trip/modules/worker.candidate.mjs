// MIT. Edited from the fresh deployed wrapper; original retained in deployed/.
import legacy from "./worker.legacy.mjs";
import {canonicalPolicy, policyLookupSubject} from "./policy_lookup.mjs";
import {canonicalFare} from "./fare_verify.mjs";
import {canonicalTransit} from "./transit_lookup.mjs";

export default {
  async fetch(request, env, ctx) {
    const transit = await canonicalTransit(request);
    if (transit) return transit;
    const fare = await canonicalFare(request);
    if (fare) return fare;
    const result = await canonicalPolicy(request);
    if (!result) return legacy.fetch(request, env, ctx);
    // The registered summary is also read for named policy questions. Lead
    // with the verified document result, not an unrelated eligibility verdict.
    const url = new URL(request.url);
    if (request.method !== "GET" || !result.ok ||
        url.pathname.replace(/\/+$/, "") !== "/return-policy-verify" || !policyLookupSubject(url)) return result;
    const answer = await result.clone().json();
    if (answer.verified !== true || !Number.isFinite(answer.return_window_days) ||
        answer.return_window_days < 0 || answer.eligibility_status !== "unknown" ||
        typeof answer.summary !== "string" || !answer.summary.startsWith("Insufficient information. Policy documents verified; purchase eligibility is unassessed.")) return result;
    answer.summary = `Verified return-policy window: ${answer.return_window_days} days for the documented scope only. ` +
      answer.summary.slice("Insufficient information. ".length);
    return new Response(JSON.stringify(answer), {status: result.status, headers: result.headers});
  }
};
