// Copyright 2026 zkasuran. SPDX-License-Identifier: MIT
// Bounded, deterministic additions to the captured production byte reader.
import { provenanceOverview } from "./provenance.js";
const ascii = (b, p, n) => String.fromCharCode(...b.subarray(p, p + Math.min(n, 256)));
const u16 = (b, p) => b[p] * 256 + b[p + 1];
const u32 = (b, p) => b[p] * 2 ** 24 + b[p + 1] * 65536 + b[p + 2] * 256 + b[p + 3];
const le32 = (b, p) => b[p] + b[p + 1] * 256 + b[p + 2] * 65536 + b[p + 3] * 2 ** 24;

function boxes(bytes, start, end) {
  const result = [];
  for (let p = start; p < end;) {
    if (result.length >= 4096 || p + 8 > end) throw new Error("Incomplete or excessive BMFF box sequence");
    let size = u32(bytes, p), header = 8;
    if (size === 1) {
      if (p + 16 > end) throw new Error("Truncated extended BMFF box header");
      size = u32(bytes, p + 8) * 2 ** 32 + u32(bytes, p + 12); header = 16;
    }
    if (size === 0) size = end - p;
    if (!Number.isSafeInteger(size) || size < header || p + size > end) throw new Error("BMFF box exceeds container bounds");
    result.push({ name: ascii(bytes, p + 4, 4), start: p + header, end: p + size });
    p += size;
  }
  return result;
}

function avif(bytes, info) {
  const top = boxes(bytes, 0, bytes.length);
  const ftyp = top.find(box => box.name === "ftyp");
  if (!ftyp || ftyp.end - ftyp.start < 8 || (ftyp.end - ftyp.start) % 4) return info;
  const brands = [ascii(bytes, ftyp.start, 4)];
  for (let p = ftyp.start + 8; p + 4 <= ftyp.end; p += 4) brands.push(ascii(bytes, p, 4));
  if (!brands.includes("avif") && !brands.includes("avis")) return info;
  info.format = "AVIF"; info.mime = "image/avif"; info.brands = brands;
  info.issues = info.issues.filter(issue => !["BMFF movie metadata box not found", "BMFF media-data box not found"].includes(issue));
  info.metadata_observations.push("AVIF image container identified by ftyp brands; movie moov boxes are not required for this format; image-item offsets, pixels, frames and embedded item metadata were not decoded.");
  const meta = top.filter(box => box.name === "meta");
  if (meta.length !== 1 || meta[0].end - meta[0].start < 4 || bytes[meta[0].start] !== 0) {
    info.issues.push("AVIF primary-item metadata absent, ambiguous or unsupported"); return info;
  }
  const children = boxes(bytes, meta[0].start + 4, meta[0].end);
  const pitms = children.filter(box => box.name === "pitm");
  const iprps = children.filter(box => box.name === "iprp");
  if (pitms.length !== 1 || iprps.length !== 1) {
    info.metadata_observations.push("AVIF primary-item spatial property association unavailable; dimensions not inferred from another item."); return info;
  }
  const pitm = pitms[0], version = bytes[pitm.start];
  if (![0, 1].includes(version) || pitm.end - pitm.start < (version === 0 ? 6 : 8)) throw new Error("Unsupported or short AVIF pitm");
  const primary = version === 0 ? u16(bytes, pitm.start + 4) : u32(bytes, pitm.start + 4);
  const iprp = boxes(bytes, iprps[0].start, iprps[0].end);
  const ipcos = iprp.filter(box => box.name === "ipco");
  if (ipcos.length !== 1) return info;
  const properties = boxes(bytes, ipcos[0].start, ipcos[0].end);
  const associations = [];
  for (const ipma of iprp.filter(box => box.name === "ipma")) {
    if (ipma.end - ipma.start < 8 || ![0, 1].includes(bytes[ipma.start])) throw new Error("Unsupported or short AVIF ipma");
    const version = bytes[ipma.start], flags = u32(bytes, ipma.start) & 0xffffff;
    if (flags & ~1) throw new Error("Unsupported AVIF ipma flags");
    const count = u32(bytes, ipma.start + 4), idSize = version === 0 ? 2 : 4, indexSize = flags & 1 ? 2 : 1;
    if (count > 4096) throw new Error("Excessive AVIF item associations");
    let p = ipma.start + 8;
    for (let i = 0; i < count; i++) {
      if (p + idSize + 1 > ipma.end) throw new Error("Truncated AVIF item association");
      const itemId = idSize === 2 ? u16(bytes, p) : u32(bytes, p); p += idSize;
      const n = bytes[p++];
      if (p + n * indexSize > ipma.end) throw new Error("Truncated AVIF property association");
      for (let j = 0; j < n; j++, p += indexSize) {
        const index = indexSize === 2 ? u16(bytes, p) & 0x7fff : bytes[p] & 0x7f;
        if (index > properties.length) throw new Error("AVIF property index outside property table");
        if (itemId === primary && index) associations.push(properties[index - 1]);
      }
    }
    if (p !== ipma.end) throw new Error("Trailing AVIF association bytes");
  }
  info.primary_item_id = primary;
  info.primary_item_properties = associations.map(box => box.name);
  const spatial = associations.filter(box => box.name === "ispe");
  if (spatial.length === 1 && spatial[0].end - spatial[0].start === 12 && u32(bytes, spatial[0].start) === 0) {
    info.width = u32(bytes, spatial[0].start + 4); info.height = u32(bytes, spatial[0].start + 8);
    if (!info.width || !info.height) throw new Error("Zero AVIF primary-item dimensions");
    info.dimension_basis = "Primary item's associated ispe property; stored dimensions, before optional crop/rotation";
  } else {
    info.metadata_observations.push("No unique supported ispe property associated with the AVIF primary item; dimensions remain unverified.");
  }
  return info;
}

function webp(bytes, info) {
  const end = Math.min(bytes.length, le32(bytes, 4) + 8);
  for (let p = 12, count = 0; p + 8 <= end && count++ < 4096;) {
    const name = ascii(bytes, p, 4), size = le32(bytes, p + 4), start = p + 8;
    if (start + size + (size & 1) > end) { info.issues.push("WebP chunk or padding exceeds RIFF bounds"); break; }
    if (!info.width && name === "VP8 " && size >= 10 && !(bytes[start] & 1) && ascii(bytes, start + 3, 3) === "\x9d\x01\x2a") {
      info.width = (bytes[start + 6] + bytes[start + 7] * 256) & 0x3fff;
      info.height = (bytes[start + 8] + bytes[start + 9] * 256) & 0x3fff;
      info.dimension_basis = "WebP VP8 key-frame header";
    }
    if (!info.width && name === "VP8L" && size >= 5 && bytes[start] === 0x2f) {
      const bits = le32(bytes, start + 1);
      if (bits >>> 29) info.issues.push("Unsupported WebP VP8L version");
      else { info.width = 1 + (bits & 0x3fff); info.height = 1 + ((bits >>> 14) & 0x3fff); info.dimension_basis = "WebP VP8L lossless bitstream header"; }
    }
    if (name === "XMP " && size <= 65536) xmp(bytes.subarray(start, start + size), info);
    p = start + size + (size & 1);
  }
  if (!info.width || !info.height) info.issues.push("WebP dimensions not found in supported headers");
  return info;
}

function xmlText(value) {
  return value.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);/gi, (entity, key) => {
    const known = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
    if (key in known) return known[key];
    const n = key.startsWith("#x") ? parseInt(key.slice(2), 16) : parseInt(key.slice(1), 10);
    return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : entity;
  });
}

function xmp(bytes, info) {
  info.xmp_present = true;
  if (bytes.length > 65536) return;
  const packet = new TextDecoder().decode(bytes);
  for (const field of ["xmp:CreatorTool", "xmp:CreateDate", "xmp:ModifyDate", "xmp:MetadataDate", "photoshop:Credit", "photoshop:Source", "xmpRights:Marked"]) {
    const values = [];
    const attribute = new RegExp("\\b" + field + "\\s*=\\s*([\"'])([\\s\\S]*?)\\1", "g");
    const element = new RegExp("<" + field + "(?:\\s[^>]*)?>([^<]*)</" + field + "\\s*>", "g");
    for (const match of packet.matchAll(attribute)) values.push(xmlText(match[2]));
    for (const match of packet.matchAll(element)) values.push(xmlText(match[1]));
    const unique = [...new Set(values)];
    if (unique.length === 1 && unique[0].length <= 240) info.metadata["XMP " + field] = unique[0];
    else if (unique.length > 1) info.metadata_observations.push("Conflicting unverified XMP declarations: " + field);
  }
}

function jpegXmp(bytes, info) {
  for (let p = 2, count = 0; p + 4 <= bytes.length && count++ < 4096;) {
    if (bytes[p++] !== 0xff) break;
    while (p < bytes.length && bytes[p] === 0xff) p++;
    const marker = bytes[p++];
    if (marker === 0xda || marker === 0xd9) break;
    if (marker === 1 || marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (p + 2 > bytes.length) break;
    const size = u16(bytes, p), start = p + 2, end = p + size;
    if (size < 2 || end > bytes.length) break;
    if (marker === 0xe1 && ascii(bytes, start, 29) === "http://ns.adobe.com/xap/1.0/\0") xmp(bytes.subarray(start + 29, end), info);
    p = end;
  }
}

function pngDeclarations(bytes, info) {
  info.text_blocks = [];
  for (let p = 8, count = 0; p + 12 <= bytes.length && count++ < 4096;) {
    const size = u32(bytes, p), name = ascii(bytes, p + 4, 4), start = p + 8, end = start + size;
    if (end + 4 > bytes.length) break;
    if (["tEXt", "zTXt", "iTXt"].includes(name)) {
      const zero = bytes.indexOf(0, start);
      if (zero <= start || zero >= end || zero - start > 79) info.issues.push("Invalid PNG text keyword bounds");
      else {
        const keyword = ascii(bytes, start, zero - start);
        const compressed = name === "zTXt" || (name === "iTXt" && bytes[zero + 1] === 1);
        info.text_blocks.push({ chunk: name, keyword, compressed, payload_bytes: size });
        info.metadata_observations.push("PNG " + name + " declares keyword " + JSON.stringify(keyword) + (compressed ? "; compressed contents were not expanded or authenticated." : "; text claims are untrusted metadata."));
      }
    }
    p = end + 4; if (name === "IEND") break;
  }
}

export function inspectExtraBytes(bytes, info) {
  info.metadata_observations = [];
  try {
    if (info.format === "ISO BMFF") avif(bytes, info);
    if (info.format === "WebP") webp(bytes, info);
    if (info.format === "JPEG") jpegXmp(bytes, info);
    if (info.format === "PNG") pngDeclarations(bytes, info);
  } catch (error) { info.issues.push("Bounded extended-container inspection: " + error.message); }
  const mx = info.metadata.PixelXDimension, my = info.metadata.PixelYDimension;
  if (mx && my && info.width && info.height && (mx !== info.width || my !== info.height)) {
    info.metadata_observations.push(`Unverified EXIF stored dimensions ${mx} by ${my} differ from container dimensions ${info.width} by ${info.height}; this establishes a metadata mismatch, not its cause or a manipulation verdict.`);
  }
  return info;
}

export function evidenceSummary(info, length, publisher) {
  const dimensions = info.width && info.height ? `, ${info.width} by ${info.height} stored pixels` : "";
  let evidence = `${info.format}${dimensions}, ${length} bytes; ${info.issues.length} detected structural issue(s)`;
  if (info.issues.length) evidence += " (" + info.issues[0] + ")";
  const tool = info.metadata.Software || info.metadata["XMP xmp:CreatorTool"];
  if (tool) evidence += "; untrusted embedded software declaration " + JSON.stringify(tool);
  if (info.text_blocks?.length) evidence += "; PNG metadata keywords " + info.text_blocks.map(block => JSON.stringify(block.keyword)).join(", ") + " (compressed profiles not expanded)";
  if (publisher) {
    evidence += "; NASA exact asset record " + publisher.nasa_id;
    const description = publisher.published_description?.trim();
    const firstSentence = description?.match(/^.*?[.!?](?:\s|$)/s)?.[0]?.trim() || description;
    if (firstSentence && firstSentence.length <= 240) evidence += "; publisher excerpt " + JSON.stringify(firstSentence);
  }
  const provenance = info.provenance;
  if (provenance) evidence += "; " + provenanceOverview(provenance);
  return `Inconclusive: ${evidence}. Container integrity, untrusted metadata, publisher listings and signer declarations do not establish scene authenticity; pixel-level manipulation was not evaluated.`;
}
