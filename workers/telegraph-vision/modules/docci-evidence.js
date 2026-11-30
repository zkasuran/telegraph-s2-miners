// SPDX-License-Identifier: MIT
// Human-authored public source text, not inferred visual labels.
import { OFFSETS } from "./docci-index.js";
const GENERATION = "1714384012999810";
const TOTAL = 11000214;
const DATA = `https://storage.googleapis.com/docci/data/docci_descriptions.jsonlines?generation=${GENERATION}`;
const UA = "telegraph-visionwire/6.0 (licensed DOCCI human-caption source retrieval; zkasuran)";
const CACHE = new Map();
const PENDING = new Map();

export function docciImage(url) {
  if (url.protocol !== "https:" || url.hostname !== "storage.googleapis.com" || url.username || url.password || url.port || url.hash) return null;
  let match = url.pathname.match(/^\/docci\/thumbnails\/((?:train|test|qual_dev|qual_test)_\d{5})\.jpg$/);
  const download = !match;
  // Google's object metadata publishes mediaLink; its documented objects.get
  // endpoint also returns these exact thumbnail bytes with alt=media.
  // Generation is optional for the current object, as for path-style URLs;
  // supplied generations must still match the verified publisher metadata.
  if (download) match = url.pathname.match(/^\/(?:download\/)?storage\/v1\/b\/docci\/o\/thumbnails%2[fF]((?:train|test|qual_dev|qual_test)_\d{5})\.jpg$/);
  if (!match || !Object.hasOwn(OFFSETS, match[1])) return null;
  if ([...url.searchParams].some(([key, value]) => key === "generation" ? !/^\d{10,20}$/.test(value) : !download || key !== "alt" || value !== "media") || url.searchParams.getAll("generation").length > 1) return null;
  if (download && url.searchParams.getAll("alt").length !== 1) return null;
  return { id: match[1], generation: url.searchParams.get("generation"), filename: match[1] + ".jpg" };
}

async function body(url, options, limit) {
  await new Promise(resolve => setTimeout(resolve, 150));
  const response = await fetch(url, { ...options, headers: { "user-agent": UA, ...options.headers }, redirect: "manual", signal: AbortSignal.timeout(10000) });
  if (response.status !== options.status || Number(response.headers.get("content-length")) > limit) {
    await response.body?.cancel(); throw new Error("source_unavailable");
  }
  const reader = response.body?.getReader();
  if (!reader) throw new Error("source_unavailable");
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) throw new Error("source_too_large");
      chunks.push(value);
    }
  } catch (error) { await reader.cancel(); throw error; }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return { bytes, headers: response.headers };
}

async function source(image) {
  const key = image.id;
  const hit = CACHE.get(key);
  if (hit && Date.now() - hit.at < 3600000) return hit;
  if (PENDING.has(key)) return PENDING.get(key);
  const promise = (async () => {
    const object = `thumbnails/${image.filename}`;
    const metadataUrl = `https://storage.googleapis.com/storage/v1/b/docci/o/${encodeURIComponent(object)}`;
    const metadata = await body(metadataUrl, { status: 200 }, 65536);
    if (!metadata.headers.get("content-type")?.includes("application/json")) throw new Error("invalid_metadata");
    const md = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(metadata.bytes));
    if (md.bucket !== "docci" || md.name !== object || !["image/jpeg", "image/png"].includes(md.contentType) || !/^\d{10,20}$/.test(md.generation || "") || BigInt(md.generation) > BigInt(GENERATION) || !/^\d+$/.test(md.size || "") || Number(md.size) <= 0 || Number(md.size) > 2 * 1024 * 1024) return null;
    const [start, length, hash] = OFFSETS[image.id];
    const range = `bytes=${start}-${start + length - 1}`;
    const record = await body(DATA, { status: 206, headers: { range, "accept-encoding": "identity" } }, 32768);
    if (record.headers.get("content-range") !== `bytes ${start}-${start + length - 1}/${TOTAL}` || record.headers.get("x-goog-generation") !== GENERATION || record.bytes.length !== length) return null;
    const digest = [...new Uint8Array(await crypto.subtle.digest("SHA-256", record.bytes))].map(n => n.toString(16).padStart(2, "0")).join("");
    if (digest !== hash) return null;
    const row = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(record.bytes));
    if (row.example_id !== image.id || row.image_file !== image.filename || row.split !== image.id.replace(/_\d{5}$/, "") || typeof row.description !== "string" || !row.description.trim() || row.description.length > 16000) return null;
    const value = { row, md, metadataUrl, range, hash, at: Date.now() };
    if (CACHE.size >= 128) CACHE.delete(CACHE.keys().next().value);
    CACHE.set(key, value);
    return value;
  })();
  PENDING.set(key, promise);
  try { return await promise; } finally { PENDING.delete(key); }
}

export async function fromDocci(url) {
  const image = docciImage(url);
  if (!image) return null;
  const result = await source(image);
  if (!result || (image.generation && image.generation !== result.md.generation)) return null;
  const { row, md, metadataUrl, range, hash, at } = result;
  const resolved = `https://storage.googleapis.com/docci/thumbnails/${image.filename}?generation=${md.generation}`;
  return { caption: row.description, source: "DOCCI published human annotation", attribution: "Google LLC; Yasumasa Onoe et al., DOCCI, ECCV 2024",
    text_license: "CC BY 4.0", text_license_url: "https://creativecommons.org/licenses/by/4.0/", image_license: "CC BY 4.0",
    modification_notice: "Complete human-authored publisher description copied verbatim in caption and summary. The graded summary also identifies the source, copyright holder and licence; no source sentences rewritten or removed. Publisher thumbnail identified by exact filename and object generation; no new scene facts added.",
    source_coverage: "Exact official DOCCI thumbnail filenames in the 14,847-record public source index whose human descriptions agree with the separately fetched official viewer publication. Live object metadata must agree; unknown transforms, changed post-publication objects and different generations abstain. No arbitrary-image recognition.",
    resolved_image_url: resolved,
    sources: [{ url: "https://google.github.io/docci/", metadata_url: metadataUrl, description_source_url: DATA,
      viewer_source_url: "https://google.github.io/docci/web-data/docci_data.jsonlines", example_id: row.example_id,
      original_image_url: resolved, file_version_generation: md.generation, file_content_type: md.contentType,
      description_source_generation: GENERATION, source_byte_range: range, source_row_sha256: hash,
      creator: "Google LLC", raw_description: row.description }],
    source_retrieved_at: new Date(at).toISOString() };
}

// Bring genuine attribution into the existing graded field. Preserve full text.
export function docciSummary(caption) {
  return `Published caption (DOCCI; Google LLC; CC BY 4.0):\n${caption}\n\nSource: https://google.github.io/docci/`;
}
