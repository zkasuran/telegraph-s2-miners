// Caption text is retrieved from public publisher records, never generated.
const UA = "telegraph-visionwire/3.0 (published caption retrieval; zkasuran)";
const CACHE = new Map();
const TEXT_LICENSE = "https://creativecommons.org/licenses/by-sa/4.0/";

export function plain(value) {
  return String(value || "").replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]*>/g, "")
    .replace(/&#(x[0-9a-f]+|\d+);/gi, (entity, digits) => {
      const n = digits[0].toLowerCase() === "x" ? parseInt(digits.slice(1), 16) : Number(digits);
      return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : entity;
    })
    .replace(/&quot;/g, '"').replace(/&apos;|&#039;/g, "'").replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .replace(/\s+/g, " ").trim();
}

export function inputUrl(q) {
  for (const k of ["image_url", "media_url", "url", "image", "media", "file", "uri"]) {
    const value = q.get(k)?.trim();
    if (value && /^https?:\/\//i.test(value)) return value;
  }
  // Parentheses are valid in Commons filenames; strip only an unmatched wrapper.
  const text = q.get("question") || q.get("query") || q.get("q") || q.get("text") || "";
  const match = text.match(/https?:\/\/[^\s"'<>\]`]+/i);
  let value = match?.[0];
  if (!value) return null;
  value = value.replace(/[.,;!]+$/, "");
  while (value.endsWith(")") && (value.match(/\)/g) || []).length > (value.match(/\(/g) || []).length) value = value.slice(0, -1);
  // Strip a typographic closing quote only when its matching opener directly
  // precedes the URL. Unwrapped URL/filename characters remain significant.
  const closingQuote = { "“": "”", "‘": "’", "«": "»", "‹": "›" }[text[match.index - 1]];
  if (closingQuote && value.endsWith(closingQuote)) value = value.slice(0, -1);
  return value;
}

export function commonsFile(url) {
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  const path = decodeURIComponent(url.pathname);
  if (["upload.wikimedia.org", "thumb.wikimedia.org"].includes(url.hostname)) {
    const match = path.match(/^\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/]+)(?:\/(\d+px-[^/]+))?$/);
    if (!match || !/\.(?:jpe?g|png|webp|tiff?|gif)$/i.test(match[1])) return null;
    if (path.includes("/thumb/") !== Boolean(match[2])) return null;
    return match[1].replace(/_/g, " ");
  }
  if (url.hostname !== "commons.wikimedia.org") return null;
  const title = path.startsWith("/wiki/File:") ? path.slice(6) : path === "/w/index.php" ? url.searchParams.get("title") : null;
  if (title?.startsWith("File:") && !url.searchParams.has("oldid")) return title.slice(5).replace(/_/g, " ");
  if (path.startsWith("/wiki/Special:FilePath/")) return path.slice(23).replace(/_/g, " ");
  return null;
}

async function publicJson(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      // Workers supports follow/manual, not the browser-only error mode.
      // Manual keeps source lookups fail-closed on redirects.
      const response = await fetch(url, { headers: { "user-agent": UA }, redirect: "manual", signal: AbortSignal.timeout(10000) });
      if (response.ok) return await response.json();
      if (response.status !== 429 && response.status < 500) throw new Error("source_not_available");
    } catch (error) {
      if (attempt === 2 || error.message === "source_not_available") throw error;
    }
    await new Promise(resolve => setTimeout(resolve, 1000 * 2 ** attempt));
  }
  throw new Error("source_not_available");
}

async function cached(key, callback) {
  const hit = CACHE.get(key);
  if (hit && Date.now() - hit.at < 3600000) return hit.value;
  const value = await callback();
  if (CACHE.size >= 200) CACHE.delete(CACHE.keys().next().value);
  CACHE.set(key, { at: Date.now(), value });
  return value;
}

function unverified(mediaUrl, reason) {
  return { intent: "IMAGE_CAPTIONING", status: "unverified", reason_code: reason,
    summary: "A published caption for this exact image could not be verified. No visual description was inferred.",
    caption: null, media_url: mediaUrl, sources: [],
    analysis_method: "published_description_retrieval", as_of: new Date().toISOString() };
}

async function fromCommons(url, filename) {
  const api = new URL("https://commons.wikimedia.org/w/api.php");
  api.search = new URLSearchParams({ action: "query", format: "json", formatversion: "2", prop: "imageinfo",
    titles: "File:" + filename, iiprop: "url|extmetadata|sha1|timestamp", iiextmetadatalanguage: "en" });
  const data = await cached(api.href, () => publicJson(api.href));
  const page = data.query?.pages?.[0];
  const info = page?.imageinfo?.[0];
  if (!info || page.title.replace(/_/g, " ") !== "File:" + filename) return null;
  const original = new URL(info.url);
  if (original.hostname !== "upload.wikimedia.org") return null;
  if (["upload.wikimedia.org", "thumb.wikimedia.org"].includes(url.hostname)) {
    const path = decodeURIComponent(url.pathname);
    const sourcePath = decodeURIComponent(original.pathname);
    const thumbRoot = sourcePath.replace("/commons/", "/commons/thumb/") + "/";
    if (path !== sourcePath && (!path.startsWith(thumbRoot) || !/^\d+px-/.test(path.slice(thumbRoot.length)))) return null;
    // Resizing is accepted; cropping, old versions and alternate files are not.
    if (path.startsWith(thumbRoot)) {
      const derivative = path.slice(thumbRoot.length).replace(/^\d+px-/, "");
      const name = sourcePath.split("/").pop();
      if (derivative !== name && derivative !== name + ".jpg" && derivative !== name + ".png") return null;
    }
  }
  const md = info.extmetadata || {};
  const imageLicense = plain(md.LicenseShortName?.value);
  if (!/^(Public domain|CC0|CC BY(?:-SA)? [\d.]+)$/i.test(imageLicense)) return null;
  const description = plain(md.ImageDescription?.value);
  const artist = plain(md.Artist?.value);
  if (!description || description.length > 16000) return null;
  return { caption: description, source: "Wikimedia Commons contributor description", attribution: artist,
    text_license: "CC BY-SA 4.0", text_license_url: TEXT_LICENSE,
    image_license: imageLicense, image_license_url: md.LicenseUrl?.value || null,
    modification_notice: "Description converted from HTML to plain text; no caption facts added.",
    sources: [{ url: info.descriptionurl, metadata_url: api.href, title: page.title,
      original_image_url: info.url, image_sha1: info.sha1, file_version_timestamp: info.timestamp,
      creator: artist, raw_description_html: md.ImageDescription.value }],
    source_retrieved_at: new Date(CACHE.get(api.href).at).toISOString() };
}

async function fromNasa(url) {
  if (url.protocol !== "https:" || url.hostname !== "images-assets.nasa.gov" || url.username || url.password || url.port) return null;
  const match = decodeURIComponent(url.pathname).match(/^\/image\/([^/]+)\/[^/]+\.(?:jpe?g|png)$/i);
  if (!match) return null;
  const api = new URL("https://images-api.nasa.gov/search");
  api.search = new URLSearchParams({ nasa_id: match[1], media_type: "image" });
  const data = await cached(api.href, () => publicJson(api.href));
  const item = data.collection?.items?.find(item => item.data?.[0]?.nasa_id === match[1]);
  const record = item?.data?.[0];
  if (!record || !record.description || record.photographer || record.secondary_creator || /copyright|©|artist.s concept|illustration/i.test(record.description)) return null;
  // Bind the supplied derivative to a URL explicitly enumerated by the archive.
  const assetsUrl = item.href;
  if (!assetsUrl?.startsWith("https://images-assets.nasa.gov/image/")) return null;
  const assets = await cached(assetsUrl, () => publicJson(assetsUrl));
  if (!Array.isArray(assets) || !assets.some(asset => {
    const candidate = new URL(asset);
    // The official manifest uses legacy HTTP URLs; the same host/path is
    // independently fetched over HTTPS in the audit. Never allow another host.
    return ["http:", "https:"].includes(candidate.protocol) && candidate.hostname === url.hostname && !candidate.port && candidate.pathname === url.pathname;
  })) return null;
  return { caption: plain(record.description), source: "NASA Image and Video Library published description",
    attribution: "NASA/" + record.center, text_license: "NASA media-use guidelines (US government material)",
    text_license_url: "https://www.nasa.gov/nasa-brand-center/images-and-media/",
    modification_notice: "Description converted to plain text; no caption facts added.",
    sources: [{ url: "https://images.nasa.gov/details/" + encodeURIComponent(record.nasa_id),
      metadata_url: api.href, asset_manifest_url: assetsUrl, nasa_id: record.nasa_id,
      title: record.title, creator: "NASA/" + record.center, raw_description: record.description }],
    source_retrieved_at: new Date(CACHE.get(api.href).at).toISOString() };
}

async function fromEpic(url) {
  if (url.protocol !== "https:" || url.hostname !== "epic.gsfc.nasa.gov" || url.username || url.password || url.port) return null;
  // Only the documented full-frame natural/enhanced archive layouts. Do not
  // interpret a plausible filename, crop URL or a scientific-index product.
  const match = url.pathname.match(/^\/archive\/(natural|enhanced)\/(\d{4})\/(\d{2})\/(\d{2})\/(jpg|png|thumbs)\/(epic_(?:1b|RGB)_\d{14})\.(jpg|png)$/);
  if (!match) return null;
  const [, collection, year, month, day, format, image, extension] = match;
  if (extension !== (format === "png" ? "png" : "jpg")) return null;
  if (!image.startsWith(collection === "natural" ? "epic_1b_" : "epic_RGB_")) return null;
  const date = `${year}-${month}-${day}`;
  const parsed = new Date(date + "T00:00:00Z");
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return null;
  // Filename time is not observation time; only the matched record supplies it.
  const api = `https://epic.gsfc.nasa.gov/api/${collection}/date/${date}`;
  const data = await cached(api, () => publicJson(api));
  const record = Array.isArray(data) ? data.find(item => item.image === image && item.date?.startsWith(date + " ")) : null;
  if (!record || typeof record.caption !== "string" || !record.caption.trim() || record.caption.length > 16000) return null;
  if (/copyright|©/i.test(record.caption)) return null;
  return { caption: plain(record.caption), source: "NASA EPIC published image caption",
    attribution: "NASA EPIC / NOAA DSCOVR",
    text_license: "NASA media-use guidelines (US government material)",
    text_license_url: "https://www.nasa.gov/nasa-brand-center/images-and-media/",
    modification_notice: "Published caption converted to plain text; no scene details inferred. Archive collection is identified by the matched source endpoint; observation time is copied from its record.",
    archive_collection: collection, observed_at_source: record.date,
    sources: [{ url: api, metadata_url: api, image_url: url.href,
      image_id: record.image, identifier: record.identifier, version: record.version,
      observation_time: record.date, raw_description: record.caption,
      creator: "NASA EPIC / NOAA DSCOVR" }],
    source_retrieved_at: new Date(CACHE.get(api).at).toISOString() };
}

export async function publishedCaption(q) {
  const mediaUrl = inputUrl(q);
  if (!mediaUrl) return unverified(null, "image_url_required");
  if (mediaUrl.length > 4000) return unverified(mediaUrl, "image_url_too_long");
  try {
    const url = new URL(mediaUrl);
    const file = commonsFile(url);
    const evidence = file ? await fromCommons(url, file) : url.hostname === "epic.gsfc.nasa.gov" ? await fromEpic(url) : await fromNasa(url);
    if (!evidence) return unverified(mediaUrl, "no_matching_licensed_description");
    return { intent: "IMAGE_CAPTIONING", status: "published_caption", summary: evidence.caption,
      media_type: "image", media_url: mediaUrl,
      analysis_method: "published_description_retrieval",
      scope: "Publisher description of this exact image; not new pixel analysis or an answer about undocumented visual details.",
      ...evidence, as_of: new Date().toISOString() };
  } catch (_) {
    return unverified(mediaUrl, "source_unavailable");
  }
}
