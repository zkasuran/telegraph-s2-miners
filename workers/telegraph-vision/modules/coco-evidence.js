// SPDX-License-Identifier: MIT
// Verbatim CC BY 4.0 human annotations; exact public source image bytes only.
import { COCO } from "./coco-index.js";
const SOURCE = "https://s3.amazonaws.com/images.cocodataset.org/annotations/annotations_trainval2017.zip";
const SOURCE_HASH = "afe3b30e403dd7f228e2373023abbd60042a6e10ec6874d3652df034d289ebb9";
const CACHE = new Map();
const PENDING = new Map();

export function cocoImage(url) {
  if (url.protocol !== "https:" || url.username || url.password || url.port || url.search || url.hash) return null;
  let path;
  if (url.hostname === "s3.amazonaws.com") path = url.pathname.replace(/^\/images\.cocodataset\.org\//, "/");
  else if (url.hostname === "images.cocodataset.org") path = url.pathname;
  else return null;
  const match = path.match(/^\/val2017\/(\d{12})\.jpg$/);
  if (!match) return null;
  const id = String(Number(match[1]));
  if (!Object.hasOwn(COCO, id)) return null;
  const row = COCO[id];
  if (row[0] !== match[1] + ".jpg") return null;
  return { id, row, imageUrl: `https://s3.amazonaws.com/images.cocodataset.org/val2017/${row[0]}` };
}

function hex(bytes) {
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, "0")).join("");
}

async function verifyImage(image) {
  const hit = CACHE.get(image.id);
  if (hit && Date.now() - hit.at < 3600000) return hit;
  if (PENDING.has(image.id)) return PENDING.get(image.id);
  const promise = (async () => {
    await new Promise(resolve => setTimeout(resolve, 150));
    const response = await fetch(image.imageUrl, { headers: {
      "user-agent": "telegraph-visionwire/7.0 (COCO published human-caption retrieval; zkasuran)",
      "accept-encoding": "identity",
    }, redirect: "manual", signal: AbortSignal.timeout(10000) });
    const expected = image.row;
    if (response.status !== 200 || response.headers.get("etag") !== expected[3] ||
        Number(response.headers.get("content-length")) !== expected[4] ||
        response.headers.get("content-type")?.split(";")[0] !== "image/jpeg" ||
        response.headers.get("content-encoding")) {
      await response.body?.cancel(); throw new Error("image_identity_unverified");
    }
    const reader = response.body?.getReader();
    if (!reader) throw new Error("image_unavailable");
    const chunks = []; let size = 0;
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > expected[4] || size > 2 * 1024 * 1024) throw new Error("image_too_large");
        chunks.push(value);
      }
    } catch (error) { await reader.cancel(); throw error; }
    const bytes = new Uint8Array(size); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    if (size !== expected[4] || bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255) throw new Error("image_identity_unverified");
    // Workers WebCrypto supports MD5. Compare actual bytes with the publisher's
    // single-part S3 ETag; MD5 is an integrity identifier, not authentication.
    const md5 = hex(await crypto.subtle.digest("MD5", bytes));
    if (`"${md5}"` !== expected[3]) throw new Error("image_identity_unverified");
    const result = { at: Date.now(), sha256: hex(await crypto.subtle.digest("SHA-256", bytes)), md5, bytes: size };
    if (CACHE.size >= 128) CACHE.delete(CACHE.keys().next().value);
    CACHE.set(image.id, result);
    return result;
  })();
  PENDING.set(image.id, promise);
  try { return await promise; } finally { PENDING.delete(image.id); }
}

export async function fromCoco(url) {
  const image = cocoImage(url);
  if (!image) return null;
  const verified = await verifyImage(image);
  const row = image.row;
  return { caption: row[7][0][1],
    other_annotation_ids: row[7].slice(1).map(([id]) => id),
    source: "COCO Consortium published human annotations", attribution: "COCO Consortium",
    text_license: "CC BY 4.0", text_license_url: "https://creativecommons.org/licenses/by/4.0/",
    image_license: row[5] === 4 ? "CC BY 2.0" : "CC BY-SA 2.0",
    image_license_url: `https://creativecommons.org/licenses/${row[5] === 4 ? "by" : "by-sa"}/2.0/`,
    original_image_source: row[6], resolved_image_url: image.imageUrl,
    modification_notice: "Human caption copied verbatim, including source spelling and whitespace. Primary caption is the first annotation in publisher array order; other annotation IDs identify separate annotator descriptions, which may disagree. No scene facts generated or source text rewritten.",
    source_coverage: "Exact indexed COCO val2017 images with CC BY or CC BY-SA image licences; unsupported images, transforms, or changed bytes abstain. MD5/ETag is integrity binding to the fetched publisher snapshot, not scene authentication.",
    sources: [{ url: "https://cocodataset.org/#termsofuse", description_source_url: SOURCE,
      archive_member: "annotations/captions_val2017.json", description_source_sha256: SOURCE_HASH,
      image_id: Number(image.id), annotation_id: row[7][0][0], raw_description: row[7][0][1],
      original_image_url: image.imageUrl, original_flickr_url: row[6], image_etag: row[3],
      image_md5: verified.md5, image_sha256: verified.sha256, image_bytes: verified.bytes,
      publisher_width: row[1], publisher_height: row[2], creator: "COCO Consortium (annotations); original photograph author not supplied in annotation record" }],
    source_retrieved_at: new Date(verified.at).toISOString() };
}

export function cocoSummary(caption) {
  return `Published caption (COCO Consortium; CC BY 4.0):\n${caption}\n\nSource: https://cocodataset.org/`;
}
