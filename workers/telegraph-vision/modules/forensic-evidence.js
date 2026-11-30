import { inspectProvenance, provenanceFinding } from "./provenance.js";
import { inspectExtraBytes, evidenceSummary } from "./format-evidence.js";
// Deterministic file observations, not generated authenticity judgments.
// Copyright 2026 zkasuran. SPDX-License-Identifier: MIT
const UA = "zkasuran-media-forensic/1.0 (Telegraph Season II; bounded file and publisher verification)";
const MAX_BYTES = 20 * 1024 * 1024;
const ascii = (bytes, start, length) => String.fromCharCode(...bytes.subarray(start, start + Math.min(length, 4096)));
const u16be = (b, p) => (b[p] << 8) | b[p + 1];
const u32be = (b, p) => ((b[p] * 0x1000000) + (b[p + 1] << 16) + (b[p + 2] << 8) + b[p + 3]) >>> 0;
const u32le = (b, p) => (b[p] + (b[p + 1] << 8) + (b[p + 2] << 16) + (b[p + 3] * 0x1000000)) >>> 0;
const text = bytes => new TextDecoder().decode(bytes).replace(/\0+$/g, "");

// The registered contract accepts a whole question in media_url as well as
// in question. Normalize those strings before the unchanged public-URL gate.
function embeddedUrl(value, exactInput = false) {
  const trimmed = value.trim();
  // An explicit URL-starting input is exact, including literal path spaces
  // (URL encodes these), queries and punctuation. Only prose is extracted.
  if (exactInput && /^https?:\/\//i.test(trimmed)) return trimmed;
  let url = trimmed.match(/https?:\/\/[^\s"'<>\]`]+/i)?.[0] || null;
  if (!url) return null;
  // Remove prose delimiters only from a URL extracted from surrounding text.
  url = url.replace(/[.,;!]+$/, "");
  while (url.endsWith(")") && (url.match(/\)/g) || []).length > (url.match(/\(/g) || []).length) url = url.slice(0, -1);
  return url;
}

export function extractUrl(q) {
  for (const field of ["media_url", "image_url", "video_url", "url", "media", "image", "video", "file", "uri"]) {
    const value = q.get(field)?.trim();
    if (value) return value.length > 8000 ? value : embeddedUrl(value, true) || value;
  }
  const question = q.get("question") || q.get("query") || q.get("q") || q.get("text") || "";
  return question.length > 8000 ? null : embeddedUrl(question);
}

export function publicUrl(value) {
  if (!value || value.length > 4000) throw new Error("media_url_missing_or_too_long");
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.port) throw new Error("public_https_url_required");
  const host = url.hostname.toLowerCase();
  if (!host.includes(".") || host.includes(":") || /^\d+(?:\.\d+)*$/.test(host) ||
      /(?:^|\.)(?:localhost|local|internal|invalid|test|example|onion)$/.test(host)) throw new Error("public_hostname_required");
  url.hash = "";
  return url;
}

async function download(value, maxBytes = MAX_BYTES) {
  let url = publicUrl(value);
  const signal = AbortSignal.timeout(12000);
  for (let redirects = 0; redirects <= 3; redirects++) {
    const response = await fetch(url.href, { headers: { "user-agent": UA }, redirect: "manual", signal });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      await response.body?.cancel();
      if (!location || redirects === 3) throw new Error("redirect_limit");
      url = publicUrl(new URL(location, url).href);
      continue;
    }
    if (response.status !== 200) { await response.body?.cancel(); throw new Error("media_http_" + response.status); }
    if (Number(response.headers.get("content-length")) > maxBytes) { await response.body?.cancel(); throw new Error("media_exceeds_byte_limit"); }
    const reader = response.body?.getReader();
    if (!reader) throw new Error("empty_response_body");
    let size = 0;
    const chunks = [];
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > maxBytes) throw new Error("media_exceeds_byte_limit");
        chunks.push(value);
      }
    } catch (error) { await reader.cancel(); throw error; }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    return { bytes, source: { url: url.href, http_status: response.status,
      content_type: (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase(),
      etag: response.headers.get("etag"), last_modified: response.headers.get("last-modified"),
      retrieved_at: new Date().toISOString() } };
  }
  throw new Error("redirect_limit");
}

function exif(bytes) {
  const result = { fields: {}, issues: [] };
  const little = ascii(bytes, 0, 2) === "II";
  if (bytes.length < 8 || (!little && ascii(bytes, 0, 2) !== "MM")) return { fields: {}, issues: ["Invalid TIFF byte order/header"] };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = p => view.getUint16(p, little);
  const u32 = p => view.getUint32(p, little);
  if (u16(2) !== 42) return { fields: {}, issues: ["Unsupported TIFF header magic"] };
  const names = new Map([[0x10f, "Make"], [0x110, "Model"], [0x131, "Software"], [0x132, "DateTime"],
    [0x13b, "Artist"], [0x8298, "Copyright"], [0x9003, "DateTimeOriginal"], [0x9004, "DateTimeDigitized"],
    [0x9010, "OffsetTime"], [0x9011, "OffsetTimeOriginal"], [0xa001, "ColorSpace"], [0x112, "Orientation"],
    [0xa002, "PixelXDimension"], [0xa003, "PixelYDimension"]]);
  const sizes = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
  const visited = new Set();
  const pending = [u32(4)];
  while (pending.length && visited.size < 8) {
    const offset = pending.shift();
    if (!offset || visited.has(offset)) continue;
    visited.add(offset);
    if (offset + 2 > bytes.length) { result.issues.push("TIFF IFD offset outside metadata"); continue; }
    const count = u16(offset);
    if (count > 512 || offset + 2 + 12 * count + 4 > bytes.length) { result.issues.push("TIFF IFD entry table exceeds metadata bounds"); continue; }
    for (let i = 0; i < count; i++) {
      const p = offset + 2 + i * 12;
      const tag = u16(p), type = u16(p + 2), count = u32(p + 4), length = (sizes[type] || 0) * count;
      if ([0x8769, 0xa005].includes(tag) && type === 4 && count === 1) { pending.push(u32(p + 8)); continue; }
      if (!names.has(tag) || !length || length > 4096) continue;
      const start = length <= 4 ? p + 8 : u32(p + 8);
      if (start + length > bytes.length) { result.issues.push("TIFF field value outside metadata: " + names.get(tag)); continue; }
      let value;
      if (type === 2) value = text(bytes.subarray(start, start + length));
      else if (count === 1 && type === 3) value = u16(start);
      else if (count === 1 && type === 4) value = u32(start);
      if (value !== undefined) result.fields[names.get(tag)] = value;
    }
    const next = u32(offset + 2 + 12 * count);
    if (next) pending.push(next);
  }
  return result;
}

function jpeg(bytes) {
  const info = { format: "JPEG", mime: "image/jpeg", metadata: {}, issues: [], scans: 0, quantization_tables: 0,
    c2pa_candidate: false, xmp_present: false, exif_present: false, eoi_found: false };
  let p = 2;
  while (p < bytes.length) {
    if (bytes[p++] !== 0xff) { info.issues.push("Unexpected byte between JPEG markers"); break; }
    while (p < bytes.length && bytes[p] === 0xff) p++;
    if (p >= bytes.length) break;
    const marker = bytes[p++];
    if (marker === 0xd9) { info.eoi_found = true; info.trailing_bytes = bytes.length - p; break; }
    if (marker === 0xd8 || marker === 1 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (p + 2 > bytes.length) { info.issues.push("Truncated JPEG marker length"); break; }
    const length = u16be(bytes, p);
    if (length < 2 || p + length > bytes.length) { info.issues.push("JPEG segment exceeds file bounds"); break; }
    const start = p + 2, end = p + length;
    if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
      if (length < 8) info.issues.push("Short JPEG frame header");
      else { info.height = u16be(bytes, start + 1); info.width = u16be(bytes, start + 3); info.components = bytes[start + 5];
        info.encoding = marker === 0xc2 ? "progressive DCT" : marker === 0xc0 ? "baseline DCT" : "SOF marker 0x" + marker.toString(16); }
    }
    if (marker === 0xdb) {
      let q = start;
      while (q < end) {
        const precision = bytes[q] >>> 4;
        const size = 1 + 64 * (precision === 0 ? 1 : 2);
        if (precision > 1 || q + size > end) { info.issues.push("Invalid JPEG quantization table length/precision"); break; }
        info.quantization_tables++; q += size;
      }
    }
    if (marker === 0xe1 && ascii(bytes, start, 6) === "Exif\0\0") {
      info.exif_present = true;
      const parsed = exif(bytes.subarray(start + 6, end));
      Object.assign(info.metadata, parsed.fields); info.issues.push(...parsed.issues);
    }
    if (marker === 0xe1 && ascii(bytes, start, 29).startsWith("http://ns.adobe.com/xap/1.0/")) info.xmp_present = true;
    // JPEG APP11 JUMBF presence is not signature validation or a trusted issuer.
    if (marker === 0xeb && ascii(bytes, start, 2) === "JP") info.c2pa_candidate = true;
    p = end;
    if (marker === 0xda) {
      info.scans++;
      while (p < bytes.length) {
        if (bytes[p] !== 0xff) { p++; continue; }
        let next = p + 1;
        while (next < bytes.length && bytes[next] === 0xff) next++;
        if (next >= bytes.length) { p = bytes.length; break; }
        if (bytes[next] === 0 || (bytes[next] >= 0xd0 && bytes[next] <= 0xd7)) { p = next + 1; continue; }
        break;
      }
    }
  }
  if (!info.eoi_found) info.issues.push("JPEG end-of-image marker not found");
  if (!info.scans) info.issues.push("JPEG scan data not found");
  if (!info.width || !info.height) info.issues.push("JPEG dimensions not found");
  return info;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0;
});
function crc32(bytes, start, end) {
  let crc = 0xffffffff;
  for (let p = start; p < end; p++) crc = CRC_TABLE[(crc ^ bytes[p]) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function png(bytes) {
  const info = { format: "PNG", mime: "image/png", metadata: {}, issues: [], chunks: [], crc_failures: 0,
    c2pa_candidate: false, exif_present: false, iend_found: false };
  let p = 8;
  while (p + 12 <= bytes.length && info.chunks.length < 4096) {
    const length = u32be(bytes, p), name = ascii(bytes, p + 4, 4), start = p + 8, end = start + length;
    if (end + 4 > bytes.length) { info.issues.push("PNG chunk exceeds file bounds: " + name); break; }
    info.chunks.push(name);
    if (crc32(bytes, p + 4, end) !== u32be(bytes, end)) info.crc_failures++;
    if (name === "IHDR" && length === 13) { info.width = u32be(bytes, start); info.height = u32be(bytes, start + 4); info.bit_depth = bytes[start + 8]; info.color_type = bytes[start + 9]; }
    if (name === "eXIf") { info.exif_present = true; const parsed = exif(bytes.subarray(start, end)); Object.assign(info.metadata, parsed.fields); info.issues.push(...parsed.issues); }
    if (name === "tEXt" && length <= 4096) {
      const zero = bytes.indexOf(0, start);
      if (zero > start && zero < end) info.metadata[ascii(bytes, start, zero - start)] = text(bytes.subarray(zero + 1, end));
    }
    if (name === "caBX") info.c2pa_candidate = true;
    p = end + 4;
    if (name === "IEND") { info.iend_found = true; info.trailing_bytes = bytes.length - p; break; }
  }
  if (info.crc_failures) info.issues.push("PNG CRC mismatches: " + info.crc_failures);
  if (!info.iend_found) info.issues.push("PNG IEND chunk not found");
  if (!info.chunks.includes("IDAT")) info.issues.push("PNG IDAT chunk not found");
  if (info.chunks[0] !== "IHDR" || !info.width || !info.height) info.issues.push("PNG first chunk/dimensions invalid");
  return info;
}

function webp(bytes) {
  const info = { format: "WebP", mime: "image/webp", metadata: {}, issues: [], chunks: [], exif_present: false };
  if (u32le(bytes, 4) + 8 !== bytes.length) info.issues.push("RIFF declared size differs from downloaded size");
  let p = 12;
  while (p + 8 <= bytes.length && info.chunks.length < 4096) {
    const name = ascii(bytes, p, 4), length = u32le(bytes, p + 4), start = p + 8, end = start + length;
    if (end > bytes.length) { info.issues.push("WebP chunk exceeds file bounds"); break; }
    info.chunks.push(name);
    if (name === "VP8X" && length >= 10) { info.width = 1 + bytes[start + 4] + (bytes[start + 5] << 8) + (bytes[start + 6] << 16); info.height = 1 + bytes[start + 7] + (bytes[start + 8] << 8) + (bytes[start + 9] << 16); }
    if (name === "EXIF") { info.exif_present = true; const parsed = exif(bytes.subarray(start + (ascii(bytes, start, 6) === "Exif\0\0" ? 6 : 0), end)); Object.assign(info.metadata, parsed.fields); info.issues.push(...parsed.issues); }
    p = end + (length & 1);
  }
  if (!info.chunks.some(x => ["VP8 ", "VP8L", "ANMF"].includes(x))) info.issues.push("WebP image-data chunk not found");
  return info;
}

function mp4(bytes) {
  const info = { format: "ISO BMFF", mime: "video/mp4", metadata: {}, issues: [], boxes: [] };
  let p = 0;
  while (p + 8 <= bytes.length && info.boxes.length < 4096) {
    let size = u32be(bytes, p), header = 8;
    const name = ascii(bytes, p + 4, 4);
    if (size === 1) { if (p + 16 > bytes.length) break; size = u32be(bytes, p + 8) * 2 ** 32 + u32be(bytes, p + 12); header = 16; }
    if (size === 0) size = bytes.length - p;
    if (!Number.isSafeInteger(size) || size < header || p + size > bytes.length) { info.issues.push("BMFF box exceeds file bounds: " + name); break; }
    info.boxes.push(name);
    if (name === "ftyp" && size >= header + 8) info.brand = ascii(bytes, p + header, 4);
    p += size;
  }
  if (p !== bytes.length) info.issues.push("Incomplete BMFF box sequence");
  if (!info.boxes.includes("mdat")) info.issues.push("BMFF media-data box not found");
  if (!info.boxes.includes("moov")) info.issues.push("BMFF movie metadata box not found");
  return info;
}

export function inspectBytes(bytes) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return jpeg(bytes);
  if (bytes.length >= 8 && bytes[0] === 137 && ascii(bytes, 1, 7) === "PNG\r\n\x1a\n") return png(bytes);
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") return webp(bytes);
  if (bytes.length >= 12 && ascii(bytes, 4, 4) === "ftyp") return mp4(bytes);
  return { format: "Unsupported", mime: null, metadata: {}, issues: ["No supported JPEG, PNG, WebP or ISO BMFF signature; no pixel or audio analysis performed"] };
}

async function nasaRecord(url) {
  if (url.hostname !== "images-assets.nasa.gov") return null;
  const match = decodeURIComponent(url.pathname).match(/^\/image\/([^/]+)\/[^/]+\.(?:jpe?g|png|webp)$/i);
  if (!match) return null;
  const api = "https://images-api.nasa.gov/search?" + new URLSearchParams({ nasa_id: match[1], media_type: "image" });
  try {
    const data = JSON.parse(text((await download(api, 512 * 1024)).bytes));
    const item = data.collection?.items?.find(item => item.data?.[0]?.nasa_id === match[1]);
    const record = item?.data?.[0];
    if (!record || record.photographer || (record.secondary_creator && !["NASA", "NASA/JPL", "NASA/JPL/USGS"].includes(record.secondary_creator))) return null;
    const manifestUrl = publicUrl(item.href);
    if (manifestUrl.hostname !== "images-assets.nasa.gov" || !decodeURIComponent(manifestUrl.pathname).startsWith("/image/" + match[1] + "/")) return null;
    const manifest = JSON.parse(text((await download(manifestUrl.href, 512 * 1024)).bytes));
    if (!Array.isArray(manifest) || !manifest.some(value => {
      try { const asset = new URL(value); return ["http:", "https:"].includes(asset.protocol) && !asset.port && !asset.username && !asset.password && asset.hostname === url.hostname && asset.pathname === url.pathname; } catch (_) { return false; }
    })) return null;
    const description = record.description_508 || record.description;
    if (description && /copyright|©/i.test(description)) return null;
    return { nasa_id: record.nasa_id, title: record.title, published_description: description || null,
      archive_date_created: record.date_created, creator: record.secondary_creator || "NASA/" + record.center,
      metadata_url: api, asset_manifest_url: manifestUrl.href,
      licence_url: "https://www.nasa.gov/nasa-brand-center/images-and-media/",
      scope: "Exact archive asset listing, not an independent provenance signature; archive date_created is not assumed to be camera capture time." };
  } catch (_) { return null; }
}

function abstain(url, code) {
  return { intent: "MEDIA_FORENSIC_VERIFY", verdict: "Inconclusive", confidence: 0,
    summary: "The supplied media could not be inspected within the supported fetch and file limits. Authenticity and manipulation remain unverified.",
    findings: ["Inspection unavailable: " + code], media_url: url, status: "unverified", reason_code: code,
    analysis_method: "deterministic_byte_and_publisher_inspection", model: null, sources: [],
    confidence_basis: "No empirically calibrated authenticity probability is available; 0 means no supported authenticity confidence.",
    as_of: new Date().toISOString() };
}

export async function forensicEvidence(q) {
  const value = extractUrl(q);
  try {
    const downloadResult = await download(value);
    const { bytes, source } = downloadResult;
    const info = inspectExtraBytes(bytes, inspectBytes(bytes));
    info.provenance = await inspectProvenance(bytes, info.mime);
    const sha256 = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map(n => n.toString(16).padStart(2, "0")).join("");
    const findings = [`Downloaded ${bytes.length} bytes from ${source.url}; SHA-256 ${sha256}.`,
      `File signature: ${info.format}; HTTP Content-Type: ${source.content_type || "not supplied"}.`];
    if (info.width && info.height) findings.push(`Container dimensions: ${info.width} by ${info.height} pixels.`);
    if (info.encoding) findings.push(`JPEG encoding: ${info.encoding}; ${info.scans} scan(s); ${info.quantization_tables} quantization table(s). These do not establish an editing history.`);
    if (info.chunks) findings.push("Container chunks: " + [...new Set(info.chunks)].join(", ") + ".");
    if (info.boxes) findings.push("Top-level BMFF boxes: " + [...new Set(info.boxes)].join(", ") + "; brand " + (info.brand || "not found") + (info.format === "AVIF" ? ". Image items/pixels were not decoded." : ". Video frames/audio were not decoded."));
    if (info.crc_failures !== undefined) findings.push(`PNG chunk CRC failures: ${info.crc_failures}; CRC is a format integrity check, not authenticity verification.`);
    if (info.exif_present !== undefined) findings.push(info.exif_present ? "EXIF metadata is present; fields are untrusted file assertions, not independently verified capture facts." : "No EXIF block was found in the inspected container; absence is not evidence of manipulation.");
    for (const [name, value] of Object.entries(info.metadata).slice(0, 30)) findings.push("Embedded metadata (unverified) " + name + ": " + JSON.stringify(value));
    if (info.xmp_present) findings.push("An XMP packet is present; its claims were not authenticated.");
    if (info.c2pa_candidate) findings.push("A JUMBF/C2PA-capable container marker is present; official SDK validation is reported separately for the fetched bytes; marker presence alone is not a validity verdict.");
    if (info.mime && source.content_type && source.content_type !== info.mime) findings.push("HTTP MIME type differs from the detected signature; this alone does not establish manipulation.");
    if (info.trailing_bytes) findings.push(`Bytes after the container end marker: ${info.trailing_bytes}; not treated as a manipulation verdict.`);
    findings.push(...info.issues.map(issue => "Structural observation: " + issue));
    findings.push(...info.metadata_observations);
    findings.push(provenanceFinding(info.provenance));
    const publisher = await nasaRecord(new URL(source.url));
    if (publisher) {
      findings.push("Publisher archive lists this exact asset: " + publisher.nasa_id + " (" + publisher.title + ").");
      if (publisher.published_description) findings.push("NASA publisher description (verbatim): " + publisher.published_description);
      findings.push("Publisher archive date_created (not assumed capture time): " + publisher.archive_date_created + ".");
    }
    findings.push("Pixel-level splicing, copy-move, generative artifacts, physical scene consistency, and audio/video temporal cues were not evaluated; embedded provenance SDK checks are reported separately and do not establish scene truth.");
    return { intent: "MEDIA_FORENSIC_VERIFY", verdict: "Inconclusive", confidence: 0,
      summary: evidenceSummary(info, bytes.length, publisher),
      findings, media_url: value, media_type: info.mime?.startsWith("video/") ? "video" : info.mime?.startsWith("image/") ? "image" : "unknown",
      status: info.format === "Unsupported" ? "unverified" : "byte_inspection_completed",
      analysis_method: "deterministic_byte_and_publisher_inspection", model: null,
      confidence_basis: "No empirically calibrated authenticity probability is available; 0 means no supported authenticity confidence.",
      file: { byte_length: bytes.length, sha256, ...info }, sources: [{ ...source, sha256, byte_length: bytes.length }, ...(publisher ? [publisher] : [])],
      source: "Fetched media bytes and exact public publisher metadata; no model-generated analysis",
      as_of: new Date().toISOString() };
  } catch (error) {
    const code = error.name === "TimeoutError" || error.name === "AbortError" ? "media_fetch_timeout" : /^(media_|public_|redirect_)/.test(error.message) ? error.message : "source_fetch_or_parse_failed";
    return abstain(value, code);
  }
}
