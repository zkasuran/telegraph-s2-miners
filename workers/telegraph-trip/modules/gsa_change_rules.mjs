// SPDX-License-Identifier: MIT
// Reviewed public-government sections, not inferred carrier fare rules.
import {CHANGE_REVIEW} from "./gsa_change_snapshot.mjs";

const TTL = 15 * 60 * 1000;
const FAILURE_TTL = 60 * 1000;
const MAX_BYTES = 262144;
const memory = new WeakMap();
const sha256 = async bytes => [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))]
  .map(value => value.toString(16).padStart(2, "0")).join("");

function text(html) {
  return html.replace(/<[^>]+>/g, "").replace(/&#(x[0-9a-f]+|\d+);/gi, (_, code) => {
    const value = /^x/i.test(code) ? parseInt(code.slice(1), 16) : Number(code);
    return value > 0 && value <= 0x10ffff ? String.fromCodePoint(value) : "";
  }).replace(/&(nbsp|amp|lt|gt|quot|apos|rsquo|lsquo|rdquo|ldquo|ndash|mdash);/g, (_, key) =>
    ({nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", rsquo: "’", lsquo: "‘",
      rdquo: "”", ldquo: "“", ndash: "–", mdash: "—"})[key]).replace(/\s+/g, " ").trim();
}

export function reviewedBlocks(html, review) {
  const headings = [...html.matchAll(/<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/gi)];
  const indexes = headings.flatMap((heading, index) => text(heading[1]) === review.title ? [index] : []);
  if (indexes.length !== 1) throw new Error("GSA change-rule heading missing or ambiguous");
  const index = indexes[0], heading = headings[index];
  const section = html.slice(heading.index + heading[0].length, headings[index + 1]?.index);
  const blocks = [...section.matchAll(/<(?:p|li)\b[^>]*>([\s\S]*?)<\/(?:p|li)>/gi)].map(match => text(match[1]));
  // Exact section/paragraph association: words elsewhere on the page cannot
  // satisfy this gate. Changed, omitted or reordered exceptions require review.
  if (JSON.stringify(blocks) !== JSON.stringify(review.blocks)) throw new Error("GSA change rules changed; review required");
  return blocks;
}

function valid(value) {
  const age = Date.now() - Date.parse(value?.fetched_at);
  return age >= 0 && age < TTL && JSON.stringify(value.reviewed_sections) === JSON.stringify(CHANGE_REVIEW) &&
    value.sources?.length === CHANGE_REVIEW.length && value.sources.every((source, index) =>
      source.url === CHANGE_REVIEW[index].url && /^[a-f0-9]{64}$/.test(source.sha256) &&
      Date.parse(source.fetched_at) <= Date.parse(value.fetched_at) &&
      Date.parse(value.fetched_at) - Date.parse(source.fetched_at) < TTL &&
      JSON.stringify(source.blocks) === JSON.stringify(CHANGE_REVIEW[index].blocks));
}

export async function verifiedChangeRules(fetcher = fetch, persistentCache = globalThis.caches?.default) {
  const hit = memory.get(fetcher);
  if (hit && Date.now() - hit.at >= 0 && Date.now() - hit.at < (hit.error ? FAILURE_TTL : TTL)) {
    if (hit.error) throw new Error(hit.error);
    return hit.value;
  }
  if (hit?.pending) return hit.pending;
  const pending = (async () => {
    try {
      const key = new Request("https://telegraph-trip.margyn.workers.dev/.well-known/fare-change-sources/v1/" +
        CHANGE_REVIEW.map(review => review.sha256).join("-"));
      if (persistentCache) {
        try {
          const cached = await persistentCache.match(key);
          if (cached) {
            const value = await cached.json();
            if (valid(value)) {
              memory.set(fetcher, {at: Date.parse(value.fetched_at), value});
              return value;
            }
          }
        } catch { /* Cache errors are misses. */ }
      }
      const sources = [];
      // Sequential, cached source GETs: no API fan-out or per-answer KV writes.
      for (const review of CHANGE_REVIEW) {
        const response = await fetcher(review.url, {redirect: "manual", signal: AbortSignal.timeout(7000),
          headers: {"User-Agent": "zkasuran-telegraph-s2-fare/24.0 (cached GSA public-domain change-rule verification)"}});
        if (!response.ok || !response.body || !/text\/html/i.test(response.headers.get("content-type") || "") ||
            Number(response.headers.get("content-length")) > MAX_BYTES) throw new Error("GSA change-rule source unavailable");
        const reader = response.body.getReader(), chunks = [];
        let size = 0;
        while (true) {
          const {value, done} = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > MAX_BYTES) { await reader.cancel(); throw new Error("GSA change-rule source too large"); }
          chunks.push(value);
        }
        const bytes = new Uint8Array(size);
        let offset = 0;
        for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
        sources.push({url: review.url, sha256: await sha256(bytes), fetched_at: new Date().toISOString(),
          blocks: reviewedBlocks(new TextDecoder("utf-8", {fatal: true}).decode(bytes), review)});
      }
      const value = {sources, reviewed_sections: CHANGE_REVIEW, fetched_at: new Date().toISOString()};
      memory.set(fetcher, {at: Date.parse(value.fetched_at), value});
      if (persistentCache) {
        try {
          await persistentCache.put(key, new Response(JSON.stringify(value), {headers: {
            "content-type": "application/json", "cache-control": "public, max-age=" + TTL / 1000}}));
        } catch { /* A verified source remains usable if the Cache API fails. */ }
      }
      return value;
    } catch (error) {
      memory.set(fetcher, {at: Date.now(), error: error.message});
      throw error;
    }
  })();
  memory.set(fetcher, {at: 0, pending});
  return pending;
}
