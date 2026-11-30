// Original NIMH research summaries only; never images, linked papers or model prose.
import { readSource, matcher, articleOrder } from './search-baseline.mjs';
import { fitsPublicationWindow } from './publication-time.mjs';

const SOURCE = {
  name: 'National Institute of Mental Health',
  url: 'https://www.nimh.nih.gov/news/science-updates',
  license: 'Public domain (original NIMH text only)',
  license_url: 'https://www.nimh.nih.gov/site-info/policies#part_2718',
  terms_url: 'https://www.nimh.nih.gov/site-info/policies#part_2718',
};
const CONTEXT = 'National Institute of Mental Health (NIMH), National Institutes of Health (NIH)';
function clean(value) {
  return String(value || '').replace(/<[^>]*>/g, ' ').replace(/&#(?:x([a-f\d]+)|(\d+));/gi, (m, h, d) => {
    const n = parseInt(h || d, h ? 16 : 10);
    return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : m;
  }).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}
function attrs(tag) {
  return Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/g)].map(m => [m[1].toLowerCase(), clean(m[3])]));
}
function nimhTopic(query) {
  return /(?:^|[^\p{L}\p{N}])(?:nimh|nih|national\s+institutes?\s+of\s+(?:mental\s+)?health|mental\s+health|depression|suicides?|bipolar|psychosis|memory|memories)(?=$|[^\p{L}\p{N}])/iu.test(query);
}
function parseIndex(html, fetchedAt) {
  const section = /<dl\b[^>]*class="aggregator_news"[^>]*>([\s\S]*?)<\/dl>/i.exec(html)?.[1];
  if (!section) throw new Error('NIMH research-news index unavailable');
  const chunks = section.split(/<div\b[^>]*class="aggregated_container clearfix"[^>]*>/i).slice(1, 11);
  return chunks.map(chunk => {
    const link = /<a\b[^>]*class="aggregated_term_news_link"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i.exec(chunk);
    const stamp = /<time\b[^>]*datetime="(\d{4}-\d{2}-\d{2})"[^>]*>([\s\S]*?)<\/time>/i.exec(chunk);
    const description = clean(/<div\b[^>]*class="aggregated_desc_news_summary"[^>]*>([\s\S]*?)<\/div>/i.exec(chunk)?.[1]);
    const type = clean(stamp?.[2]).split('•').pop()?.trim();
    if (!link || !stamp || !['Research Highlight', 'Media Advisory'].includes(type) || !description || description.length > 600) return null;
    const url = new URL(link[1], SOURCE.url);
    if (url.origin !== 'https://www.nimh.nih.gov' || !url.pathname.startsWith('/news/science-updates/') || url.search || url.hash) return null;
    const date = stamp[1];
    if (!Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) return null;
    return { title: clean(link[2]), url: url.href, published_at: date, publication_date_original: date,
      date_precision: 'day', publication_date_basis: 'NIMH original article calendar dateline; no time of day asserted',
      description, topic_excerpt: description, source: SOURCE.name, source_feed: SOURCE.url,
      source_content_type: type, fetched_at: fetchedAt, author: null, license: SOURCE.license,
      license_url: SOURCE.license_url, terms_url: SOURCE.terms_url, publisher_context: CONTEXT };
  }).filter(Boolean);
}
function originalSummary(item, html) {
  const main = /<article\b[^>]*id="main_content_inner"[^>]*>([\s\S]*?)<\/article>/i.exec(html)?.[1] || '';
  const title = clean(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(main)?.[1]);
  const date = /<time\b[^>]*class="pagestamp_news_time"[^>]*datetime="(\d{4}-\d{2}-\d{2})"/i.exec(main)?.[1];
  let canonical, summary;
  for (const tag of html.match(/<(?:meta|link)\b[^>]*>/gi) || []) {
    const a = attrs(tag);
    if (a.rel === 'canonical') canonical = a.href;
    if (a.name === 'description') summary = a.content;
  }
  return canonical === item.url && title === item.title && date === item.published_at && summary === item.description;
}
async function nimh(query, window, budget, knownItems) {
  const result = await readSource(SOURCE.url, 'html', 4500, 300_000, budget, true);
  const checked = [{ source: SOURCE.name, url: SOURCE.url, fetched_at: result.fetched_at,
    license: SOURCE.license, terms_url: SOURCE.terms_url, cache_max_age_seconds: 300,
    coverage_limit: 'One ten-record visible research index and at most three original title/date/summary checks; may be archival, not exhaustive' }];
  const matches = matcher(query), items = [], errors = [];
  const candidates = parseIndex(result.body, result.fetched_at).filter(a => Date.parse(a.published_at) <= Date.now() &&
    (!window || fitsPublicationWindow(a, Date.parse(window.start), Date.parse(window.end))) &&
    matches(`${a.title}\0${a.description}\0${CONTEXT}`)).map(a => {
      const direct = matches(`${a.title}\0${CONTEXT}`);
      return { ...a, match_scope: direct ? 'title_or_publisher' : 'description',
        relevance_tier: Date.now() - Date.parse(a.published_at) > 30 * 86400000 ? 2 : 0,
        age_days: Math.floor((Date.now() - Date.parse(a.published_at)) / 86400000) };
    }).sort(articleOrder);
  let reads = 0;
  for (const item of candidates) {
    if (reads >= 3 || budget.fetches + budget.cacheCalls >= 38) break;
    if (![...knownItems, ...items, item].sort(articleOrder).slice(0, 5).some(a => a.url === item.url)) continue;
    reads++;
    try {
      const page = await readSource(item.url, 'html', 4500, 300_000, budget, true);
      checked.push({ source: SOURCE.name, url: item.url, fetched_at: page.fetched_at,
        license: SOURCE.license, terms_url: SOURCE.terms_url, cache_max_age_seconds: 300 });
      if (!originalSummary(item, page.body)) throw new Error('Original NIMH title/date/summary does not agree with index');
      items.push({ ...item, publication_date_source: item.url, metadata_fetched_at: page.fetched_at,
        original_text_verified: true, verification_url: item.url, verified_at: page.fetched_at });
    } catch (error) { errors.push({ source: SOURCE.name, url: item.url, error: String(error.message || error) }); }
  }
  return { items, checked, errors };
}
export { nimh, nimhTopic, parseIndex, originalSummary };
