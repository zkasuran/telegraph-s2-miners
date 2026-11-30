// Extend the exact authenticated v2.58.0 entry, retained as vessel-entry.mjs.
import previous from "./vessel-entry.mjs";
import {adjustBreadthReport} from "./breadth-report.mjs";
const VERSION = "2.59.0";
export default {
  async fetch(request, env, ctx) {
    let response = await previous.fetch(request, env, ctx);
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    if (path === "/health") {
      const answer = await response.json();
      response = new Response(JSON.stringify({...answer, version: VERSION}), {status: response.status, headers: response.headers});
    } else if (path === "/vessel-telemetry-verify" && request.method === "GET") {
      const q = url.searchParams;
      const key = ["question", "query", "q"].find(k => q.get(k));
      if (key && q.getAll(key).length === 1 && !["question", "query", "q"].some(k => k !== key && q.get(k))) {
        response = await adjustBreadthReport(response, q.get(key));
      }
    }
    const headers = new Headers(response.headers);
    headers.set("x-vesselwire-version", VERSION);
    return new Response(response.body, {status: response.status, statusText: response.statusText, headers});
  }
};
