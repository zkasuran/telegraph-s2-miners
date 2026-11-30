// SPDX-License-Identifier: MIT
// Exact public NASA record retrieval for legacy satellite media requests.
import { libraryTarget, permittedRights } from "./nasa-library-evidence.js";
import { plain } from "./deployed-caption-evidence.js";
const CACHE = new Map();
const UA = "zkasuran-satellite-publisher/1.0 (exact NASA source verification; Telegraph Season II)";

async function publicJson(url) {
  const hit = CACHE.get(url);
  if (hit && Date.now() - hit.at < 600000) return hit.value;
  const response = await fetch(url, { headers: { "user-agent": UA }, redirect: "manual", signal: AbortSignal.timeout(5000) });
  if (response.status !== 200 || Number(response.headers.get("content-length")) > 524288) {
    await response.body?.cancel(); throw new Error("publisher_unavailable");
  }
  const reader = response.body?.getReader();
  if (!reader) throw new Error("publisher_unavailable");
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 524288) throw new Error("publisher_too_large");
      chunks.push(value);
    }
  } catch (error) { await reader.cancel(); throw error; }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  const value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  if (CACHE.size >= 50) CACHE.delete(CACHE.keys().next().value);
  CACHE.set(url, { value, at: Date.now() });
  return value;
}

export async function publishedSatellite(q) {
  // Explicit native media only. Location, COG and STAC routes keep their adapter.
  const value = q.get("image_url") || q.get("media_url") || q.get("url");
  let target;
  try {
    if (!value || value.length > 4000) return null;
    target = libraryTarget(new URL(value));
    if (!target?.requestedImage) return null;
    const api = "https://images-api.nasa.gov/search?" + new URLSearchParams({ nasa_id: target.id, media_type: "image", page_size: "2" });
    const search = await publicJson(api);
    const items = search.collection?.items;
    if (!Array.isArray(items) || items.length !== 1 || items[0].data?.length !== 1) return null;
    const item = items[0], record = item.data[0];
    const creator = record.secondary_creator || "NASA/" + record.center;
    if (record.nasa_id !== target.id || record.media_type !== "image" || !/^[A-Z]{2,8}$/.test(record.center || "")
        || record.photographer || !["NASA", "NASA/" + record.center].includes(creator)) return null;
    const description = plain(record.description);
    if (!description || description.length > 16000 || /copyright|©|artist.s concept|illustration|all rights reserved/i.test(description)) return null;
    const manifestUrl = `https://images-assets.nasa.gov/image/${target.id}/collection.json`;
    const metadataUrl = `https://images-assets.nasa.gov/image/${target.id}/metadata.json`;
    if (item.href !== manifestUrl) return null;
    const manifest = await publicJson(manifestUrl);
    const normalized = text => { try { const url = new URL(text); if (["http:", "https:"].includes(url.protocol) && !url.username && !url.password && !url.port && url.hostname === "images-assets.nasa.gov" && !url.search && !url.hash) { url.protocol = "https:"; return url.href; } } catch {} return null; };
    if (!Array.isArray(manifest) || manifest.length > 100 || !manifest.some(url => normalized(url) === target.requestedImage)
        || !manifest.some(url => normalized(url) === metadataUrl)) return null;
    const md = await publicJson(metadataUrl);
    if (md["AVAIL:NASAID"] !== target.id || md["AVAIL:MediaType"] !== "image" || md["AVAIL:Center"] !== record.center
        || (md["AVAIL:SecondaryCreator"] || "") !== (record.secondary_creator || "") || md["AVAIL:Photographer"]
        || plain(md["AVAIL:Description"]) !== description || plain(md["AVAIL:Title"]) !== plain(record.title)
        || !permittedRights(md, null, plain)) return null;
    return {
      intent: "SATELLITE_IMAGERY_ANALYSIS", status: "published_description", verdict: "undetermined", confidence: 0,
      summary: "Publisher description for the exact archive image: " + description + "\n\nThis is a retrieved publisher record, not new pixel analysis. Undocumented scene details, changes and quantitative multispectral indices were not inferred.",
      media_type: "image", media_url: target.requestedImage,
      model: "none (publisher-record retrieval)", analysis_method: "agreeing_nasa_publisher_metadata",
      source: "NASA Image and Video Library published description", attribution: creator,
      text_license: "NASA media-use guidelines (factual informational reuse)",
      text_license_url: "https://www.nasa.gov/nasa-brand-center/images-and-media/",
      sources: [{ url: target.canonical, metadata_url: api, archive_metadata_url: metadataUrl,
        asset_manifest_url: manifestUrl, nasa_id: target.id, title: record.title,
        raw_description: record.description, raw_archive_description: md["AVAIL:Description"] }],
      as_of: new Date().toISOString()
    };
  } catch { return null; }
}
