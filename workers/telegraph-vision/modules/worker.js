// Narrow entry-point adapter over the exact downloaded production modules.
// The multipart deployment aliases deployed/worker.js as deployed-worker.js.
import deployedWorker from "./deployed-worker.js";
import { forensicEvidence } from "./forensic-evidence.js";
import { publishedSatellite } from "./satellite-publisher.js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    if (path === "/media-forensic" || path === "/media-forensic-source") {
      if (request.method !== "GET") return new Response(JSON.stringify({ error: "method_not_allowed" }), {
        status: 405, headers: { "content-type": "application/json", allow: "GET" },
      });
      const body = await forensicEvidence(url.searchParams);
      return new Response(JSON.stringify(body), { status: 200, headers: {
        "content-type": "application/json; charset=utf-8", "cache-control": "no-store",
        "access-control-allow-origin": "*", "x-media-forensic-method": "deterministic-byte-evidence-v1",
      } });
    }
    if (path === "/satellite" && request.method === "GET") {
      const body = await publishedSatellite(url.searchParams);
      if (body) return new Response(JSON.stringify(body), { status: 200, headers: {
        "content-type": "application/json; charset=utf-8", "cache-control": "no-store",
        "access-control-allow-origin": "*",
      } });
    }
    return deployedWorker.fetch(request, env, ctx);
  },
};
