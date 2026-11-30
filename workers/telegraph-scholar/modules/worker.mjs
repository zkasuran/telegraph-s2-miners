// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
import legacy from "./legacy-worker.mjs";
import { academicSearch } from "./academic.mjs";
import { researchQuery } from "./official_climate.mjs";
import { citeAnswer } from "./answer_citations.mjs";
import { researchSynthesis } from "./synthesis_notes.mjs";

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: {
    "content-type": "application/json; charset=utf-8", "cache-control": status === 200 ? "public, max-age=10" : "no-store",
    "access-control-allow-origin": "*", "x-scholarwire-version": "academic-v16" } });
}
function researchQuestion(params) {
  // Empty optional aliases are common in form clients. Keep the first actual
  // question verbatim, including its whitespace for the existing byte limits.
  for (const name of ["question", "query", "q", "topic", "subject", "paper"]) {
    const value = params.get(name);
    if (value?.trim()) return value;
  }
  return null;
}
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url), path = url.pathname.replace(/\/+$/, "");
    if (path === "/synthesis" || path.startsWith("/synthesis/")) {
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: {
        "access-control-allow-origin": "*", "access-control-allow-methods": "GET, HEAD, OPTIONS" } });
      if (!["GET", "HEAD"].includes(request.method)) return json({ error: "method_not_allowed" }, 405);
      let raw;
      try { raw = path.startsWith("/synthesis/") ? decodeURIComponent(path.slice(11)) : researchQuestion(url.searchParams); }
      catch (_) { return json({ error: "invalid_encoding" }, 400); }
      try {
        const result = json(await researchSynthesis(raw));
        result.headers.set("x-synthesis-version", "primary-source-v60-inline-source-count");
        return request.method === "HEAD" ? new Response(null, { status: result.status, headers: result.headers }) : result;
      } catch (e) {
        const invalid = e instanceof TypeError || e.name === "InvalidDiscoveryRequest";
        return json({ error: invalid ? "invalid_synthesis_request" : "source_unavailable", detail: e.message,
          source_reads: e.reads || [] }, invalid ? 400 : 503);
      }
    }
    if (path === "/research" || path.startsWith("/research/")) {
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: {
        "access-control-allow-origin": "*", "access-control-allow-methods": "GET, HEAD, OPTIONS" } });
      if (!["GET", "HEAD"].includes(request.method)) return json({ error: "method_not_allowed" }, 405);
      let raw;
      try {
        raw = path.startsWith("/research/") ? decodeURIComponent(path.slice(10)) : researchQuestion(url.searchParams);
      } catch (_) { return json({ error: "invalid_encoding" }, 400); }
      if (!raw || !raw.trim() || /^(?:\{.*\}|:?(?:question|query|topic|q))$/i.test(raw.trim()))
        return json({ error: "question_required", detail: "Supply the actual research question." }, 400);
      if (new TextEncoder().encode(raw).length > 2048) return json({ error: "question_too_long" }, 400);
      try {
        const result = json(citeAnswer(await researchQuery(raw)));
        result.headers.set("x-research-version", "source-grounded-v65-seasonal-brief");
        return request.method === "HEAD" ? new Response(null, { status: result.status, headers: result.headers }) : result;
      } catch (e) {
        if (e.name === "InvalidResearchRequest") return json({ error: "invalid_research_request", detail: e.message }, 400);
        if (e.name === "InvalidDiscoveryRequest") return json({ error: "invalid_publication_constraint", detail: e.message }, 400);
        return json({ error: "source_unavailable", detail: e.message, source_reads: e.reads || [] }, 503);
      }
    }
    if (path === "/papers" || path.startsWith("/papers/")) {
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, HEAD, OPTIONS" } });
      if (!["GET", "HEAD"].includes(request.method)) return json({ error: "method_not_allowed" }, 405);
      const q = url.searchParams;
      let raw;
      try { raw = path.startsWith("/papers/") ? decodeURIComponent(path.slice(8)) : researchQuestion(q); }
      catch (_) { return json({ error: "invalid_encoding" }, 400); }
      if (!raw?.trim()) return json({ error: "query_required", detail: "Use /papers?query= with a scholarly topic or question." }, 400);
      try {
        const body = await academicSearch(raw, Object.fromEntries(["limit", "from_year", "to_year", "sort"].filter(k => q.has(k)).map(k => [k, q.get(k)])));
        const result = json(body);
        return request.method === "HEAD" ? new Response(null, { status: result.status, headers: result.headers }) : result;
      } catch (e) {
        return json({ error: e.reads ? "source_unavailable" : "search_failed", detail: e.message, source_reads: e.reads || [] }, e.reads ? 503 : 400);
      }
    }
    return legacy.fetch(request, env, ctx);
  }
};
