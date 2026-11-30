// PKWARE APPNOTE 4.3/4.4: bounded ZIP member inspection, never file extraction.
// Names are reported as data only; no path, extension or hostname determines a match.
import { EICAR } from "./eicar-signature.mjs";
const LIMIT = 65536, ENTRIES = 16, DEPTH = 2;
const sha256 = async bytes => [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map(b => b.toString(16).padStart(2, "0")).join("");
export function isEicar(bytes) {
  return bytes.length >= 68 && bytes.length <= 128 &&
    [...EICAR].every((c, i) => bytes[i] === c.charCodeAt(0)) &&
    [...bytes.slice(68)].every(c => [32, 9, 10, 13, 26].includes(c));
}
export function looksZip(bytes) {
  return bytes.length >= 4 && bytes[0] === 80 && bytes[1] === 75 &&
    ((bytes[2] === 3 && bytes[3] === 4) || (bytes[2] === 5 && bytes[3] === 6));
}
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
async function inflate(bytes, expected) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const reader = stream.getReader(), chunks = []; let size = 0, done = false;
  try {
    for (;;) {
      const next = await reader.read();
      if (next.done) { done = true; break; }
      size += next.value.length;
      if (size > expected || size > LIMIT) throw new Error("Expanded member exceeds bounded declared size");
      chunks.push(next.value);
    }
  } finally {
    if (!done) await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  const result = new Uint8Array(size); let offset = 0;
  for (const c of chunks) { result.set(c, offset); offset += c.length; }
  return result;
}

export async function inspectZip(bytes, complete, budget = { bytes: LIMIT, entries: ENTRIES }, depth = 1) {
  const out = { format: "ZIP", result: "unassessed", complete: false, depth,
    limits: { archive_bytes: LIMIT, expanded_bytes_total: LIMIT, entries_total: ENTRIES, nesting_depth: DEPTH },
    members: [], matches: [] };
  try {
    if (!complete || bytes.length > LIMIT) throw new Error("Archive is incomplete or exceeds 64 KiB");
    if (depth > DEPTH) throw new Error("Archive nesting limit reached");
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const u16 = at => view.getUint16(at, true), u32 = at => view.getUint32(at, true);
    let end = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
      if (u32(i) === 0x06054b50 && i + 22 + u16(i + 20) === bytes.length) { end = i; break; }
    }
    if (end < 0) throw new Error("ZIP end record not found");
    const count = u16(end + 10), directorySize = u32(end + 12), directory = u32(end + 16);
    if (u16(end + 4) || u16(end + 6) || u16(end + 8) !== count || directory + directorySize !== end)
      throw new Error("Split, ZIP64 or inconsistent ZIP directory");
    if (count > budget.entries) throw new Error("Archive entry limit reached");
    let pos = directory; const ranges = [];
    for (let i = 0; i < count; i++) {
      if (budget.entries <= 0) throw new Error("Archive entry limit reached");
      if (pos + 46 > end || u32(pos) !== 0x02014b50) throw new Error("Invalid ZIP directory entry");
      const flags = u16(pos + 8), method = u16(pos + 10), crc = u32(pos + 16);
      const compressed = u32(pos + 20), expanded = u32(pos + 24), nameSize = u16(pos + 28);
      const local = u32(pos + 42), next = pos + 46 + nameSize + u16(pos + 30) + u16(pos + 32);
      if (next > end || u16(pos + 34)) throw new Error("Invalid or split ZIP entry");
      if ((flags & ~0x080e) || (method !== 8 && (flags & 6)) || ![0, 8].includes(method))
        throw new Error("Encrypted or unsupported ZIP member");
      if (expanded > budget.bytes) throw new Error("Archive expansion budget reached");
      if (local + 30 > directory || u32(local) !== 0x04034b50 || u16(local + 6) !== flags || u16(local + 8) !== method)
        throw new Error("Inconsistent ZIP local header");
      const localNameSize = u16(local + 26), dataStart = local + 30 + localNameSize + u16(local + 28);
      const dataEnd = dataStart + compressed;
      if (localNameSize !== nameSize || dataEnd > directory || dataStart > directory ||
          !bytes.subarray(pos + 46, pos + 46 + nameSize).every((b, j) => b === bytes[local + 30 + j]) ||
          ranges.some(([a, b]) => local < b && dataEnd > a)) throw new Error("Invalid or overlapping ZIP member");
      if (!(flags & 8) && (u32(local + 14) !== crc || u32(local + 18) !== compressed || u32(local + 22) !== expanded))
        throw new Error("ZIP local size or checksum disagreement");
      ranges.push([local, dataEnd]); budget.entries--; budget.bytes -= expanded;
      const packed = bytes.subarray(dataStart, dataEnd);
      const content = method === 0 ? packed : await inflate(packed, expanded);
      if (content.length !== expanded || crc32(content) !== crc) throw new Error("ZIP member size or CRC-32 mismatch");
      const member = { name: new TextDecoder().decode(bytes.subarray(pos + 46, pos + 46 + nameSize)),
        compression_method: method, bytes_checked: expanded, sha256: await sha256(content),
        result: isEicar(content) ? "antivirus_test_signature" : "no_test_signature" };
      out.members.push(member);
      if (isEicar(content)) out.matches.push({ member: member.name, sha256: member.sha256, bytes_checked: expanded });
      else if (looksZip(content)) {
        member.archive = await inspectZip(content, true, budget, depth + 1);
        for (const match of member.archive.matches) out.matches.push({ ...match, container: member.name });
        if (!member.archive.complete) throw new Error(member.archive.detail || "Nested archive unassessed");
      }
      pos = next;
    }
    if (pos !== end) throw new Error("ZIP directory length mismatch");
    out.complete = true;
    out.result = out.matches.length ? "antivirus_test_signature" : "no_test_signature";
  } catch (error) {
    out.detail = String(error.message).slice(0, 160);
    // A verified member remains positive evidence even if a later member fails.
    if (out.matches.length) out.result = "antivirus_test_signature";
  }
  return out;
}
