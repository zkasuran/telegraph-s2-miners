// SPDX-License-Identifier: MIT
// Exact publisher text only. Bounded public indexes are not evaluation sets.
const INDEX = "https://www.nasa.gov/wp-json/wp/v2/image-article?per_page=32";
const UA = "telegraph-visionwire/4.2 (bounded NASA publisher-caption retrieval; zkasuran)";
const CACHE = new Map();
const PENDING = new Map();
const MAX_BYTES = 2 * 1024 * 1024;
const sameText = (a, b) => a.replace(/[‘’]/g, "'").replace(/[“”]/g, '"') === b.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');

export function websiteAsset(url) {
  if (url.protocol !== "https:" || url.hostname !== "www.nasa.gov" || url.username || url.password || url.port) return false;
  if (!/^\/wp-content\/uploads\/\d{4}\/\d{2}\/[^/]+\.(?:jpe?g|png)$/i.test(url.pathname)) return false;
  return [...url.searchParams].every(([key, value]) => key === "w" && /^[1-9]\d{0,3}$/.test(value)) && url.searchParams.getAll("w").length <= 1;
}

export function articlePage(url) {
  if (url.protocol !== "https:" || url.hostname !== "www.nasa.gov" || url.username || url.password || url.port || url.search || url.hash) return null;
  const match = url.pathname.match(/^\/image-article\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/);
  if (!match || match[1].length > 200) return null;
  // Slug is only a lookup key. No filename/title-derived scene facts.
  return {slug: match[1], canonical: `${url.origin}/image-article/${match[1]}/`,
    api: `https://www.nasa.gov/wp-json/wp/v2/image-article?per_page=2&slug=${encodeURIComponent(match[1])}`};
}

export function monthIndex(url) {
  const match = url.pathname.match(/^\/wp-content\/uploads\/(\d{4})\/(\d{2})\//);
  if (!match) return null;
  const year = Number(match[1]), month = Number(match[2]);
  if (year < 1900 || year > 2100 || month < 1 || month > 12) return null;
  const start = `${match[1]}-${match[2]}-01T00:00:00`;
  const end = `${month === 12 ? year + 1 : year}-${String(month === 12 ? 1 : month + 1).padStart(2, "0")}-01T00:00:00`;
  // One additional, shared month shard, not an unbounded archive search. The
  // upload month is a discovery hint only: exact publisher URL binding decides.
  return {url: `https://www.nasa.gov/wp-json/wp/v2/image-article?per_page=100&after=${encodeURIComponent(start)}&before=${encodeURIComponent(end)}`, start, end};
}

async function json(url) {
  const hit = CACHE.get(url);
  if (hit && Date.now() - hit.at < 3600000) return hit;
  if (PENDING.has(url)) return PENDING.get(url);
  const promise = (async () => {
    const response = await fetch(url, { headers: { "user-agent": UA }, redirect: "manual", signal: AbortSignal.timeout(10000) });
    if (response.status !== 200 || !response.headers.get("content-type")?.includes("application/json")) {
      await response.body?.cancel(); throw new Error("source_not_available");
    }
    if (Number(response.headers.get("content-length")) > MAX_BYTES) { await response.body?.cancel(); throw new Error("source_too_large"); }
    const reader = response.body?.getReader();
    if (!reader) throw new Error("source_not_available");
    let size = 0;
    const chunks = [];
    try {
      while (true) {
        const {value, done} = await reader.read();
        if (done) break;
        size += value.length;
        if (size > MAX_BYTES) throw new Error("source_too_large");
        chunks.push(value);
      }
    } catch (error) { await reader.cancel(); throw error; }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    const record = {value: JSON.parse(new TextDecoder().decode(bytes)), at: Date.now()};
    if (CACHE.size >= 40) CACHE.delete(CACHE.keys().next().value);
    CACHE.set(url, record);
    return record;
  })();
  PENDING.set(url, promise);
  try { return await promise; } finally { PENDING.delete(url); }
}

export async function fromNasaWebsite(url, plain) {
  const page = articlePage(url);
  if (!page && !websiteAsset(url)) return null;
  let original = url.origin + url.pathname;
  let discovery = page ? page.api : INDEX;
  let index = await json(discovery);
  let matches;
  if (page) {
    // Require the sole exact published article, not the first search hit.
    if (!Array.isArray(index.value) || index.value.length !== 1) return null;
    const article = index.value[0];
    if (article.status !== "publish" || article.type !== "image-article" || article.slug !== page.slug || article.link !== page.canonical || !Number.isSafeInteger(article.id) || article.id <= 0) return null;
    const image = new URL(article.featured_image?.file);
    if (!websiteAsset(image) || image.search || image.hash) return null;
    original = image.href;
    matches = [article];
  } else {
    if (!Array.isArray(index.value) || index.value.length > 32) return null;
    matches = index.value.filter(article => article.status === "publish" && article.featured_image?.file === original);
    if (matches.length === 0) {
      const shard = monthIndex(url);
      if (!shard) return null;
      discovery = shard.url;
      index = await json(discovery);
      if (!Array.isArray(index.value) || index.value.length > 100) return null;
      // Verify the API respected the requested shard. Dates discover records;
      // they never supply a scene description or observation time.
      if (!index.value.every(article => typeof article.date === "string" && article.date >= shard.start && article.date < shard.end)) return null;
      matches = index.value.filter(article => article.status === "publish" && article.featured_image?.file === original);
    }
  }
  if (matches.length !== 1) return null;
  const article = matches[0];
  if (!Number.isSafeInteger(article.featured_media) || article.featured_media <= 0) return null;
  const content = article.content?.rendered || "";
  const credits = [...content.matchAll(/<div class="hds-credits">([\s\S]*?)<\/div>/g)].map(match => plain(match[1]));
  if (!credits.length || !credits.every(credit => /^NASA(?:\/[A-Za-z .]+)?$/.test(credit))) return null;
  if (new Set(credits).size !== 1) return null;
  if (/copyright|©|all rights reserved|not.{0,8}(?:cleared|approved) for publication/i.test(content)) return null;
  if (!article.link?.startsWith("https://www.nasa.gov/image-article/")) return null;
  const api = `https://www.nasa.gov/wp-json/wp/v2/media/${article.featured_media}`;
  const media = await json(api);
  const record = media.value;
  if (record.id !== article.featured_media || record.source_url !== original || record.media_type !== "image" || !/^image\/(?:jpeg|png)$/.test(record.mime_type)) return null;
  // Attachment-specific credits must agree with the article, when supplied.
  // This avoids attributing a foreign agency's featured image to NASA.
  if (record.credits && !credits.includes(plain(record.credits))) return null;
  const alt = plain(record.alt_text);
  const description = plain(record.caption?.rendered);
  if (!sameText(alt, plain(article.featured_image.alt)) || !sameText(description, plain(article.featured_image.caption))) return null;
  const caption = alt || description;
  if (!caption || caption.length > 16000 || /copyright|©|all rights reserved/i.test(caption)) return null;
  return {
    caption, published_alt_text: alt || null, published_context_caption: description || null,
    source: "NASA website published image alt text and caption", attribution: [...new Set(credits)].join("; "),
    text_license: "NASA media-use guidelines (factual informational reuse)",
    text_license_url: "https://www.nasa.gov/nasa-brand-center/images-and-media/",
    modification_notice: "Publisher alt text preferred for the visual description; HTML and whitespace normalized, no facts added. Context caption retained separately.",
    source_coverage: "Exact featured images in the latest 32 NASA image articles, one bounded upload-month shard (at most 100 records / 2 MiB), or an explicitly supplied canonical NASA image-article page (one exact slug lookup, at most two records / 2 MiB). NASA-only agreeing article/attachment credits and matching metadata. Full-frame originals and width-only resizes; article pages resolve only their featured image.",
    ...(page ? {publisher_page_url: url.href} : {}),
    sources: [{url: article.link, metadata_url: api, discovery_url: discovery,
      original_image_url: original, nasa_media_id: record.id, article_id: article.id,
      title: plain(article.title?.rendered), creator: [...new Set(credits)].join("; "),
      file_version_timestamp: record.modified_gmt ? record.modified_gmt + "Z" : null,
      raw_alt_text: record.alt_text, raw_description_html: record.caption?.rendered}],
    source_retrieved_at: new Date(Math.min(index.at, media.at)).toISOString(),
  };
}
