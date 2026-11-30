// SPDX-License-Identifier: MIT
// Resolve exact NASA library assets/pages using agreeing publisher metadata.
const UA = "telegraph-visionwire/7.0 (exact NASA credited-photo caption retrieval; zkasuran)";
const CACHE = new Map();
const PENDING = new Map();
const MAX_BYTES = 2 * 1024 * 1024;

export function libraryPage(url) {
  if (url.protocol !== "https:" || url.hostname !== "images.nasa.gov" || url.username || url.password || url.port || url.search || url.hash) return null;
  const match = url.pathname.match(/^\/details\/([A-Za-z0-9][A-Za-z0-9_-]{0,199})\/?$/);
  if (!match) return null;
  return { id: match[1], canonical: `https://images.nasa.gov/details/${match[1]}` };
}

function asset(value, id, metadata = false) {
  if (typeof value !== "string") return null;
  let url;
  try { url = new URL(value); } catch (_) { return null; }
  if (!["http:", "https:"].includes(url.protocol) || url.hostname !== "images-assets.nasa.gov" || url.username || url.password || url.port || url.search || url.hash) return null;
  const root = `/image/${id}/`;
  if (!url.pathname.startsWith(root)) return null;
  const filename = url.pathname.slice(root.length);
  if (metadata ? filename !== "metadata.json" : !/^[^/]+\.(?:jpe?g|png)$/i.test(filename)) return null;
  url.protocol = "https:";
  return url.href;
}

export function libraryTarget(url) {
  const page = libraryPage(url);
  if (page) return page;
  if (url.protocol !== "https:" || url.hostname !== "images-assets.nasa.gov") return null;
  const match = url.pathname.match(/^\/image\/([A-Za-z0-9][A-Za-z0-9_-]{0,199})\/[^/]+$/);
  if (!match || !asset(url.href, match[1])) return null;
  return { id: match[1], canonical: `https://images.nasa.gov/details/${match[1]}`, requestedImage: url.href };
}

export function libraryCreator(record) {
  if (!/^[A-Z]{2,8}$/.test(record.center || "")) return null;
  if (record.secondary_creator) return record.secondary_creator === "NASA" && !record.photographer ? "NASA" : null;
  if (!record.photographer) return `NASA/${record.center}`;
  // An explicit NASA-labelled single named photographer, never an unaffiliated
  // person, partner, comma-separated credit or unknown secondary creator.
  return /^NASA\/[A-Z][A-Za-z'-]*(?: [A-Z][A-Za-z.'-]*){1,4}$/.test(record.photographer) ? record.photographer : null;
}

export function permittedRights(metadata, photographer, plain) {
  const creditFields = new Set(["EXIF:Copyright", "IPTC:CopyrightNotice", "XMP:Rights"]);
  for (const [key, value] of Object.entries(metadata)) {
    if (!/copyright|rights/i.test(key)) continue;
    // This is the licence of the embedded colour profile, not the photograph.
    if (key === "ICC_Profile:ProfileCopyright") continue;
    if (key === "Photoshop:CopyrightFlag") { if (value !== false) return false; continue; }
    if (value == null || value === "") continue;
    if (typeof value !== "string") return false;
    const text = plain(value);
    if (!text || /^(?:public domain|none)$/i.test(text)) continue;
    if (!photographer || !creditFields.has(key)) return false;
    const known = [photographer, `(${photographer})`,
      `(${photographer}) For copyright and restrictions refer to - http://www.nasa.gov/multimedia/guidelines/index.html`,
      `(${photographer}) For copyright and restrictions refer to - https://www.nasa.gov/multimedia/guidelines/index.html`];
    if (!known.includes(text)) return false;
  }
  return true;
}

async function json(url) {
  const hit = CACHE.get(url);
  if (hit && Date.now() - hit.at < 3600000) return hit;
  if (PENDING.has(url)) return PENDING.get(url);
  const promise = (async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt) await new Promise(resolve => setTimeout(resolve, 1000 * 2 ** attempt));
      await new Promise(resolve => setTimeout(resolve, 150));
      const response = await fetch(url, { headers: { "user-agent": UA }, redirect: "manual", signal: AbortSignal.timeout(10000) });
      if (response.status !== 200) {
        await response.body?.cancel();
        if ((response.status === 429 || response.status >= 500) && attempt < 2) {
          const retry = response.headers.get("retry-after");
          const seconds = retry && !/^\d+(?:\.\d+)?$/.test(retry) ? (Date.parse(retry) - Date.now()) / 1000 : Number(retry);
          if (Number.isFinite(seconds) && seconds > 8) throw new Error("source_cooldown");
          if (seconds > 0) await new Promise(resolve => setTimeout(resolve, seconds * 1000));
          continue;
        }
        throw new Error("source_unavailable");
      }
      const contentType = response.headers.get("content-type");
      // Some genuine NASA S3 metadata objects omit MIME entirely. Only exact
      // validated archive JSON paths may omit it; explicit non-JSON still fails.
      const archiveJson = /^https:\/\/images-assets\.nasa\.gov\/image\/[A-Za-z0-9][A-Za-z0-9_-]{0,199}\/(?:metadata|collection)\.json$/.test(url);
      if ((contentType ? !/^application\/json(?:\s*;|$)/i.test(contentType) : !archiveJson) || Number(response.headers.get("content-length")) > MAX_BYTES) {
        await response.body?.cancel(); throw new Error("invalid_source_response");
      }
      const reader = response.body?.getReader();
      if (!reader) throw new Error("source_unavailable");
      let size = 0;
      const chunks = [];
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          size += value.length;
          if (size > MAX_BYTES) throw new Error("source_too_large");
          chunks.push(value);
        }
      } catch (error) { await reader.cancel(); throw error; }
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
      const record = { value: JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)), at: Date.now() };
      if (CACHE.size >= 80) CACHE.delete(CACHE.keys().next().value);
      CACHE.set(url, record);
      return record;
    }
    throw new Error("source_unavailable");
  })();
  PENDING.set(url, promise);
  try { return await promise; } finally { PENDING.delete(url); }
}

export async function fromNasaLibrary(url, plain) {
  const page = libraryTarget(url);
  if (!page) return null;
  const api = new URL("https://images-api.nasa.gov/search");
  api.search = new URLSearchParams({ nasa_id: page.id, media_type: "image", page_size: "2" });
  const search = await json(api.href);
  const items = search.value.collection?.items;
  if (!Array.isArray(items) || items.length !== 1) return null;
  const item = items[0];
  if (!Array.isArray(item.data) || item.data.length !== 1) return null;
  const record = item.data[0];
  const creator = libraryCreator(record);
  if (record.nasa_id !== page.id || record.media_type !== "image" || !creator) return null;
  const caption = plain(record.description);
  if (!caption || caption.length > 16000 || /copyright|©|artist.s concept|illustration|all rights reserved|reserved for use|public availability has been approved only/i.test(caption)) return null;
  const previews = (item.links || []).filter(link => link.rel === "preview" && link.render === "image");
  if (previews.length !== 1) return null;
  const image = page.requestedImage || asset(previews[0].href, page.id);
  if (!image || !asset(previews[0].href, page.id) || item.href !== `https://images-assets.nasa.gov/image/${page.id}/collection.json`) return null;
  // Three sequential bounded metadata calls, shared across both caption routes.
  const manifest = await json(item.href);
  if (!Array.isArray(manifest.value) || manifest.value.length > 100 || !manifest.value.some(value => asset(value, page.id) === image)) return null;
  const metadataUrl = `https://images-assets.nasa.gov/image/${page.id}/metadata.json`;
  if (!manifest.value.some(value => asset(value, page.id, true) === metadataUrl)) return null;
  const metadata = await json(metadataUrl);
  const md = metadata.value;
  if (md["AVAIL:NASAID"] !== page.id || md["AVAIL:MediaType"] !== "image" || md["AVAIL:Center"] !== record.center ||
      (md["AVAIL:SecondaryCreator"] || "") !== (record.secondary_creator || "")) return null;
  if ((md["AVAIL:Photographer"] || "") !== (record.photographer || "")) return null;
  if (plain(md["AVAIL:Description"]) !== caption || plain(md["AVAIL:Title"]) !== plain(record.title)) return null;
  // Some institutional records carry an identical sentence-bounded excerpt
  // in EXIF and XMP. Accept only paired excerpts of the two agreeing full
  // publisher descriptions, never a different or rewritten caption.
  const exif = plain(md["EXIF:ImageDescription"]), xmp = plain(md["XMP:Description"]);
  const pairedExcerpt = creator === "NASA" && exif === xmp && exif.length >= 40 && exif.length <= 255 &&
    /[.!?]$/.test(exif) && caption.startsWith(exif + " ");
  for (const key of ["EXIF:ImageDescription", "IPTC:Caption-Abstract", "XMP:Description"]) {
    if (md[key] && plain(md[key]) !== caption && !(pairedExcerpt && key !== "IPTC:Caption-Abstract")) return null;
  }
  if (!permittedRights(md, record.photographer, plain)) return null;
  return { caption, publisher_page_url: page.canonical, resolved_image_url: image,
    source: "NASA Image and Video Library published description",
    attribution: creator, text_license: "NASA media-use guidelines (factual informational reuse)",
    text_license_url: "https://www.nasa.gov/nasa-brand-center/images-and-media/",
    modification_notice: "Complete publisher description converted to plain text; no scene facts added. Library search and archive metadata agree; not independent pixel analysis.",
    source_coverage: "Exact HTTPS NASA library publisher pages or manifest-listed image assets with agreeing search/archive caption, title, ID, center and single creator metadata. Literal NASA institutional credit and eligible NASA-labelled photographers are permitted for factual informational reuse with acknowledgement. Third-party creators, protected notices and ambiguous records abstain.",
    sources: [{ url: page.canonical, metadata_url: api.href, asset_manifest_url: item.href,
      archive_metadata_url: metadataUrl, nasa_id: record.nasa_id, title: record.title,
      creator, original_image_url: image, raw_description: record.description,
      raw_archive_description: md["AVAIL:Description"], photographer: record.photographer || null,
      rights_metadata: Object.fromEntries(Object.entries(md).filter(([key]) => /copyright|rights/i.test(key))) }],
    source_retrieved_at: new Date(Math.min(search.at, manifest.at, metadata.at)).toISOString() };
}
