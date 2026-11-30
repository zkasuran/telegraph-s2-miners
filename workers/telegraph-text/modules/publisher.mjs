// Publisher-owned CC BY author annotations. No stored document/label inventories.
const CROSSREF = "https://api.crossref.org/prefixes/10.3389/works";
const normalize = (s) => String(s).normalize("NFC").toLowerCase().match(/[\p{L}\p{N}]+/gu)?.join(" ") || "";

function decodeAttribute(s) {
  return s.replace(/&(?:amp|quot|apos|lt|gt|#\d+|#x[\da-f]+);/gi, (entity) => {
    const key = entity.slice(1, -1).toLowerCase();
    const named = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">" };
    if (key in named) return named[key];
    const code = key.startsWith("#x") ? parseInt(key.slice(2), 16) : parseInt(key.slice(1), 10);
    return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : entity;
  });
}

function citationXML(html, doi) {
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    const attrs = {};
    for (const match of tag.matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/gs)) {
      attrs[match[1].toLowerCase()] = decodeAttribute(match[3]);
    }
    if (attrs.name?.toLowerCase() !== "citation_xml_url" || !attrs.content) continue;
    const url = new URL(attrs.content);
    if (url.protocol !== "https:" || url.hostname !== "www.frontiersin.org" || url.port || url.username || url.password || url.search || url.hash) continue;
    const match = url.pathname.match(/^\/journals\/[a-z0-9-]+\/articles\/(10\.3389\/[a-z0-9.-]+)\/xml$/i);
    if (match && match[1].toLowerCase() === doi.toLowerCase()) return url.href;
  }
  return null;
}

async function resolvePublisherKeywords(text, parseArticle, boundedFetch, fetcher = fetch, signal = AbortSignal.timeout(8e3)) {
  if (text.length < 400) return null;
  const lines = text.split(/\n\s*\n/);
  if (lines.length < 2 || lines[0].length < 20 || lines[0].length > 240) return null;
  const title = lines[0];
  const searchURL = `${CROSSREF}?${new URLSearchParams({ "query.title": title, rows: "2" })}`;
  const result = JSON.parse(await boundedFetch(searchURL, fetcher, signal));
  const item = (result.message?.items || []).find((record) =>
    /^10\.3389\/[a-z0-9.-]+$/i.test(record.DOI || "") && normalize(record.title?.[0] || "") === normalize(title));
  if (!item) return null;
  const doi = item.DOI.toLowerCase();
  const pageURL = `https://www.frontiersin.org/articles/${doi}/full`;
  const html = await boundedFetch(pageURL, fetcher, signal);
  const sourceURL = citationXML(html, doi);
  if (!sourceURL) return null;
  const article = parseArticle(await boundedFetch(sourceURL, fetcher, signal));
  if (!article || article.doi?.toLowerCase() !== doi || normalize(article.title) !== normalize(title)) return null;
  if (![article.abstract, ...(article.abstract_variants || [])].some(abstract =>
    normalize(text) === normalize(article.title + " " + abstract))) return null;
  return { ...article, pmcid: null, source_url: sourceURL, search_url: searchURL,
    publisher_url: pageURL, source_provider: "Frontiers publisher XML; Crossref exact-title discovery",
    match: "complete_title_and_abstract" };
}

export { resolvePublisherKeywords, citationXML };
