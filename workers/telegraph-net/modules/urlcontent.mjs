// Bounded literal content observations. No executable content, inferred labels or model.
import { isEicar, looksZip, inspectZip } from "./zipcheck.mjs";
import { htmlDestinations } from "./urlhtml.mjs";
import { html5Entities } from "./entities.mjs";
import { parseRefresh } from "./refresh.mjs";
const LIMIT = 65536;
const EICAR_DOCS = "https://www.eicar.org/download-anti-malware-testfile/";
const DOWNLOAD_TYPES = new Set([
  "application/pdf", "application/wasm", "application/octet-stream",
  "application/x-msdownload", "application/vnd.microsoft.portable-executable",
  "application/x-executable", "application/x-sharedlib", "application/x-mach-binary",
  "application/gzip", "application/x-gzip", "application/x-bzip2", "application/x-xz",
  "application/x-7z-compressed", "application/vnd.rar", "application/x-rar-compressed",
  "application/x-tar", "application/java-archive"
]);

function downloadObservation(response, bytes) {
  const contentType = response.headers.get("content-type");
  const mime = (contentType || "").split(";", 1)[0].trim().toLowerCase();
  const disposition = response.headers.get("content-disposition");
  const starts = signature => signature.every((value, index) => bytes[index] === value);
  // Magic bytes identify a format only. They do not identify malicious content.
  const format = starts([0x25, 0x50, 0x44, 0x46, 0x2d]) ? "PDF" :
    starts([0x00, 0x61, 0x73, 0x6d]) ? "WebAssembly" :
    starts([0x7f, 0x45, 0x4c, 0x46]) ? "ELF" :
    starts([0x4d, 0x5a]) ? "DOS/PE header" :
    starts([0x1f, 0x8b]) ? "gzip" :
    starts([0x42, 0x5a, 0x68]) ? "bzip2" :
    starts([0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00]) ? "xz" :
    starts([0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]) ? "7z" :
    starts([0x52, 0x61, 0x72, 0x21, 0x1a, 0x07]) ? "RAR" : null;
  if (!format && !DOWNLOAD_TYPES.has(mime) && !/^\s*attachment(?:\s*;|\s*$)/i.test(disposition || "")) return null;
  return { content_type: contentType, content_disposition: disposition, magic_format: format,
    scope: "Observed download header/format only; no general document, executable or archive malware analysis" };
}

function decode(value, attribute = false) {
  return value.replace(/&(#x[0-9a-f]+;?|#\d+;?|[a-z][a-z0-9]*;?)/gi, (whole, key) => {
    if (key[0] === "#") {
      const hex = /^#x/i.test(key), cp = parseInt(key.slice(hex ? 2 : 1), hex ? 16 : 10);
      return cp > 0 && cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff) ? String.fromCodePoint(cp) : "\ufffd";
    }
    // Attribute references without a semicolon followed by alphanumeric/= are ambiguous.
    if (attribute && !key.endsWith(";")) return whole;
    return html5Entities[key] ?? whole;
  });
}

export async function inspectContent(response, url) {
  const at = new Date().toISOString(), reader = response.body?.getReader();
  if (!reader) return { url, fetched_at: at, result: "unavailable", bytes_checked: 0, complete: false, refresh: null, references: [] };
  const chunks = []; let size = 0, complete = false;
  try {
    while (size <= LIMIT) {
      const next = await reader.read();
      if (next.done) { complete = true; break; }
      const n = Math.min(next.value.length, LIMIT + 1 - size);
      chunks.push(next.value.slice(0, n)); size += n;
      if (size > LIMIT) break;
    }
  } finally { if (!complete) await reader.cancel().catch(() => {}); reader.releaseLock(); }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const c of chunks) { bytes.set(c, offset); offset += c.length; }
  const text = new TextDecoder().decode(bytes.slice(0, LIMIT));
  // The published signature is a complete 68–128-byte file, not a phrase in a page.
  const eicar = complete && isEicar(bytes);
  const out = { url, fetched_at: at, result: eicar ? "antivirus_test_signature" : "no_test_signature",
    bytes_checked: Math.min(size, LIMIT), complete, limit_bytes: LIMIT, refresh: parseRefresh(response.headers.get("refresh"), url, url, "HTTP Refresh header"), references: [],
    sha256_checked_prefix: [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice(0, LIMIT)))].map(x => x.toString(16).padStart(2, "0")).join("") };
  if (eicar) { out.signature_source = EICAR_DOCS; out.actual_malware = false; return out; }
  if (looksZip(bytes) || /^(?:application\/(?:zip|x-zip-compressed))(?:;|$)/i.test(response.headers.get("content-type") || "")) {
    out.archive = await inspectZip(bytes, complete);
    out.result = out.archive.result === "antivirus_test_signature" ? "antivirus_test_signature" : "archive_unassessed";
    if (out.result === "antivirus_test_signature") { out.signature_source = EICAR_DOCS; out.actual_malware = false; }
    return out; // No-test-signature is not a general archive safety verdict.
  }
  const download = downloadObservation(response, bytes);
  if (download) {
    out.result = "download_unassessed";
    out.download = download;
    return out; // No EICAR match is not a general document/download safety scan.
  }
  if (!/^(?:text\/html|application\/xhtml\+xml)(?:;|$)/i.test(response.headers.get("content-type") || "")) return out;
  // Read network declarations independently of text visibility. Hidden frames
  // still load; scripts/templates are excluded and srcdoc inspection is bounded.
  const html = htmlDestinations(text, url, decode);
  out.refresh ||= html.refresh;
  out.references = html.references;
  if (html.inline_documents.length) out.inline_documents = html.inline_documents;
  if (html.declarations_limited) out.declarations_limited = true;
  return out;
}
