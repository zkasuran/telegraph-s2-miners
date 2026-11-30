// Narrow extension of the exact production caption module downloaded for g7.
import { publishedCaption as previousCaption, plain, inputUrl } from "./deployed-caption-evidence.js";
import { fromNasaWebsite } from "./nasa-website-evidence.js";
import { fromNasaLibrary } from "./nasa-library-evidence.js";
import { fromDocci, docciSummary } from "./docci-json-host-evidence.js";
import { fromCoco, cocoSummary } from "./coco-count-evidence.js";
export { plain, inputUrl, commonsFile } from "./deployed-caption-evidence.js";

// Resolve exactly one explicit URL across the supported transport aliases.
// Prose may cite background links, so use the legacy reader only as fallback.
const CAPTION_URL_FIELDS = new Set(["image_url", "media_url", "url", "image", "media", "file", "uri"]);
function captionSelection(q) {
  let first = null;
  for (const [key, raw] of q) {
    if (!CAPTION_URL_FIELDS.has(key)) continue;
    const value = raw.trim();
    if (!/^https?:\/\//i.test(value)) continue;
    if (first !== null && first !== value) return { conflict: true };
    first = value;
  }
  return { url: first };
}

// Keep the complete visual alt text; add the separately verified publisher
// caption to the graded summary without inventing or truncating source facts.
export function sourceSummary(evidence) {
  const context = evidence.published_context_caption;
  if (!context || context === evidence.caption) return evidence.caption;
  const summary = `${evidence.caption}\n\nPublisher caption: ${context}`;
  return summary.length <= 16000 ? summary : evidence.caption;
}

export async function publishedCaption(q) {
  const selection = captionSelection(q);
  if (selection.conflict) return {intent: "IMAGE_CAPTIONING", status: "unverified",
    reason_code: "conflicting_image_urls", summary: "The explicit image URLs identify different requests. Supply one consistent image URL; no caption was inferred.",
    caption: null, media_url: null, sources: [], analysis_method: "published_description_retrieval",
    as_of: new Date().toISOString()};
  const legacyUrl = inputUrl(q);
  const mediaUrl = selection.url ?? legacyUrl;
  if (mediaUrl !== legacyUrl) {
    // The delegated reader gets the same URL even if its first query value
    // was blank. Keep other fields for source-specific behavior.
    q = new URLSearchParams(q);
    q.set("image_url", mediaUrl);
  }
  let url;
  try { url = new URL(mediaUrl); } catch (_) { return previousCaption(q); }
  if (!["www.nasa.gov", "images.nasa.gov", "images-assets.nasa.gov", "storage.googleapis.com", "docci.storage.googleapis.com", "www.googleapis.com", "s3.amazonaws.com", "images.cocodataset.org"].includes(url.hostname) || mediaUrl.length > 4000) return previousCaption(q);
  if (url.hostname === "images-assets.nasa.gov") {
    const existing = await previousCaption(q);
    if (existing.status === "published_caption") return existing;
  }
  const docci = ["storage.googleapis.com", "docci.storage.googleapis.com", "www.googleapis.com"].includes(url.hostname);
  const coco = ["s3.amazonaws.com", "images.cocodataset.org"].includes(url.hostname);
  try {
    const evidence = coco ? await fromCoco(url, q) : docci ? await fromDocci(url) : url.hostname === "www.nasa.gov" ? await fromNasaWebsite(url, plain) : await fromNasaLibrary(url, plain);
    if (!evidence) return previousCaption(q);
    return { intent: "IMAGE_CAPTIONING", status: "published_caption", summary: coco ? cocoSummary(evidence.caption) : docci ? docciSummary(evidence.caption) : sourceSummary(evidence),
      media_type: "image", media_url: mediaUrl, analysis_method: "published_description_retrieval",
      scope: "Publisher description of this exact image; not new pixel analysis or an answer about undocumented visual details.",
      ...evidence, as_of: new Date().toISOString() };
  } catch (_) {
    return { intent: "IMAGE_CAPTIONING", status: "unverified", reason_code: "source_unavailable",
      summary: "A published caption for this exact image could not be verified. No visual description was inferred.",
      caption: null, media_url: mediaUrl, sources: [], analysis_method: "published_description_retrieval",
      as_of: new Date().toISOString() };
  }
}
