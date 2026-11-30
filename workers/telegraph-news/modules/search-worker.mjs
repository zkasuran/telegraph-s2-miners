// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// v12: verified publication precision, UTC normalization, and temporal bounds.
import baseline, { matcher, topicExcerpt, extractQuery, isNewsArticle, articleOrder, OPTECH_NOTICE } from './search-baseline.mjs';
import { RetrievalBudget } from './retrieval-budget.mjs';
import { normalizePublicationTime, fitsPublicationWindow } from './publication-time.mjs';
import { absoluteWindow } from './publication-window.mjs';
import { nimh, nimhTopic } from './nimh-news.mjs';

const HOST = 'https://telegraph-news.margyn.workers.dev';
const UA = 'telegraph-newswire-miner/12.0 (+https://github.com/zkasuran/telegraph-newswire-miner; licensed public news search)';
const TTL = 60_000;
const responses = new Map(), inflight = new Map();
const enrichment = new Map();
const enrichmentPending = new Map();
let nasaQueue = Promise.resolve();

function plain(value) {
  return String(value || '').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ').replace(/&#(?:x([a-f\d]+)|(\d+));/gi, (m, h, d) => {
      const n = parseInt(h || d, h ? 16 : 10);
      return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : m;
    }).replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
}
function queryFor(raw, isQuestion) {
  // Only strip recognizable news-request framing. Keep named entities and all
  // topic qualifiers intact; do not rewrite the caller's echoed canonical input.
  let s = String(raw || '').normalize('NFC').replace(/\s+/g, ' ').trim();
  // Only a complete news-request prefix is framing. In particular, "headlines"
  // in a question and "for" after "search the news" are not topic concepts.
  // Preserve every word of the remaining entity/event, including qualifiers.
  const newsRequest = /^(?:please\s+)?(?:what(?:'s| is| are)\s+(?:the\s+)?(?:(?:latest|recent|current|breaking)\s+)?(?:news|headlines|reports|stories|updates)\s+(?:on|about|regarding|for)\s+|(?:search|look)\s+(?:the\s+)?news\s+(?:for|on|about|regarding)\s+)(.+)$/i.exec(s);
  const displayRequest = /^(?:(?:can|could|would)\s+you\s+)?(?:please\s+)?(?:show(?:\s+me)?|give\s+me|list|find)\s+(?:the\s+)?(?:(?:latest|recent|current|breaking)\s+)?(?:news|headlines|reports|stories|updates)\s+(?:on|about|regarding|for)\s+(.+)$/i.exec(s);
  const completeRequest = newsRequest || displayRequest;
  if (completeRequest) s = completeRequest[1].replace(/[?!.]+$/, '').trim();
  const framed = s.replace(/^(?:(?:the\s+)?(?:latest|recent|current|breaking)\s+)?news\s+(?:on|about|regarding)\s+/i, '');
  const trailing = framed.replace(/^(?:the\s+)?(?:latest|recent|current|breaking)\s+(.+?)\s+news(?:\s+updates)?$/i, '$1');
  return entityQuery(extractQuery(trailing, isQuestion));
}
function entityQuery(value) {
  // These are query/entity aliases, not generated news. Use one discovery form
  // for equivalent country requests, while compact() echoes the original input.
  // Only standalone lowercase "us" is an entity; never rewrite a pronoun inside
  // arbitrary topic prose. Dotted acronyms are consumed as a whole, not u/s words.
  // A caller's literal phrase must survive entity aliases unchanged. Process
  // only unquoted spans, preserving the original quote marks and contents.
  const quoted = String(value).match(/"[^"\n]*"|“[^”\n]*”/gu);
  if (quoted) return String(value).split(/("[^"\n]*"|“[^”\n]*”)/gu)
    .map(span => /^(?:"[^"\n]*"|“[^”\n]*”)$/u.test(span) ? span : entityQuery(span)).join('');
  let s = String(value);
  s = s.replace(/\bUnited\s+States(?:\s+of\s+America)?\b|\bU\.S\.(?:A\.?)?/gi, 'United States')
    .replace(/\bUnited\s+Kingdom\b|\bU\.K\./gi, 'UK')
    .replace(/\bEuropean\s+Union\b/gi, 'European Union')
    .replace(/\b(?:USA|US)\b(?!\s*\$|\s+Today\b)/g, 'United States').replace(/\bEU\b/g, 'European Union');
  if (/^(?:us|usa|u\.s\.?|u\.s\.a\.?)$/i.test(s)) s = 'United States';
  else if (/^(?:uk|u\.k\.?)$/i.test(s)) s = 'UK';
  else if (/^eu$/i.test(s)) s = 'European Union';
  // Singular/plural search morphology is not a different regulatory topic.
  // Preserve literal quoted names and domain names such as Regulations.gov.
  return s.replace(/"[^"\n]*"|“[^”\n]*”|\bregulations\b(?![./])/gi,
    value => /["“]/.test(value) ? value : 'regulation');
}
function rollingSuffix(value) {
  const match = /(?:^|\s+)(?:(?:in|over|during|within|from)\s+)?(?:the\s+)?(?:past|last)\s+(?:([+-]?\d+(?:\.\d+)?)\s+)?(weeks?|days?|hours?)[?!.]*$/i.exec(value);
  if (!match) return null;
  const topic = value.slice(0, match.index).trim();
  if ((topic.match(/"/g) || []).length % 2 || (topic.match(/“/g) || []).length !== (topic.match(/”/g) || []).length) return null;
  // Bare singular week is the established shorthand for a rolling seven days.
  const unit = match[2].toLowerCase();
  if (match[1] == null && unit !== 'week') return null;
  const n = match[1] == null ? 1 : Number(match[1]);
  const hours = unit.startsWith('hour');
  const size = unit.startsWith('week') ? 7 * n : n;
  return { topic, size, hours, valid: (match[1] == null || /^\d{1,3}$/.test(match[1])) && size >= 1 && size <= (hours ? 168 : 365) };
}

function todaySuffix(value) {
  if (/\bUSA\s+Today(?:\s+in\s+UTC)?[?!.]*$/i.test(value)) return null;
  const match = /\s+(?:today|on\s+this\s+day)(?:\s+in\s+UTC)?[?!.]*$/i.exec(value);
  if (!match) return null;
  const topic = value.slice(0, match.index);
  return (topic.match(/"/g) || []).length % 2 || (topic.match(/“/g) || []).length !== (topic.match(/”/g) || []).length ? null : match;
}

function requestWindow(raw, isQuestion, now = Date.now()) {
  // Date phrases are constraints, never topical words, and never silently
  // discarded. UTC is explicit because no timezone is in the request schema.
  let value = String(raw || '').normalize('NFC').replace(/\s+/g, ' ').trim();
  const explicit = absoluteWindow(value, now);
  if (explicit) {
    if (rollingSuffix(explicit.query) || todaySuffix(explicit.query)) throw new Error('Use one publication window.');
    return { query: queryFor(explicit.query, isQuestion), window: explicit.window };
  }
  let start = null, basis = null;
  const today = todaySuffix(value), rolling = rollingSuffix(value);
  if (today) {
    start = Date.parse(new Date(now).toISOString().slice(0, 10) + 'T00:00:00Z');
    basis = 'UTC today'; value = value.slice(0, today.index);
  } else if (rolling) {
    if (!rolling.valid) throw new Error('Use a positive integer period of at most 365 days, 52 weeks or 168 hours.');
    start = now - rolling.size * (rolling.hours ? 3600000 : 86400000);
    basis = `past ${rolling.size} ${rolling.hours ? 'hours' : 'days'}`;
    value = rolling.topic;
  }
  if (start !== null && !value) throw new Error('A topic or entity is required with publication dates.');
  if (start !== null && (rollingSuffix(value) || todaySuffix(value) || absoluteWindow(value, now))) throw new Error('Use one publication window.');
  return { query: queryFor(value, isQuestion), window: start === null ? null : {
    start: new Date(start).toISOString(), end: new Date(now).toISOString(), basis,
    timezone: 'UTC', date_field: 'original publication, not update time' } };
}
function spaceTopic(query) {
  return /(?:^|[^\p{L}\p{N}])(?:nasa|artemis|space|mars|moon|lunar|astronauts?|satellites?|jupiter|europa|hubble|webb)(?=$|[^\p{L}\p{N}])/iu.test(query);
}
function nasaNewsDocument(link, query) {
  // Publisher URL sections identify proposal/reference collections. Publication
  // of a proposal is not a report that the proposed result has been achieved.
  const pathname = new URL(link).pathname.toLowerCase();
  if (pathname.includes('/directorates/stmd/niac/'))
    return /\b(?:niac|proposals?|studies|selections?|funding|grants?|concepts?)\b/i.test(query);
  if (pathname.includes('/organizations/ochmo/') && pathname.includes('assessment'))
    return /\b(?:ochmo|assessments?|sulfide|h2s|medical|toxicology)\b/i.test(query);
  return true;
}
async function readJSON(url, budget) {
  const hit = enrichment.get(url);
  const age = hit && Date.now() - Date.parse(hit.fetchedAt);
  if (hit && age >= 0 && age < TTL) return hit;
  if (enrichmentPending.has(url)) return enrichmentPending.get(url);
  const read = (async () => {
    const sharedKey = new Request(HOST + '/__enrichment_cache/v12/' + encodeURIComponent(url));
  try {
     const saved = await budget.cache('match', sharedKey), cached = saved && await saved.json();
    const age = cached && Date.now() - Date.parse(cached.fetchedAt);
    if (cached?.body && !cached.body.error && age >= 0 && age < TTL) {
      if (enrichment.size >= 32 && !enrichment.has(url)) enrichment.delete(enrichment.keys().next().value);
      enrichment.set(url, cached);
      return cached;
    }
  } catch { /* Optional cache outage does not hide live availability. */ }
  const task = nasaQueue.catch(() => {}).then(async () => {
    let r;
    for (let attempt = 0; attempt < 2; attempt++) {
       r = await budget.fetch(url, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(4500) });
       if (r.ok || attempt || ![429, 502, 503, 504].includes(r.status)) break;
       await r.body?.cancel();
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
     if (!r.ok) { await r.body?.cancel(); throw new Error(`HTTP ${r.status}`); }
    const body = await r.text();
    if (body.length > 2_000_000) throw new Error('Source response too large');
    const value = { body: JSON.parse(body), fetchedAt: new Date().toISOString() };
    if (value.body.error) throw new Error('Source API error');
    if (enrichment.size >= 32) enrichment.delete(enrichment.keys().next().value);
    enrichment.set(url, value);
     try { await budget.cache('put', sharedKey, new Response(JSON.stringify(value), { headers: { 'cache-control': 'public, max-age=60' } })); }
    catch { /* Valid source body remains usable without cache. */ }
    return value;
  }).finally(() => new Promise(resolve => setTimeout(resolve, 100)));
  // Finish pacing before responding. A timer left behind after a Cloudflare
  // request returns can be suspended, stranding the next request's queue.
  nasaQueue = task.then(() => {}, () => {});
  return task;
  })();
  enrichmentPending.set(url, read);
  try { return await read; } finally { enrichmentPending.delete(url); }
}
function nasaSearchURL(query, window, contentType = 'posts', host = 'www.nasa.gov') {
  // NASA's public /types registry declares News Release separately from Posts.
  // Search only these two news collections, never pages or reference catalogs.
  if (!['posts', 'press-release'].includes(contentType) || !['www.nasa.gov', 'science.nasa.gov'].includes(host) ||
      host === 'science.nasa.gov' && contentType !== 'posts') throw new Error('Unsupported NASA news collection');
  const url = new URL('https://' + host + '/wp-json/wp/v2/' + contentType);
  url.search = new URLSearchParams({ search: query, per_page: '10', order: 'desc', orderby: 'date',
    _fields: 'id,date_gmt,modified_gmt,link,title,excerpt,content,categories,class_list' });
  // Science abstracts can omit the literal search topic. Return a bounded
  // original paragraph establishing relevance, rather than inventing a summary.
  if (host === 'science.nasa.gov') url.searchParams.set('_fields', 'id,date_gmt,modified_gmt,link,title,excerpt,content,categories,class_list');
  if (window) {
    // WordPress filters provider-local publication dates. Pad the discovery
    // interval by one day on each side, then require the original date_gmt to
    // fit the exact UTC window below. Bounds never become a claimed date.
    const minimum = Date.parse('0001-01-02T00:00:00Z');
    const start = Date.parse(window.start), end = Date.parse(window.end);
    // A search can match body text absent from its short excerpt. Retain that
    // fetched prose to require one actual sentence containing all concepts.
    url.searchParams.set('_fields', 'id,date_gmt,modified_gmt,link,title,excerpt,content,categories,class_list');
    if (start >= minimum) url.searchParams.set('after', new Date(Math.floor(start / 86400000) * 86400000 - 86400000).toISOString());
    url.searchParams.set('before', new Date((Math.floor(end / 86400000) + 2) * 86400000).toISOString());
  }
  return url.href;
}
function scienceTopic(query) {
  // Discovery only: all original query concepts and publication bounds are still
  // required below. This complements NASA's main-site catalog with its distinct
  // public Science news collection, not pages or educational resource catalogs.
  return /(?:^|[^\p{L}\p{N}])(?:exoplanets?|gravitational\s+waves?|webb|hubble|chandra|roman|lisa|tess|astronomy|astrophysics|galax(?:y|ies)|nebulae?|black\s+holes?)(?=$|[^\p{L}\p{N}])/iu.test(query);
}
function scienceNewsDocument(link, query) {
  const path = new URL(link).pathname;
  // Only dated research/mission reports. Do not treat night-sky guides, event
  // schedules, proposal solicitations or timeless listicles as breaking news.
  if (/space-apps-challenge/.test(path) && !/\bspace\s+apps\b/i.test(query)) return false;
  if (/fellowships?/.test(path) && !/\b(?:fellowships?|postdoctoral|awards?|funding)\b/i.test(query)) return false;
  return /^\/(?:missions|science-research|universe)\//.test(path) &&
    (!/\/\d+-things(?:-|\/)/.test(path) || /\b(?:things|guides?|lists?|resources?)\b/i.test(query));
}
function translationOriginal(post) {
  // NASA's public category 12105 is "NASA en español" (slug es). Its l10n
  // meta incorrectly says en-US on the fetched Spanish release, so do not use
  // that field. Only the publisher's explicit original-language link establishes
  // equivalence; no translated headline or inferred event identity is generated.
  if (!post.categories?.includes(12105) && !post.class_list?.includes('category-es')) return null;
  for (const paragraph of String(post.content?.rendered || '').match(/<p\b[^>]*>[\s\S]*?<\/p>/gi) || []) {
    if (!/^Read this (?:news )?release in English\b/.test(plain(paragraph))) continue;
    const link = /<a\b[^>]*href="([^"]+)"/i.exec(paragraph)?.[1];
    try {
      const url = new URL(link);
      if (url.protocol === 'https:' && url.hostname === 'www.nasa.gov' && url.pathname.startsWith('/news-release/') &&
          !url.username && !url.password && !url.search && !url.hash && url.href !== post.link) return url.href;
    } catch { /* A malformed link cannot establish a translation relationship. */ }
  }
  return null;
}
async function nasa(query, budget, window, contentType = 'posts', host = 'www.nasa.gov') {
  const url = new URL(nasaSearchURL(query, window, contentType, host));
   const { body: posts, fetchedAt } = await readJSON(url.href, budget), feed = url.href;
  if (!Array.isArray(posts)) throw new Error('Invalid NASA posts response');
  const matches = matcher(query), now = Date.now();
  const articles = posts.map(p => {
    // The Science publisher uses these named HTML entities in its actual
    // excerpts. Decode them before normal markup removal and quotation.
    const scienceText = value => plain(String(value || '').replace(/&(hellip|mdash|ndash|lsquo|rsquo|ldquo|rdquo);/g,
      (_, entity) => ({ hellip: '…', mdash: '—', ndash: '–', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”' })[entity]));
    const clean = host === 'science.nasa.gov' ? scienceText : plain;
    const title = clean(p.title?.rendered), description = clean(p.excerpt?.rendered).slice(0, 300);
    // WordPress search can match a report's body when its title and short
    // excerpt omit the topic. Accept that match only with one fetched sentence
    // containing all query concepts, for undated as well as dated searches.
    // Publisher identity already participates in title/excerpt matching. Apply
    // it consistently to body evidence, while keeping every non-publisher query
    // concept in one original sentence. Quoted multiword phrases stay literal.
    const bodyExcerpt = topicExcerpt(p.content?.rendered || '', value => matches(`${value}\0NASA`));
    const titleHit = matches(`${title}\0NASA`), descriptionHit = matches(`${title}\0${description}\0NASA`);
    // WordPress explicitly identifies date_gmt as GMT. This is a source-specific
    // UTC declaration, never a general fallback for unzoned feed timestamps.
    const original = typeof p.date_gmt === 'string' ? p.date_gmt : '';
    const date = /Z$/.test(original) ? original : original + 'Z';
    const normalized = normalizePublicationTime(date), t = Date.parse(normalized.published_at), link = new URL(p.link);
    if (!Number.isFinite(t) || t > now || link.protocol !== 'https:' || link.hostname !== host ||
        host === 'science.nasa.gov' && !scienceNewsDocument(link.href, query) ||
        !isNewsArticle({ source: 'NASA', url: link.href }, query) || !nasaNewsDocument(link.href, query) ||
        !titleHit && !descriptionHit && !bodyExcerpt || window &&
        !fitsPublicationWindow({ published_at: normalized.published_at, date_precision: normalized.date_precision,
          fetched_at: fetchedAt }, Date.parse(window.start), Date.parse(window.end))) return null;
    return { title, url: link.href, published_at: new Date(t).toISOString(),
      publication_date_original: p.date_gmt, date_precision: normalized.date_precision, description,
      publication_date_field: 'date_gmt', publication_date_basis: 'WordPress publication date in GMT',
      publication_timezone: 'GMT (date_gmt field)', publication_time_normalization: normalized.normalization_status,
      topic_excerpt: window || host === 'science.nasa.gov' ? bodyExcerpt || topicExcerpt(description, matches) : topicExcerpt(description, matches) || bodyExcerpt, source: 'NASA', author: null,
      source_feed: feed, source_content_type: contentType, fetched_at: fetchedAt, license: 'NASA factual-use permission',
      license_url: 'https://www.nasa.gov/nasa-brand-center/images-and-media/',
      terms_url: 'https://www.nasa.gov/nasa-brand-center/images-and-media/',
      match_scope: titleHit ? 'title_or_publisher' : descriptionHit ? 'description' : 'article_body',
      relevance_tier: now - t > 30 * 86400000 ? 2 : titleHit || descriptionHit ? 0 : 1, age_days: Math.floor((now - t) / 86400000),
      translation_original_url: host === 'www.nasa.gov' ? translationOriginal(p) : null };
  }).filter(Boolean);
  const byURL = new Map(articles.map(a => [a.url, a])), translations = [];
  if (!/\b(?:spanish|español|espanol|castellano)\b/i.test(query)) for (const article of articles) {
    const original = byURL.get(article.translation_original_url);
    if (!original) continue; // Never discard the only verified reporting.
    original.alternate_language_versions = [...(original.alternate_language_versions || []), {
      url: article.url, language: 'es', published_at: article.published_at,
      basis: 'NASA category es and explicit Read this release in English link' }];
    byURL.delete(article.url);
    translations.push({ original_url: original.url, translation_url: article.url });
  }
  return { articles: [...byURL.values()], translations, checked: { source: 'NASA', url: feed, source_content_type: contentType, fetched_at: fetchedAt,
    license: 'NASA factual-use permission', terms_url: 'https://www.nasa.gov/nasa-brand-center/images-and-media/' } };
}
async function governmentDates(body, query, budget) {
  const matches = matcher(query), articles = [];
  for (const a of body.articles) {
    if (a.source !== 'GOV.UK' || a.publication_date_source && a.metadata_fetched_at) { articles.push(a); continue; }
    const url = 'https://www.gov.uk/api/content' + new URL(a.url).pathname;
    try {
       const { body: content, fetchedAt } = await readJSON(url, budget);
      if (!['news_story', 'press_release'].includes(content.document_type) || content.base_path !== new URL(a.url).pathname ||
          !Number.isFinite(Date.parse(content.first_published_at))) throw new Error('Invalid government publication metadata');
      const title = plain(content.title), description = plain(content.description).slice(0, 300);
      const topic = topicExcerpt(content.details?.body || '', matches);
      const titleHit = matches(`${title}\0GOV.UK`), descriptionHit = matches(`${title}\0${description}\0GOV.UK`);
      const t = Date.parse(content.first_published_at);
      body.sources_checked.push({ source: 'GOV.UK', url, fetched_at: fetchedAt, license: a.license, terms_url: a.terms_url });
      if (t > Date.now() || !titleHit && !descriptionHit && !topic) continue;
      articles.push({ ...a, title, description, topic_excerpt: topic,
        published_at: new Date(t).toISOString(), publication_date_original: content.first_published_at,
        publication_date_source: url, index_public_timestamp: a.published_at,
        updated_at: content.public_updated_at || null, content_source: url, metadata_fetched_at: fetchedAt,
        match_scope: titleHit ? 'title_or_publisher' : descriptionHit ? 'description' : 'article_body',
        relevance_tier: Date.now() - t > 30 * 86400000 ? 2 : titleHit || descriptionHit ? 0 : 1,
        age_days: Math.floor((Date.now() - t) / 86400000) });
    } catch (e) {
      // An unverified index update is not presented as a publication date.
      body.source_errors.push({ source: 'GOV.UK', url, error: String(e.message || e) });
    }
  }
  body.articles = articles.sort(articleOrder);
}
function compact(answer, query, requested) {
  const items = answer.articles;
  // Quotes are taken verbatim from fetched titles/excerpts. Truncation is marked.
  // Per-article licences/bylines remain in both the answer and structured records.
  const lines = items.map((a, i) => {
    const topicQuote = a.topic_excerpt || a.description;
    const decision = a.statement_publication_day_verified && a.statement_decision_excerpt;
    const quote = decision && decision.includes(topicQuote) ? decision : topicQuote;
    const decisionQuote = decision && quote !== decision ? ` Committee decision quoted: "${decision}"` : '';
    // Archive discovery can match a qualifier late in the verified sentence.
    // Keep that whole already-bounded passage, rather than removing the very
    // words establishing why an otherwise non-obvious title matches the query.
    // Upstream already bounds a topic passage to 600 characters. Preserve the
    // fetched passage: another 180-character cut can remove its topic/qualifier
    // or split a word. Source descriptions may themselves be short excerpts.
    const renderedQuote = quote && !/[.!?…]["”']?$/.test(quote) ? quote + '…' : quote;
    const dateline = a.date_precision === 'day' ? `${a.published_at.slice(0, 10)} (date only)` : a.published_at;
    return `[${i + 1}] ${a.source}; published ${dateline}: "${a.title}".${a.relevance_tier === 2 ? ' Archive (>30 days old).' : ''}${a.match_scope === 'article_body' ? ' Background mention.' : ''}${quote ? ` Publisher excerpt: "${renderedQuote}"` : ''}${decisionQuote}`;
  });
  // Keep source metadata in numbered references, so readers can see the actual
  // reports before long URL slugs. Every original date, URL and byline remains
  // associated with the same citation; no reporting or factual claim is added.
  const references = items.map((a, i) => `[${i + 1}] ${a.source}${a.author ? `; ${a.author}` : ''}; published ${a.published_at}${a.date_precision === 'day' ? ' (date only; time of day unknown)' : ''}. ${a.url}`);
  // Every original link/byline remains next to its report. Group identical
  // publisher/licence credits once rather than repeating long licence URLs.
  const credits = [...new Set(items.map(a => `${a.source}: ${a.license} (${a.license_url})`))].join('\n');
  const summary = items.length ? `Dated reports matching ${JSON.stringify(requested || query)} from the checked publishers:\n${lines.join('\n')}\n\nSource references:\n${references.join('\n')}\n\nPublisher licences:\n${credits}`
    : answer.retrieval_status === 'unavailable' ? 'The news sources could not be read; no news result is asserted.'
      : `No dated matching reports for "${query}" were found in the checked sources.`;
  const window = answer.requested_window;
  const scope = window ? `Requested publication window: ${window.start} to ${window.end} (${window.basis}; UTC). Publication dates, not update times, are used.\n\n` : '';
  answer.answer = `${scope}${summary}\n\nChecked: ${[...new Set(answer.sources_checked.map(s => s.source))].join(', ') || 'none'}. Recent reports precede archives; direct title/description matches precede background mentions within both age groups; newest within each group.${answer.source_errors.length ? ` ${answer.source_errors.length} source reads failed.` : ''} Publisher wording is quoted, with abridgments marked; no endorsement implied. Contains public sector information licensed under the Open Government Licence v3.0.`;
  if (answer.catalog_fallbacks?.length) answer.answer += ' EC fallback coverage is limited to the smaller fifteen-report official feed; the larger catalog read failed.';
  if (items.length && answer.sources_checked.some(s => s.source === 'Global Voices' && new URL(s.url).searchParams.has('monthnum')))
    answer.answer += ' Global Voices archive discovery checks at most ten reports per closed calendar month across at most three months; it is not exhaustive.';
  if (items.some(a => a.source === 'GOV.UK') && answer.sources_checked.some(s => s.source === 'GOV.UK' && new URL(s.url).searchParams.has('filter_public_timestamp')))
    answer.answer += ' GOV.UK archive discovery supplements the latest search with ten index matches and at most three original publication/body checks for a closed interval of at most 93 days. Index/update dates are never used as publication dates; coverage is not exhaustive.';
  if (items.some(a => a.source === 'Voice of America')) answer.answer += ' VOA is US-government-funded journalism; only original-VOA text with verified byline and publication metadata is included.';
  if (answer.sources_checked.some(s => s.source === 'National Institute of Mental Health')) answer.answer += ' NIMH coverage is one visible ten-record research index with at most three original title/date/summary checks; it may contain only archives and is not exhaustive. NIMH dates have day precision; images and linked research papers are not reproduced.';
  if (items.some(a => a.source === 'Bitcoin Optech')) {
    answer.license_notices = [{ source: 'Bitcoin Optech', text: OPTECH_NOTICE }];
    answer.answer += '\nBitcoin Optech covers technical developments, not price or market news. Newsletter dates have day precision.\n\n' + OPTECH_NOTICE;
  }
  answer.summary = answer.answer;
  answer.readings = lines.join('\n') + (references.length ? '\n\nSource references:\n' + references.join('\n') : '');
  answer.query = requested || query;
  answer.search_query = query;
  answer.sources = items.map(a => a.url);
  answer.result_count = items.length;
  const top = items[0];
  for (const [field, key] of [['headline', 'title'], ['source', 'source'], ['url', 'url'], ['published_at', 'published_at']]) answer[field] = top?.[key] || null;
  answer.published_unix = top && top.date_precision !== 'day' ? Math.floor(Date.parse(top.published_at) / 1000) : null;
  answer.published_unix_basis = top?.date_precision === 'day' ? 'unknown time of day; see published_at calendar date' : top ? 'normalized source publication instant in seconds' : 'no publication asserted';
  if (top) {
    // The publisher's own NCI abbreviation leaves room for a useful headline
    // within the canonical 80-character brief. Full attribution stays above.
    const briefSource = top.source === 'National Cancer Institute' ? 'NCI' : top.source;
    const chars = Array.from(top.title);
    const verbose = `${briefSource} reports: "`;
    const prefix = Array.from(verbose).length + chars.length + 2 <= 80 ? verbose : `${briefSource}: "`;
    const room = 80 - Array.from(prefix).length - 2;
    const title = chars.length <= room ? top.title : chars.slice(0, room - 1).join('').replace(/\s+\S*$/, '') + '…';
    answer.brief = room > 1 ? `${prefix}${title}".` : '';
  }
  answer.source_feed = [...new Set(items.map(a => a.source))].join(', ');
  answer.retrieval_status = !answer.sources_checked.length ? 'unavailable' : !items.length ? 'no_matches' : answer.source_errors.length ? 'partial' : 'ok';
  answer.on_topic = Boolean(items.length);
  answer.as_of = new Date().toISOString();
  return answer;
}
function makeResponse(value, head = false) {
  return new Response(head ? null : JSON.stringify(value), { status: value.retrieval_status === 'unavailable' ? 503 : 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store',
       'access-control-allow-origin': '*', 'x-newswire-version': 'licensed-search-v56.0' } });
}
function expires(body) {
  // Respect the baseline's original 60s query / 300s catalog freshness bounds.
  let end = Date.now() + TTL;
  for (const s of body.sources_checked) {
    const url = new URL(s.url);
    const catalog = !url.search && /\/feed\/$|\/rss\.xml$/.test(url.pathname) || url.hostname === 'ec.europa.eu' ||
      url.hostname === 'www.eff.org' && url.pathname === '/rss/updates.xml' ||
      url.hostname === 'www.sec.gov' && url.pathname === '/news/pressreleases.rss' ||
      url.hostname === 'www.federalreserve.gov' && url.pathname === '/feeds/press_all.xml' ||
      url.hostname === 'bitcoinops.org' && url.pathname === '/feed.xml' ||
       url.hostname === 'www.cancer.gov' && ['/publishedcontent/rss/syndication/rss/ncinewsreleases.rss',
         '/publishedcontent/rss/news-events/cancer-currents-blog.rss'].includes(url.pathname);
    const metadata = url.hostname === 'www.gov.uk' && url.pathname.startsWith('/api/content/') ||
      url.hostname === 'www.nimh.nih.gov' && (url.pathname === '/news/science-updates' || url.pathname.startsWith('/news/science-updates/')) ||
      url.hostname === 'www.voanews.com' && (url.pathname === '/api/' || url.pathname.startsWith('/a/')) ||
      url.hostname === 'www.federalreserve.gov' && /^\/newsevents\/pressreleases\/monetary\d{8}[a-z]\.htm$/.test(url.pathname);
    end = Math.min(end, Date.parse(s.fetched_at) + (catalog || metadata ? 300_000 : 60_000));
  }
  for (const error of body.source_errors) if (error.retry_after) end = Math.min(end, Date.parse(error.retry_after));
  if (body.requested_window?.basis === 'UTC today') end = Math.min(end,
    Date.parse(body.requested_window.start) + 86400000);
  if (body.requested_window?.calendar_relative) end = Math.min(end,
    Date.parse(body.requested_window.valid_until));
  return end;
}
async function compute(request, query, requested, window, env, ctx, budget) {
  const inner = new URL(request.url); inner.pathname = '/news'; inner.search = new URLSearchParams({ query });
  if (window) { inner.searchParams.set('news_window_start', window.start); inner.searchParams.set('news_window_end', window.end); }
   const r = await baseline.fetch(new Request(inner), env, { newswireBudget: budget });
  if (r.status !== 200 && r.status !== 503) return { response: r };
  const body = await r.json();
   await governmentDates(body, query, budget);
  if (spaceTopic(query)) {
    // The rolling release feed is not the latest releases for a given topic.
    // Query both publisher news collections for undated and dated requests.
    // One bounded ten-record read per type, sequentially, with the existing
    // per-invocation quota and exact original date_gmt checks. A failed type
    // cannot discard verified results from the other collection.
    for (const contentType of ['posts', 'press-release']) {
      try {
        const extra = await nasa(query, budget, window, contentType);
        body.sources_checked.push(extra.checked);
        const items = new Map(body.articles.map(a => [a.url, a]));
        for (const a of extra.articles) {
          if (!items.has(a.url) && (!window || fitsPublicationWindow(a, Date.parse(window.start), Date.parse(window.end)))) items.set(a.url, a);
          else if (items.has(a.url) && a.alternate_language_versions) items.set(a.url, { ...items.get(a.url), alternate_language_versions: a.alternate_language_versions });
        }
        for (const pair of extra.translations) if (items.has(pair.original_url)) items.delete(pair.translation_url);
        body.articles = [...items.values()].sort(articleOrder).slice(0, 5);
      } catch (e) { body.source_errors.push({ source: 'NASA', url: nasaSearchURL(query, window, contentType), error: String(e.message || e) }); }
    }
  }
  if (scienceTopic(query)) {
    try {
      const extra = await nasa(query, budget, window, 'posts', 'science.nasa.gov');
      body.sources_checked.push({ ...extra.checked, publisher_site: 'NASA Science',
        coverage_limit: 'At most ten Science posts from one query; dated mission/research reports only' });
      const items = new Map(body.articles.map(a => [a.url, a]));
      for (const a of extra.articles) {
        // A duplicate main-site/Science report is never an independent source.
        if (!items.has(a.url)) items.set(a.url, { ...a, publisher_site: 'NASA Science' });
      }
      body.articles = [...items.values()].sort(articleOrder).slice(0, 5);
    } catch (e) { body.source_errors.push({ source: 'NASA', url: nasaSearchURL(query, window, 'posts', 'science.nasa.gov'), error: String(e.message || e) }); }
  }
  if (nimhTopic(query) && budget.fetches + budget.cacheCalls < 38) {
    try {
      const extra = await nimh(query, window, budget, body.articles);
      body.sources_checked.push(...extra.checked); body.source_errors.push(...extra.errors);
      const items = new Map(body.articles.map(a => [a.url, a]));
      for (const a of extra.items) if (!items.has(a.url)) items.set(a.url, a);
      body.articles = [...items.values()].sort(articleOrder).slice(0, 5);
    } catch (error) { body.source_errors.push({ source: 'National Institute of Mental Health',
      url: 'https://www.nimh.nih.gov/news/science-updates', error: String(error.message || error) }); }
  }
  if (window) {
    body.requested_window = window;
  }
  compact(body, query, requested);
   body.publication_metadata_cache_max_age_seconds = 300;
     // All factual reads and date verification are finished. Persistence is
     // optional and must belong to this invocation's lifetime, never an orphan
     // timer. Capture telemetry before scheduling; it is not a completed-write
     // count for the background phase. Without waitUntil, finish synchronously.
     if (ctx?.waitUntil) {
       body.retrieval_budget = { ...budget.snapshot(), source_persistence: 'scheduled',
         pending_source_cache_writes: budget.pendingWrites.size,
         measurement_phase: 'all source verification complete; optional persistence scheduled after this snapshot' };
       ctx.waitUntil(budget.flush());
     } else {
       await budget.flush();
       body.retrieval_budget = { ...budget.snapshot(), source_persistence: 'complete' };
     }
  return { body, expires_at: expires(body) };
}
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url), path = url.pathname.replace(/\/+$/, '') || '/';
    if (path !== '/news' && !path.startsWith('/news/')) return baseline.fetch(request, env, ctx);
    if (!['GET', 'HEAD'].includes(request.method)) return baseline.fetch(request, env, ctx);
    let raw, selected;
    try {
      if (path.startsWith('/news/')) raw = decodeURIComponent(path.slice(6));
      else {
        selected = ['query', 'q', 'search', 'question'].find(name => url.searchParams.get(name)?.trim());
        raw = selected ? url.searchParams.get(selected) : null;
      }
    }
    catch { return new Response(JSON.stringify({ error: 'invalid_query_encoding' }), { status: 400, headers: { 'content-type': 'application/json' } }); }
    if (Array.from(raw || '').length > 200) return new Response(JSON.stringify({ error: 'query_too_long' }), { status: 400, headers: { 'content-type': 'application/json' } });
    let parsed;
    try { parsed = requestWindow(raw, selected === 'question'); }
    catch (e) { return new Response(JSON.stringify({ error: 'invalid_publication_window', message: e.message }), {
      status: 400, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*' } }); }
    const { query, window } = parsed;
     const key = JSON.stringify([query, raw || query, window?.basis === 'UTC today' ? window.start : window?.basis,
       window?.calendar_relative ? [window.start, window.requested_end_exclusive] : null]),
           cacheKey = new Request(HOST + '/__answer_cache/v56.1/' + encodeURIComponent(key));
     const budget = new RetrievalBudget();
    let value = responses.get(key);
    if (!value || Date.now() >= value.expires_at) {
      try {
         const saved = await budget.cache('match', cacheKey);
        const cached = saved && await saved.json();
        if (cached && cached.expires_at > Date.now() && cached.expires_at <= Date.now() + TTL && cached.body?.intent === 'NEWS_SEARCH_GENERAL') value = cached;
      } catch { /* Optional cache outage falls through to live retrieval. */ }
    }
    if (value && Date.now() < value.expires_at) return makeResponse(value.body, request.method === 'HEAD');
    if (inflight.size >= 16 && !inflight.has(key)) return new Response(JSON.stringify({ error: 'busy' }), { status: 429 });
     if (!inflight.has(key)) inflight.set(key, compute(request, query, raw, window, env, ctx, budget));
    try { value = await inflight.get(key); } finally { inflight.delete(key); }
    if (value.response) return value.response;
    if (value.body.retrieval_status !== 'unavailable' && value.expires_at > Date.now()) {
      if (responses.size >= 32) responses.delete(responses.keys().next().value);
      responses.set(key, value);
      const seconds = Math.floor((value.expires_at - Date.now()) / 1000);
      if (seconds > 0 && globalThis.caches?.default) {
         const put = budget.cacheFinal('put', cacheKey, new Response(JSON.stringify(value), { headers: { 'cache-control': `public, max-age=${seconds}` } })).catch(() => {});
        if (ctx?.waitUntil) ctx.waitUntil(put); else await put;
      }
    }
    return makeResponse(value.body, request.method === 'HEAD');
  },
};
export { queryFor, entityQuery, plain, spaceTopic, expires, requestWindow, nasaSearchURL, nasaNewsDocument, scienceTopic, scienceNewsDocument, translationOriginal };
