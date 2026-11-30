// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// v12: concept-preserving search with standards-backed publication metadata.
import original from './worker.js';
import { RetrievalBudget } from './retrieval-budget.mjs';
import { publicationFields, fitsPublicationWindow } from './publication-time.mjs';

const UA = 'telegraph-newswire-miner/12.0 (+https://github.com/zkasuran/telegraph-newswire-miner; licensed public news search)';
const CACHE_MS = 60_000;
const CATALOG_CACHE_MS = 300_000;
const GOV = { name: 'GOV.UK', license: 'Open Government Licence v3.0', license_url: 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/', terms_url: 'https://www.gov.uk/help/terms-conditions' };
const VOA = { name: 'Voice of America', url: 'https://www.voanews.com/api/',
  license: 'Public domain (original VOA text only)', license_url: 'https://www.voanews.com/p/5338.html',
  terms_url: 'https://www.voanews.com/p/5338.html' };
const OPTECH = { name: 'Bitcoin Optech', url: 'https://bitcoinops.org/feed.xml',
  license: 'MIT', license_url: 'https://github.com/bitcoinops/bitcoinops.github.io/blob/master/LICENSE.txt',
  terms_url: 'https://bitcoinops.org/en/about/' };
const FED = { name: 'Federal Reserve', url: 'https://www.federalreserve.gov/feeds/press_all.xml',
  license: 'Public domain (original Board text only)',
  license_url: 'https://www.federalreserve.gov/disclaimer.htm',
  terms_url: 'https://www.federalreserve.gov/disclaimer.htm', max_items: 25,
  coverage_limit: 'At most 25 original Board announcements from one rolling press-release feed; no attachments or external materials' };
// Exact notice fetched from the publisher repository; included once per answer.
const OPTECH_NOTICE = `The MIT License (MIT)

Copyright (c) 2018 Bitcoin Optech contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;
const SOURCES = [
  { name: 'Global Voices', url: 'https://globalvoices.org/feed/', license: 'CC BY 3.0', license_url: 'https://creativecommons.org/licenses/by/3.0/', terms_url: 'https://globalvoices.org/about/global-voices-attribution-policy/' },
  { name: 'NASA', url: 'https://www.nasa.gov/news-release/feed/', license: 'NASA factual-use permission', license_url: 'https://www.nasa.gov/nasa-brand-center/images-and-media/', terms_url: 'https://www.nasa.gov/nasa-brand-center/images-and-media/' },
  { name: 'European Commission', url: 'https://ec.europa.eu/commission/presscorner/api/rss?language=en&pagesize=100', license: 'CC BY 4.0', license_url: 'https://creativecommons.org/licenses/by/4.0/', terms_url: 'https://commission.europa.eu/legal-notice_en' },
  { name: 'NIST', url: 'https://www.nist.gov/news-events/news/rss.xml', license: 'NIST non-SRD reuse permission', license_url: 'https://www.nist.gov/open/license', terms_url: 'https://www.nist.gov/open/license' },
  { name: 'EFF', url: 'https://www.eff.org/rss/updates.xml', license: 'CC BY 4.0', license_url: 'https://creativecommons.org/licenses/by/4.0/', terms_url: 'https://www.eff.org/copyright', content_encoding: 'escaped_html' },
  // Original Commission announcements, not issuer filings or linked materials.
  // Keep the publisher's bounded feed; no per-article scraping is required.
  { name: 'SEC', url: 'https://www.sec.gov/news/pressreleases.rss', license: 'US federal government work (17 USC 105)', license_url: 'https://www.copyright.gov/title17/92chap1.html#105', terms_url: 'https://www.copyright.gov/title17/92chap1.html#105', content_encoding: 'escaped_html', max_items: 25, coverage_limit: 'At most 25 official SEC press announcements from the public feed' },
];
// Publisher-documented news feeds. Text reuse permission excludes third-party
// graphics, logos and multimedia; only original RSS titles/descriptions are used.
const NCI = { name: 'National Cancer Institute',
  license: 'NCI copyright-free text reuse permission',
  license_url: 'https://www.cancer.gov/policies/copyright-reuse',
  terms_url: 'https://www.cancer.gov/policies/copyright-reuse', max_items: 10,
  coverage_limit: 'At most ten original NCI records per documented feed; no linked images or multimedia' };
const NCI_SOURCES = [
  { ...NCI, url: 'https://www.cancer.gov/publishedcontent/rss/syndication/rss/ncinewsreleases.rss', source_content_type: 'official news release' },
  { ...NCI, url: 'https://www.cancer.gov/publishedcontent/rss/news-events/cancer-currents-blog.rss', source_content_type: 'publisher research-news blog' },
];
function nciTopic(query) {
  // Discovery is scoped, not a claim that other health topics mean cancer.
  // Literal phrases and every caller qualifier are still checked by matcher().
  return /(?:^|[^\p{L}\p{N}])(?:cancers?|oncology|glioblastoma|tumou?rs?|ras|kras|nci|nih|national\s+cancer\s+institute|national\s+institutes\s+of\s+health|clinical\s+trials?)(?=$|[^\p{L}\p{N}])/iu.test(query);
}
const WIKINEWS = 'https://en.wikinews.org/w/api.php';
const SPACE_SOURCES = ['https://www.nasa.gov/blogs/feed/', 'https://www.nasa.gov/blogs/spacestation/feed/', 'https://www.nasa.gov/blogs/artemis/feed/']
  .map(url => ({ ...SOURCES[1], url }));
const cache = new Map();
const pending = new Map();
const failures = new Map();
const FAILURE_BACKOFF_MS = 30_000;
let cacheChars = 0;
const upstreamQueues = new Map();

function response(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store', 'access-control-allow-origin': '*',
      'x-newswire-version': 'licensed-search-v12.1',
  } });
}
function entities(value) {
  return String(value || '').replace(/&#(?:x([0-9a-f]+)|(\d+));/gi, (m, hex, dec) => {
    const n = parseInt(hex || dec, hex ? 16 : 10);
    return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : m;
  }).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&apos;|&#0*39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
}
function text(value) {
  // Remove markup after CDATA unwrapping; never expose scripts, images or HTML.
  return entities(String(value || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<(script|style|figure)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}
function pick(block, tag) {
  return new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'i').exec(block)?.[1] || '';
}
function absoluteUrl(value) {
  try {
    const u = new URL(value);
    return ['http:', 'https:'].includes(u.protocol) && !u.username && !u.password ? u.href : null;
  } catch { return null; }
}
function isNewsArticle(item, query) {
  if (item.source === NCI.name) {
    try {
      const url = new URL(item.url);
      return url.protocol === 'https:' && url.hostname === 'www.cancer.gov' &&
        /^\/news-events\/(?:press-releases|cancer-currents-blog)\/\d{4}\/[a-z0-9-]+$/.test(url.pathname) &&
        !url.search && !url.hash && !url.username && !url.password;
    } catch { return false; }
  }
  if (item.source === FED.name) {
    try {
      const url = new URL(item.url);
      return url.protocol === 'https:' && url.hostname === 'www.federalreserve.gov' &&
        /^\/newsevents\/pressreleases\/(?:orders|enforcement|monetary|other|bcreg)\d{8}[a-z]\.htm$/.test(url.pathname) &&
        !url.search && !url.hash && !url.username && !url.password;
    } catch { return false; }
  }
  if (item.source === 'Global Voices') {
    // Photo-roundup essays are resources, not topical event reports. The
    // January archive includes a "Photos from ..." essay whose incidental
    // Ukraine mention must not be promoted into a news-search report.
    try {
      if (/(?:photo-essays?|photos-from)-/i.test(new URL(item.url).pathname))
        return /\b(?:photos?|photographs?|pictures?|images?)\b/i.test(query);
    } catch { return false; }
  }
  if (item.source === OPTECH.name) {
    try {
      const url = new URL(item.url);
      return url.protocol === 'https:' && url.hostname === 'bitcoinops.org' &&
        /^\/en\/newsletters\/\d{4}\/\d{2}\/\d{2}\/$/.test(url.pathname) && !url.search &&
        (!url.hash || /^#[a-z0-9-]+$/.test(url.hash)) &&
        !url.username && !url.password;
    } catch { return false; }
  }
  if (item.source === 'SEC') {
    try {
      const url = new URL(item.url);
      return url.protocol === 'https:' && url.hostname === 'www.sec.gov' &&
        url.pathname.startsWith('/newsroom/press-releases/') && !url.username && !url.password;
    } catch { return false; }
  }
  if (item.source === 'European Commission') {
    let url;
    try { url = new URL(item.url); } catch { return false; }
    if (url.protocol !== 'https:' || url.hostname !== 'ec.europa.eu') return false;
    // Supporting reference documents should not displace the announcement they
    // explain. Still serve them when the caller specifically asks for resources.
    if (/\/detail\/en\/(?:fs|qanda|memo)_/i.test(url.pathname))
      return /\b(?:factsheets?|fact\s+sheets?|questions?|answers?|qanda|memos?|reference|resources?)\b/i.test(query);
    return true;
  }
  if (item.source !== 'NASA') return true;
  let url;
  try { url = new URL(item.url); } catch { return false; }
  if (url.protocol !== 'https:' || !['www.nasa.gov', 'science.nasa.gov'].includes(url.hostname)) return false;
  // A new photo upload is not a new reported event. Preserve photos and
  // engineering references when requested instead of silently changing intent.
  if (url.pathname.startsWith('/image-article/') || /\/apod\//i.test(url.pathname))
    return /\b(?:images?|photos?|photographs?|pictures?|apod)\b/i.test(query);
  if (/\/nesc\/tb-/i.test(url.pathname))
    return /\b(?:nesc|engineering|technical|bulletins?|resistors?|circuits?)\b/i.test(query);
  return true;
}
function parseFeed(xml, source, fetchedAt) {
  if (!/<(?:rss|feed)\b/i.test(xml)) throw new Error('not an RSS or Atom feed');
  const blocks = xml.match(/<(?:item|entry)\b[\s\S]*?<\/(?:item|entry)>/gi) || [];
  return blocks.map(block => {
    const dates = publicationFields(block, (b, field) => text(pick(b, field)), source);
    // Actual Global Voices archive RSS/REST midnight clocks disagree with the
    // original article's clock. Their common calendar day is supported; a
    // midnight publication instant is not. Preserve the raw publisher value.
    if (source.name === 'Global Voices' && dates.published_at?.endsWith('T00:00:00.000Z')) {
      dates.published_at = dates.published_at.slice(0, 10);
      dates.date_precision = 'day';
      dates.publication_date_basis = 'RSS midnight dateline; original time of day not established';
      dates.publication_time_normalization = 'publisher_calendar_date';
      dates.publication_timezone = null;
      dates.publication_local_offset_known = null;
    }
    // XML-escaped HTML is decoded once BEFORE markup removal. CDATA feeds
    // retain their existing path; literal markup never becomes an answer quote.
    const rawDescription = pick(block, 'description') || pick(block, 'summary');
    const prose = source.content_encoding === 'escaped_html' ? entities(rawDescription) : rawDescription;
    const description = text(prose);
    return {
      title: text(pick(block, 'title')),
      url: absoluteUrl(entities(/<link\b[^>]*href="([^"]+)"/i.exec(block)?.[1] || text(pick(block, 'link')))),
      ...dates,
      description: description.slice(0, 300),
      // NCI supplies an editorial RSS description, not full blog body content.
      // Classification must use that original summary before display truncation;
      // otherwise its late glioblastoma qualifier is mislabeled as background.
      ...(source.name === NCI.name ? { description_match_text: description } : {}),
      // Source body is used only to check term presence; it is not returned or summarized.
       match_text: source.content_encoding === 'escaped_html' ? prose : `${description}\n${pick(block, 'content:encoded')}`,
      author: text(pick(block, 'dc:creator') || pick(block, 'author')) || null,
      source: source.name, source_feed: source.url, fetched_at: fetchedAt,
      license: source.license, license_url: source.license_url, terms_url: source.terms_url,
      ...(source.source_content_type ? { source_content_type: source.source_content_type } : {}),
    };
  }).filter(item => item.title && item.url && item.published_at);
}
function escapeRegex(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function optechTopic(query) {
  return /(?:^|[^\p{L}\p{N}])(?:bitcoin|bitcoind|optech|lightning|taproot|miniscript|mempool|covenants?)(?=$|[^\p{L}\p{N}])/iu.test(query);
}
function parseOptechFeed(xml, fetchedAt) {
  if (!/<feed\b/i.test(xml)) throw new Error('not an Atom feed');
  const items = [];
  let newsletters = 0;
  for (const block of (xml.match(/<entry\b[\s\S]*?<\/entry>/gi) || []).slice(0, 20)) {
    const item = parseFeed('<feed>' + block + '</feed>', OPTECH, fetchedAt)[0];
    // Podcasts/transcripts carry different terms. Only the English newsletter
    // collection with its matching publisher dateline is admitted here.
    if (!item || !isNewsArticle(item, '') || !/^Bitcoin Optech Newsletter #\d+$/.test(item.title) || item.author !== OPTECH.name) continue;
    const day = new URL(item.url).pathname.slice('/en/newsletters/'.length, -1).replaceAll('/', '-');
    if (item.published_at !== day + 'T00:00:00.000Z') continue;
    const content = entities(pick(block, 'content'));
    const intro = text(pick(content, 'p'));
    if (!intro || /(?:Creative Commons|CC BY-SA)/i.test(text(content))) continue;
    if (++newsletters > 5) break;
    // A weekly issue title hides the actual news. Use the publisher's own News
    // section heading and deep link, retaining the enclosing issue title/date.
    // Never turn release lists, podcast transcripts or unrelated later sections
    // into headline claims. Scope matching to this individual report's prose.
    const news = /<h2\b[^>]*id="news"[^>]*>News<\/h2>([\s\S]*?)(?=<h2\b|$)/i.exec(content)?.[1] || '';
    const starts = [...news.matchAll(/<li\b[^>]*id="([a-z0-9-]+)"[^>]*class="anchor-list"[^>]*>/gi)];
    for (let i = 0; i < Math.min(3, starts.length); i++) {
      const section = news.slice(starts[i].index, starts[i + 1]?.index ?? news.length);
      const first = pick(section, 'p'), heading = text(pick(first, 'strong'));
      const prose = first.replace(/<a\b[^>]*class="anchor-list-link"[^>]*>[\s\S]*?<\/a>/i, '')
        .replace(/<strong\b[^>]*>[\s\S]*?<\/strong>/i, '');
      const description = text(prose);
      if (!heading || heading.length > 200 || !description) continue;
      items.push({ ...item, title: heading, url: item.url + '#' + starts[i][1],
        newsletter_title: item.title, newsletter_url: item.url,
        published_at: day, date_precision: 'day',
        publication_date_basis: 'Dated newsletter; Jekyll midnight is not a measured time of day',
        publication_time_normalization: 'publisher_calendar_date', publication_timezone: null,
        description: description.slice(0, 300), match_text: section,
        source_content_type: 'technical newsletter news section', publisher_context: 'Bitcoin technical developments; not a price or market-news feed' });
    }
  }
  return items.sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at));
}
function matcher(query, requireAll = true) {
  const normalize = value => String(value).normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
  // Explicit balanced double quotes mean literal phrases, not a bag of words.
  // Protect them before entity/category expansion and plural morphology. Only
  // whitespace and Unicode presentation are normalized, never the quoted facts.
  const phrases = [];
  let phraseMarker = '__phrase';
  // Internal tokens must never collide with a caller's literal search text.
  while (normalize(query).includes(phraseMarker)) phraseMarker += 'x';
  const protectedQuery = String(query).replace(/"([^"\n]+)"|“([^”\n]+)”/gu, (_, ascii, curly) => {
    const phrase = normalize(ascii || curly);
    if (!/[\p{L}\p{N}]/u.test(phrase)) return '';
    const index = phrases.push(phrase) - 1;
    return ` ${phraseMarker}${index}__ `;
  });
  const normalized = normalize(protectedQuery).replace(/["“”]/g, '');
  // Category abbreviations may expand, but every other query concept is required.
  const categories = {
    technology: ['technology', 'software', 'computing', 'cybersecurity', 'artificial intelligence'],
    tech: ['technology', 'software', 'computing', 'cybersecurity', 'artificial intelligence'],
    science: ['science', 'research', 'scientist', 'physics', 'biology', 'space'],
    health: ['health', 'medical', 'medicine', 'disease', 'vaccine'],
  };
  const boundary = (pattern, flags = 'iu') => new RegExp(`(?:^|[^\\p{L}\\p{N}])(?:${pattern})(?=$|[^\\p{L}\\p{N}])`, flags);
  let groups;
  if (categories[normalized]) groups = [boundary(categories[normalized].map(escapeRegex).join('|'))];
  else {
    // Treat the multiword concept as one group, retaining any remaining qualifiers.
    const expanded = normalized.replace(/\busa\s+today\b/g, '__usatoday__').replace(/\bus\s*\$/g, '__usd__')
      .replace(/\bunited states(?: of america)?\b|\bu\.s\.(?:a\.?)?|\b(?:usa|us)\b/g, '__us__')
      .replace(/\bunited kingdom\b|\bu\.k\.|\buk\b/g, '__uk__')
      .replace(/\beu\b/g, '__eu__').replace(/\bartificial intelligence\b/g, '__ai__')
      .replace(/\bclimate change\b/g, '__climate__').replace(/\bsouth korea\b/g, '__korea__')
      .replace(/\beuropean union\b/g, '__eu__').replace(/\bbitcoin core\b/g, '__bcore__')
      .replace(/\bfederal reserve\b/g, '__fed__').replace(/\bmonetary polic(?:y|ies)\b/g, '__monetary__')
      .replace(/\binterest rates?\b/g, '__interest__')
      .replace(/\bearth observatory\b/g, '__earthobservatory__')
      .replace(/\bclinical trials?\b/g, '__clinicaltrial__')
      .replace(/\bcore lightning\b/g, '__cln__');
    const tokens = new RegExp(escapeRegex(phraseMarker) + '\\d+__|__(?:usatoday|usd|us|uk|ai|climate|korea|eu|bcore|cln|fed|monetary|interest|clinicaltrial|earthobservatory)__|[\\p{L}\\p{N}]+(?:[-\'’][\\p{L}\\p{N}]+)*', 'gu');
    const words = expanded.match(tokens) || [];
    groups = words.map((originalWord, index) => {
      if (originalWord.startsWith(phraseMarker)) {
        const phrase = phrases[Number(originalWord.slice(phraseMarker.length, -2))];
        return boundary(escapeRegex(phrase));
      }
      // In an unquoted multiword topic, a terminal genitive on the owning
      // entity is grammatical framing: NASA's Artemis still requires NASA
      // AND Artemis. Keep provider discovery unchanged, every remaining
      // qualifier, literal quoted names, and contractions such as "what's".
      // Single-word possessive names (e.g. McDonald's) are never rewritten.
      const genitive = words.length > 1 && index < words.length - 1 &&
        !/["“”]/.test(query) && /['’]s$/.test(originalWord) &&
        !/^(?:what|who|where|when|why|how|that|there|here|it|he|she|let)['’]s$/.test(originalWord);
      const word = genitive ? originalWord.slice(0, -2) : originalWord;
      if (word === '__usatoday__') return boundary('usa\\s+today');
      if (word === '__usd__') return /(?:^|[^\p{L}\p{N}])us\s*\$(?=\s|\d|$)/iu;
      if (word === '__us__' || word === '__uk__') {
        const us = word === '__us__';
        const name = boundary(us ? 'united\\s+states(?:\\s+of\\s+america)?|u\\.s\\.(?:a\\.)?' : 'united\\s+kingdom|u\\.k\\.');
        const acronym = boundary(us ? 'US(?:A)?(?!\\s*\\$)' : 'UK', 'u');
        // Case matters only for bare acronyms: lowercase "us" is a pronoun.
        // "USA Today" is a publisher, not country evidence. Do not count that
        // name alone, while retaining an actual US mention elsewhere in prose.
        return { original_case: true, test(value) {
          const countryText = us ? value.replace(/\bUSA\s+Today\b/gi, '') : value;
          return name.test(countryText) || acronym.test(countryText);
        } };
      }
      if (word === '__ai__' || word === 'ai') return boundary('artificial\\s+intelligence|ai');
      if (word === '__climate__') return boundary('climate\\s+change');
      if (word === '__korea__') return boundary('south\\s+korea(?:n)?');
      if (word === '__eu__') return boundary('european\\s+union|eu');
      if (word === '__bcore__') return boundary('bitcoin\\s+core');
      if (word === '__fed__') return boundary('federal\\s+reserve');
      if (word === '__monetary__') return boundary('monetary\\s+polic(?:y|ies)');
      // The Board defines the federal funds rate as an overnight interest rate:
      // https://www.federalreserve.gov/monetarypolicy/openmarket.htm . This is
      // concept retrieval, not a claim that a hold is a cut or a mortgage rate.
      // Keep quoted phrases literal and require every additional query concept.
      if (word === '__interest__') return boundary('interest\\s+rates?|federal\\s+funds\\s+rates?');
      if (word === '__clinicaltrial__') return boundary('clinical\\s+trials?');
      if (word === '__earthobservatory__') return boundary('earth\\s+observatory');
      // Only documented regular topic inflections, never strip arbitrary final s
      // (diabetes, measles, news, AIDS, names). Quoted phrases stay literal above.
      const inflections = { vaccine: 'vaccines?', vaccines: 'vaccines?',
        trial: 'trials?', trials: 'trials?', disease: 'diseases?', diseases: 'diseases?',
        tumor: 'tumors?', tumors: 'tumors?', tumour: 'tumours?', tumours: 'tumours?',
        antibody: 'antibod(?:y|ies)', antibodies: 'antibod(?:y|ies)',
        therapy: 'therap(?:y|ies)', therapies: 'therap(?:y|ies)',
        // Both forms occur in original NIMH research titles/summaries. Keep
        // this finite noun equivalence symmetric; literal phrases stay above.
        // Never apply a general -ies/-y stemmer to arbitrary entity names.
        memory: 'memor(?:y|ies)', memories: 'memor(?:y|ies)' };
      if (inflections[word]) return boundary(inflections[word]);
      if (word === '__cln__') return boundary('core\\s+lightning');
      if (word === 'regulation') return boundary('regulation(?:s)?|regulatory|regulat(?:e|es|ed|ing)');
      // The fetched archive contains policies, not the invalid plural policys.
      // Match this noun symmetrically without changing literal quoted phrases.
      if (word === 'policy' || word === 'policies') return boundary('polic(?:y|ies)');
      if (word === 'korea') return boundary('korea(?:n)?');
      if (word === 'ukraine') return boundary('ukraine|ukrainian(?:s)?');
      return boundary(escapeRegex(word) + (genitive ? "(?:['’]s)?" : word.length > 3 && !word.endsWith('s') ? '(?:s)?' : ''));
    });
  }
  return value => {
    const originalCase = String(value).normalize('NFKC').replace(/\s+/g, ' ').trim();
    const matches = re => re.test(re.original_case ? originalCase : normalize(value));
    return groups.length > 0 && (requireAll ? groups.every(matches) : groups.some(matches));
  };
}
function articleOrder(a, b) {
  // Archive age does not erase the distinction between a direct topic match
  // and a background mention. Preserve the existing recent tiers, and apply
  // the same evidence ordering inside the archive before considering recency.
  return a.relevance_tier - b.relevance_tier ||
    (a.relevance_tier === 2 ? Number(a.match_scope === 'article_body') - Number(b.match_scope === 'article_body') : 0) ||
    Date.parse(b.published_at) - Date.parse(a.published_at);
}
function extractQuery(raw, isQuestion) {
  let s = String(raw || '').normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!s || /^(?:\{.*\}|%7b.*%7d|:(?:query|q|search|question))$/i.test(s)) return 'technology';
  // Only trim conversational framing on a whole question; preserve canonical names.
  if (isQuestion || /^(?:what(?:'s| is| are)|please|can you|could you|find|search|show|give|list)\b/i.test(s)) {
    s = s.replace(/^(?:please\s+)?(?:can you\s+|could you\s+)?(?:what(?:'s| is| are)\s+(?:the\s+)?(?:latest\s+|recent\s+|current\s+)?news\s+(?:on|about|regarding)\s+|(?:find|search(?:\s+for)?|show(?:\s+me)?|give(?:\s+me)?|list)\s+(?:(?:the|latest|recent|current|news|articles|stories|reports)\s+)*(?:(?:on|about|regarding)\s+)?)/i, '');
    s = s.replace(/[?!.]+$/, '').replace(/\s+(?:today|please)$/i, '').trim();
  }
  return s || 'technology';
}
function remember(key, value) {
  if (cache.has(key)) { cacheChars -= cache.get(key).weight; cache.delete(key); }
  while (cache.size && (cache.size >= 64 || cacheChars + value.weight > 8_000_000)) {
    const oldest = cache.keys().next().value;
    cacheChars -= cache.get(oldest).weight; cache.delete(oldest);
  }
  cache.set(key, value); cacheChars += value.weight;
  return value;
}
async function readSource(url, kind, timeout = 4500, ttl = CACHE_MS, budget, preferVerification = false) {
  const key = `${kind}:${url}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit;
  if (pending.has(key)) return pending.get(key);
  const job = (async () => {
    // Shared cache reads do not contact publishers. A verified warm source must
    // not wait behind an unrelated cold publisher's network deadline.
    const cached = cache.get(key);
    if (cached && Date.now() - cached.at < ttl) return cached;
    // A bounded per-colocation source cache survives isolate churn. It stores
    // successful fetched public bodies only, with their ORIGINAL fetch times.
    // A cache outage falls through to a live read; expired data is never served.
    const shared = globalThis.caches?.default;
      const sharedKey = new Request('https://telegraph-news.margyn.workers.dev/__source_cache/v12/' + encodeURIComponent(key));
    let sharedFailure;
    try {
       const saved = shared && (!preferVerification || budget.fetches + budget.cacheCalls < 30) && await budget.cache('match', sharedKey);
      if (saved) {
        const value = await saved.json(), age = Date.now() - value.at;
        if (ttl === CATALOG_CACHE_MS && value.failure && age >= 0 && age < FAILURE_BACKOFF_MS) sharedFailure = value.failure;
        if (Number.isFinite(age) && age >= 0 && age < ttl && value.fetched_at && value.weight <= 2_000_000 &&
            (kind === 'xml' ? typeof value.body === 'string' && /<(?:rss|feed)\b/i.test(value.body) :
              kind === 'html' ? typeof value.body === 'string' && /<html\b/i.test(value.body) :
              value.body && typeof value.body === 'object' && !value.body.error)) {
          return remember(key, value);
        }
      }
    } catch { /* A failed optional cache does not hide source availability. */ }
    // Briefly back off an actually failed catalog read. Successful bodies keep
    // their existing TTL; neither expired bodies nor fictional results are used.
    // A single cache lookup contains either a success or a bounded real failure.
    // Do not spend another cache request looking up absent backoff records.
    let failure = failures.get(key) || sharedFailure;
    if (ttl === CATALOG_CACHE_MS) {
      const age = failure && Date.now() - failure.at;
      if (failure && age >= 0 && age < FAILURE_BACKOFF_MS) {
        const error = new Error(failure.message);
        error.observed_at = failure.observed_at; error.retry_after = new Date(failure.at + FAILURE_BACKOFF_MS).toISOString();
        throw error;
      }
    }
    const origin = new URL(url).origin;
    const live = (upstreamQueues.get(origin) || Promise.resolve()).then(async () => {
      // Keep requests to each source origin sequential. Other publishers need
      // not wait behind the slowest source. Preserve the existing read pacing.
      const queuedHit = cache.get(key);
      if (queuedHit && Date.now() - queuedHit.at >= 0 && Date.now() - queuedHit.at < ttl) return queuedHit;
    let lastError;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
         const r = await budget.fetch(url, { headers: { 'user-agent': UA,
           accept: kind === 'json' ? 'application/json' : kind === 'html' ? 'text/html, application/xhtml+xml' : 'application/rss+xml, application/xml, text/xml' }, signal: AbortSignal.timeout(timeout) });
        if (!r.ok) {
           lastError = new Error(`HTTP ${r.status}`);
           await r.body?.cancel();
          if (attempt === 0 && [429, 502, 503, 504].includes(r.status)) {
            await new Promise(resolve => setTimeout(resolve, 1000));
            continue;
          }
          throw lastError;
        }
        const body = await r.text();
        if (body.length > 2_000_000) throw new Error('source response exceeds two million characters');
        const value = { at: Date.now(), fetched_at: new Date().toISOString(), body: kind === 'json' ? JSON.parse(body) : body, weight: body.length };
        if (kind === 'json' && value.body.error) throw new Error(value.body.error.code || 'source API error');
        if (kind === 'xml' && !/<(?:rss|feed)\b/i.test(body)) throw new Error('not an RSS or Atom feed');
        // Bound memory across arbitrary queries; successful reads only.
        remember(key, value); failures.delete(key);
        try {
           if (shared) await budget.cache('put', sharedKey, new Response(JSON.stringify(value), { headers: {
            'content-type': 'application/json', 'cache-control': `public, max-age=${Math.floor(ttl / 1000)}` } }));
        } catch { /* The successfully fetched body is still usable. */ }
        return value;
      } catch (error) { lastError = error; break; }
      finally { await new Promise(resolve => setTimeout(resolve, 100)); }
    }
    if (ttl === CATALOG_CACHE_MS) {
      const failure = { at: Date.now(), observed_at: new Date().toISOString(), message: String(lastError.message || lastError) };
      if (failures.size >= 64) failures.delete(failures.keys().next().value);
      failures.set(key, failure);
       try { if (shared) await budget.cache('put', sharedKey, new Response(JSON.stringify({ at: failure.at, failure }), { headers: { 'cache-control': 'public, max-age=30' } })); } catch { /* Optional cache. */ }
      lastError.observed_at = failure.observed_at;
      lastError.retry_after = new Date(failure.at + FAILURE_BACKOFF_MS).toISOString();
    }
    throw lastError;
    });
    const tail = live.then(() => {}, () => {});
    upstreamQueues.set(origin, tail);
    tail.then(() => { if (upstreamQueues.get(origin) === tail) upstreamQueues.delete(origin); });
    return live;
  })();
  pending.set(key, job);
  try { return await job; } finally { pending.delete(key); }
}
async function wikinews(query, budget) {
  const url = new URL(WIKINEWS);
  url.search = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2',
    generator: 'search', gsrsearch: `${query} incategory:Published`, gsrnamespace: '0',
    gsrsort: 'create_timestamp_desc', gsrlimit: '10', prop: 'extracts|info',
    exintro: '1', explaintext: '1', exlimit: '10', inprop: 'url' }).toString();
   const result = await readSource(url.href, 'json', 4500, CACHE_MS, budget);
  const items = (result.body.query?.pages || []).map(page => {
    const lines = String(page.extract || '').split('\n');
    const dateline = lines.find(line => /^(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),\s+(?:[A-Z][a-z]+ \d{1,2}, \d{4}|\d{1,2} [A-Z][a-z]+ \d{4})\s*$/.test(line.trim()));
    const t = Date.parse(dateline || '');
    const date = Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : null;
    const cc4 = date && date >= '2024-12-16';
    return { title: text(page.title), url: absoluteUrl(page.fullurl), published_at: date,
      publication_date_original: dateline?.trim() || null, date_precision: 'day',
      description: text(lines.filter(line => line !== dateline).join(' ')).slice(0, 300),
       match_text: page.extract || '', author: 'Wikinews contributors', source: 'Wikinews',
      source_feed: url.href, fetched_at: result.fetched_at,
      license: cc4 ? 'CC BY 4.0' : 'CC BY 2.5',
      license_url: cc4 ? 'https://creativecommons.org/licenses/by/4.0/' : 'https://creativecommons.org/licenses/by/2.5/',
      terms_url: 'https://en.wikinews.org/wiki/Wikinews:Copyright' };
  }).filter(item => item.title && item.url && item.published_at && item.published_at >= '2005-09-26');
  return { items, checked: { source: 'Wikinews', url: url.href, fetched_at: result.fetched_at } };
}
function sentenceParts(paragraph) {
  // Nonbreaking abbreviations from Unicode CLDR English SentenceBreak
  // suppressions (out/raw/cldr-en.xml in the deployment evidence). Keep exact
  // source characters: no abbreviation expansion or generated claim is needed.
  const suppressions = /(?:^|\s)(?:U\.S\.(?:A\.|C\.)?|D\.C\.|Mr\.|Mrs\.|Ms\.|Prof\.|Capt\.|Col\.|Lt\.|Sgt\.|Dept\.|Rep\.|Jan\.|Feb\.|Mar\.|Aug\.|Sept\.|Nov\.|Dec\.)$/u;
  const result = [];
  let start = 0;
  for (const boundary of paragraph.matchAll(/[.!?]["”’')\]]*\s+(?=[\p{Lu}“"])/gu)) {
    const end = boundary.index + boundary[0].trimEnd().length;
    const prefix = paragraph.slice(start, end);
    // EFF's fetched legal reporting uses "United States v. Spurlock". A
    // versus abbreviation followed by the party name is internal to the quote.
    // A personal initial followed by another capitalized name remains inside
    // the sentence. The fetched FOMC paragraph contains "Lisa D. Cook";
    // splitting at that period previously discarded the rest of the report.
    if (boundary[0][0] === '.' && (suppressions.test(prefix) || /\bv\.$/u.test(prefix) || /(?:^|\s)\p{Lu}\.$/u.test(prefix))) continue;
    result.push(prefix.trim());
    start = boundary.index + boundary[0].length;
  }
  const remainder = paragraph.slice(start).trim();
  if (remainder) result.push(remainder);
  return result;
}
function editorialMetadata(block) {
  // Observed publisher photo credits/audio controls and NASA subscription cards
  // are attribution or UI, not sentences reporting the searched event. Keep
  // them in the source snapshot; do not use them as topical news evidence.
  const classes = /\bclass\s*=\s*["']([^"']*)["']/i.exec(block)?.[1]?.split(/\s+/) || [];
  if (classes.some(c => /^(?:blockquote-credit-(?:name|title)|hds-audio-time|hds-topic-card-heading)$/.test(c))) return true;
  const prose = text(block);
  return /^(?:(?:NASA Earth Observatory\s+)?(?:images?|photos?|photographs?)\s+by\s+|(?:image|photo|photograph)\s+credits?\s*:|Story\s+by\s+|Listen to this audio excerpt\s+from\s+)/i.test(prose) ||
    // A speaker's job title is attribution, not evidence of the searched event.
    // Keep substantive quotations; exclude only a standalone introduction that
    // ends at said/stated/commented and contains no reported statement.
    /(?:\b(?:said|stated|commented|added)\s*:)$/i.test(prose) ||
    /^(?:Stay up-to-date with the latest content from NASA\b|Subscribe to the Earth Observatory\b|NASA[’']s Earth Observatory brings you the Earth\b|Open access to NASA[’']s archive of Earth science data\b)/i.test(prose);
}
function topicExcerpt(value, matches) {
  // A body hit is useful only when a single fetched sentence contains all
  // query concepts. Never synthesize a claim from scattered keyword hits.
  const markup = String(value || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<(script|style|nav|aside|footer|header|figure|figcaption)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ');
  // RSS may embed full pages. Only prose blocks are body evidence, never a
  // sidebar label, image credit, heading, or recommended-link card title.
  const blocks = /<[^>]+>/.test(markup)
    ? (markup.match(/<(?:p|li|blockquote)\b[^>]*>[\s\S]*?<\/(?:p|li|blockquote)>/gi) || [])
    : markup.split('\n');
  for (const block of blocks) {
    if (editorialMetadata(block)) continue;
    const inner = block.replace(/^<(?:p|li|blockquote)\b[^>]*>/i, '').replace(/<\/(?:p|li|blockquote)>$/i, '').trim();
    // Publisher content APIs can wrap a recommended-link title in <strong>
    // or <span>. It remains a link card, not a reporting sentence.
    if (!/[\p{L}\p{N}]/u.test(text(inner.replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi, ' ')))) continue;
    const paragraph = text(block);
    // Decimal points and abbreviations stay inside their sentence.
    const sentences = sentenceParts(paragraph);
    for (let i = 0; i < sentences.length; i++) {
      let sentence = sentences[i].trim();
      if (editorialMetadata(sentence)) continue;
      if (!matches(sentence.replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, ''))) continue;
      if (sentence.length < 40 || sentence.split(/\s+/).length < 6) {
        sentence = sentences.slice(Math.max(0, i - 1), Math.min(sentences.length, i + 2))
          .filter(s => !editorialMetadata(s)).join(' ').trim();
      }
      if (sentence.length >= 40 && sentence.length <= 600 && sentence.split(/\s+/).length >= 6) return sentence;
    }
  }
  return '';
}
function governmentSearchURL(query) {
  const url = new URL('https://www.gov.uk/api/search.json');
  url.search = new URLSearchParams({ q: governmentQuery(query), order: '-public_timestamp',
    count: '10', fields: 'title,link,public_timestamp,description,format' });
  url.searchParams.append('filter_content_store_document_type[]', 'news_story');
  url.searchParams.append('filter_content_store_document_type[]', 'press_release');
  return url;
}
function governmentArchiveURL(query, windowStart, windowEnd, now = Date.now()) {
  // Supplement the newest-ten search, never replace it. public_timestamp is an
  // index/update timestamp, so this is discovery only: each accepted article
  // still requires first_published_at from the original Content API and every
  // query concept in publisher prose. Limit one closed interval to 93 days.
  const today = Date.parse(new Date(now).toISOString().slice(0, 10));
  if (windowStart === null || !Number.isFinite(windowStart) || !Number.isFinite(windowEnd) ||
      windowStart > windowEnd || windowEnd >= today || windowEnd - windowStart >= 93 * 86400000) return null;
  const url = governmentSearchURL(query);
  // Search API's date-only upper bound ends at 23:59, not the last second of
  // that minute. Pad discovery to the next UTC day; exact original publication
  // bounds below remove spillover and never become a claimed publication date.
  const start = new Date(windowStart).toISOString().slice(0, 10);
  const end = new Date(Math.floor(windowEnd / 86400000) * 86400000 + 86400000).toISOString().slice(0, 10);
  url.searchParams.set('filter_public_timestamp', `from:${start},to:${end}`);
  return url.href;
}
async function government(query, windowStart, windowEnd, budget, archive = false, archiveLimit = 38) {
  const url = archive ? new URL(governmentArchiveURL(query, windowStart, windowEnd)) : governmentSearchURL(query);
   const result = await readSource(url.href, 'json', 4500, CACHE_MS, budget, archive);
  if (!Array.isArray(result.body.results)) throw new Error('invalid GOV.UK search response');
  const matches = matcher(query), partialMatch = matcher(query, false), items = [], checked = [{ source: GOV.name, url: url.href, fetched_at: result.fetched_at, license: GOV.license, terms_url: GOV.terms_url }];
  const errors = [];
  if (archive) checked[0].coverage_limit = 'Supplemental closed-window index discovery: newest ten index matches, at most three original publication/body checks; not exhaustive';
  let backgroundReads = 0, metadataReads = 0;
  // Direct topic evidence gets the bounded supplemental verification slots
  // before incidental body-only index matches. The newest search is unchanged.
  const records = archive ? result.body.results.slice().sort((a, b) =>
    Number(matches(`${b.title}\0${b.description}`)) - Number(matches(`${a.title}\0${a.description}`))) : result.body.results;
  for (const record of records) {
    if (!['news_story', 'press_release'].includes(record.format) || !/^\/government\/news\//.test(record.link || '')) continue;
    const t = Date.parse(record.public_timestamp);
    if (!Number.isFinite(t)) continue;
    const item = { title: text(record.title), url: new URL(record.link, 'https://www.gov.uk').href,
      published_at: new Date(t).toISOString(), publication_date_original: record.public_timestamp,
      date_precision: 'second', description: text(record.description).slice(0, 300),
      match_text: text(record.description), author: null, source: GOV.name,
      source_feed: url.href, fetched_at: result.fetched_at, license: GOV.license,
      license_url: GOV.license_url, terms_url: GOV.terms_url };
    const direct = matches(`${item.title}\0${item.description}`);
    if (!direct) {
      // Keep the original bounded background-search budget. Irrelevant search
      // records need no extra publisher requests merely to read their dates.
      if (!(backgroundReads < 2 || partialMatch(`${item.title}\0${item.description}`) && backgroundReads < 3)) continue;
      backgroundReads++;
    }
    const contentUrl = 'https://www.gov.uk/api/content' + record.link;
    if (archive) {
      // Leave room for final persistence and any subsequent wrapper reads.
      // The existing global quota also counts redirects/retries. Optional
      // discovery stops gracefully; verified baseline reporting is preserved.
      if (metadataReads >= 3 || budget.fetches + budget.cacheCalls >= archiveLimit) break;
      metadataReads++;
    }
    try {
       const content = await readSource(contentUrl, 'json', 4500, CATALOG_CACHE_MS, budget, archive);
      if (!['news_story', 'press_release'].includes(content.body.document_type) || content.body.base_path !== record.link ||
          !Number.isFinite(Date.parse(content.body.first_published_at))) throw new Error('unexpected GOV.UK publication metadata');
      checked.push({ source: GOV.name, url: contentUrl, fetched_at: content.fetched_at, license: GOV.license, terms_url: GOV.terms_url, cache_max_age_seconds: 300 });
      item.title = text(content.body.title);
      item.description = text(content.body.description).slice(0, 300);
      item.match_text = content.body.details?.body || '';
      if (!matches(`${item.title}\0${item.description}`) && !topicExcerpt(item.match_text, matches)) continue;
      // public_timestamp is an index/update time, not a publication time.
      // Resolve it before ranking, so an updated old article cannot evict a
      // genuinely newer article from the five returned results.
      item.index_public_timestamp = item.published_at;
      item.published_at = new Date(content.body.first_published_at).toISOString();
      item.publication_date_original = content.body.first_published_at;
      item.publication_date_source = contentUrl;
      item.updated_at = content.body.public_updated_at || null;
      item.content_source = contentUrl;
      item.metadata_fetched_at = content.fetched_at;
      if (windowStart !== null && (Date.parse(item.published_at) < windowStart || Date.parse(item.published_at) > windowEnd)) continue;
    } catch (error) {
      errors.push({ source: GOV.name, url: contentUrl, error: String(error.message || error) });
      continue;
    }
    items.push(item);
  }
  return { items, checked, errors };
}
function governmentQuery(query) {
  // Whole-query quoting incorrectly requires adjacency between distinct
  // concepts (e.g. AI regulation). Quote concepts separately while preserving
  // compound names. Public results are still checked against every local term.
  const plain = query.replace(/["“”]/g, '').trim().replace(/\bartificial intelligence\b/ig, 'AI');
  if (!/\s/.test(plain)) return plain;
  const concepts = plain.match(/\b(?:climate\s+change|south\s+korea|european\s+union)\b|[\p{L}\p{N}]+(?:[-'][\p{L}\p{N}]+)*/giu) || [];
  return concepts.map(concept => `"${concept}"`).join(' ');
}
function globalVoicesArchiveURLs(query, windowStart, windowEnd, now = Date.now()) {
  // WordPress month queries discover older reports before the local publication
  // filter. A newest-ten search otherwise cannot see a historical month. Bound
  // discovery to three calendar months, and leave the ongoing month to the
  // existing live search. Every returned item still needs exact topic/date proof.
  if (windowStart === null || !Number.isFinite(windowStart) || !Number.isFinite(windowEnd) || windowStart > windowEnd) return [];
  const first = new Date(windowStart), last = new Date(windowEnd), current = new Date(now);
  const startMonth = first.getUTCFullYear() * 12 + first.getUTCMonth();
  const endMonth = last.getUTCFullYear() * 12 + last.getUTCMonth();
  const currentMonth = current.getUTCFullYear() * 12 + current.getUTCMonth();
  if (endMonth - startMonth > 2) return [];
  const urls = [];
  for (let month = startMonth; month <= endMonth && month < currentMonth; month++) {
    urls.push('https://globalvoices.org/?' + new URLSearchParams({ s: query, feed: 'rss2',
      year: String(Math.floor(month / 12)), monthnum: String(month % 12 + 1) }));
  }
  return urls;
}
function originalVOA(item, html) {
  // The feed can contain licensed wire material. A byline alone is insufficient:
  // require the article's original-VOA statement and matching publication record.
  const records = [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
    .flatMap(match => { try { const value = JSON.parse(match[1]); return Array.isArray(value) ? value : [value]; } catch { return []; } });
  const record = records.find(value => value['@type'] === 'NewsArticle' && value.url === item.url);
  const author = /^webdesk@voanews\.com \(([^()]+)\)$/.exec(item.author || '')?.[1];
  const bylines = record ? (Array.isArray(record.author) ? record.author : [record.author]) : [];
  const body = /<div\b[^>]*class=["']wsw["'][^>]*>([\s\S]*?)<\/div>/i.exec(html)?.[1] || '';
  const prose = text(body);
  if (!author || /\b(?:Reuters|Associated Press|Agence France|AFP|AP)\b/i.test(author) ||
      !record || text(record.headline) !== item.title || Date.parse(record.datePublished) !== Date.parse(item.published_at) ||
      !bylines.some(value => value?.name === author && /^https:\/\/www\.voanews\.com\/author\//.test(value.url || '')) ||
      !/original VOA (?:[\p{L}\s]+)article/iu.test(prose) ||
      /\b(?:Reuters|Associated Press|Agence France[ -]Presse|AFP)\b/i.test(prose)) return null;
  return { author, prose };
}
async function voiceOfAmerica(query, windowStart, windowEnd, budget, knownItems) {
  const checked = [], items = [], errors = [];
  const sourceRecord = (url, fetched_at) => ({ source: VOA.name, url, fetched_at,
    license: VOA.license, terms_url: VOA.terms_url, cache_max_age_seconds: 300 });
  const feed = await readSource(VOA.url, 'xml', 4500, CATALOG_CACHE_MS, budget);
  checked.push({ ...sourceRecord(VOA.url, feed.fetched_at),
    coverage_limit: 'One public top-stories feed; at most five directly matching original-text checks' });
  const matches = matcher(query);
  const candidates = parseFeed(feed.body, VOA, feed.fetched_at).filter(item => {
    const url = new URL(item.url);
    return url.protocol === 'https:' && url.hostname === 'www.voanews.com' && /^\/a\/[\w-]+\/\d+\.html$/.test(url.pathname) &&
      /^webdesk@voanews\.com \([^()]+\)$/.test(item.author || '') &&
      !/\b(?:Reuters|Associated Press|Agence France|AFP|AP)\b/i.test(item.author || '') &&
      Date.parse(item.published_at) <= Date.now() &&
      (windowStart === null || fitsPublicationWindow(item, windowStart, windowEnd)) &&
      matches(`${item.title}\0${item.description}`);
  }).sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at)).slice(0, 5);
  for (const item of candidates) {
    // A verified VOA page must retain this exact feed title/date. If even that
    // candidate cannot enter the current five, avoid a needless publisher read.
    // Recompute after every accepted item so progressively older candidates do
    // not spend latency/budget after a newer verified report raises the cutoff.
    if (!selectArticles([...knownItems, ...items, item], query, windowStart, windowEnd).some(a => a.url === item.url)) continue;
    try {
      const page = await readSource(item.url, 'html', 4500, CATALOG_CACHE_MS, budget);
      checked.push(sourceRecord(item.url, page.fetched_at));
      const original = originalVOA(item, page.body);
      if (!original) continue;
      // Only feed title/description is returned. No photos, captions, embedded
      // media or unverified page-body quotation becomes a report.
      items.push({ ...item, author: original.author, match_text: item.description,
        original_text_verified: true, verification_url: item.url, verified_at: page.fetched_at,
        publisher_context: 'US-government-funded international journalism' });
    } catch (error) { errors.push({ source: VOA.name, url: item.url, error: String(error.message || error) }); }
  }
  return { items, checked, errors };
}
function economicTopic(query) {
  // These terms select a source, never assert that a policy action occurred.
  // Every result must still satisfy the complete original query below.
  return /(?:^|[^\p{L}\p{N}])(?:inflation|interest\s+rates?|monetary\s+polic(?:y|ies)|rate\s+cuts?)(?=$|[^\p{L}\p{N}])/iu.test(query);
}
function statementBody(item, html) {
  if (item.title !== 'Federal Reserve issues FOMC statement' || !isNewsArticle(item, '')) return null;
  const meta = name => {
    for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
      const attrs = Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/g)].map(m => [m[1].toLowerCase(), entities(m[3])]));
      if (attrs.property === name || attrs.name === name) return attrs.content;
    }
    return null;
  };
  if (meta('og:url') !== item.url || meta('og:title') !== item.title) return null;
  const article = /<div\b[^>]*id=["']article["'][^>]*>([\s\S]*?)(?=<div\b[^>]*id=["']lastUpdate["'])/i.exec(html)?.[1] || '';
  const date = text(/<p\b[^>]*class=["']article__time["'][^>]*>([\s\S]*?)<\/p>/i.exec(article)?.[1]);
  const dateMs = Date.parse(date + ' 00:00:00 GMT');
  if (!Number.isFinite(dateMs) || new Date(dateMs).toISOString().slice(0, 10) !== item.published_at.slice(0, 10)) return null;
  const prose = /<div class=["']col-xs-12 col-sm-8 col-md-8["']>([\s\S]*?)<\/div>/i.exec(article)?.[1] || '';
  // Body only: exclude navigation, media contacts and implementation-note links.
  const paragraphs = [...prose.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map(m => m[1])
    .filter(p => text(p) && !/For media inquiries|Implementation Note issued/i.test(text(p)));
  return paragraphs.length ? paragraphs.map(p => '<p>' + p + '</p>').join('\n') : null;
}
async function enrichStatements(items, query, windowStart, windowEnd, budget) {
  const checked = [], errors = [], matches = matcher(query);
  const candidates = items.filter(item => item.source === FED.name && item.title === 'Federal Reserve issues FOMC statement' &&
    isNewsArticle(item, query) && Date.parse(item.published_at) <= Date.now() &&
    (windowStart === null || fitsPublicationWindow(item, windowStart, windowEnd)))
    .sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at)).slice(0, 2);
  for (const item of candidates) {
    try {
      const page = await readSource(item.url, 'html', 4500, CATALOG_CACHE_MS, budget);
      checked.push({ source: FED.name, url: item.url, fetched_at: page.fetched_at,
        license: FED.license, terms_url: FED.terms_url, cache_max_age_seconds: 300,
        coverage_limit: 'At most two original FOMC statements from the rolling official feed; title, URL and publication day cross-checked' });
      const body = statementBody(item, page.body);
      if (!body) throw new Error('FOMC page identity/publication metadata did not match the official feed');
      const excerpt = topicExcerpt(body, matches);
      if (excerpt) {
        item.match_text = body;
        // A voting paragraph can mention monetary policy but is not the
        // Committee's adopted action. Keep the actual decision as a separate
        // original paragraph; never infer a hold/cut/raise from dissenters.
        const decision = (body.match(/<p\b[^>]*>[\s\S]*?<\/p>/gi) || []).map(text)
          .find(p => /^The Committee decided\b/.test(p) && /\btarget range for the federal funds rate\b/.test(p));
        if (decision && decision.length <= 600) item.statement_decision_excerpt = decision;
        item.content_source = item.url;
        item.statement_verified_at = page.fetched_at;
        item.statement_publication_day_verified = true;
      }
    } catch (error) { errors.push({ source: FED.name, url: item.url, error: String(error.message || error) }); }
  }
  return { checked, errors };
}
async function search(query, windowStart = null, windowEnd = Date.now(), budget) {
  const items = [], checked = [], errors = [];
  const catalogFallbacks = [];
  const space = /(?:^|[^\p{L}\p{N}])(?:nasa|artemis|space|mars|moon|lunar|astronauts?|satellites?|jupiter|europa|hubble|webb)(?=$|[^\p{L}\p{N}])/iu.test(query);
  // A single primary feed supplies missing Board/FOMC announcements. Restrict
  // discovery to an explicit institutional query; a bare "fed" may be a verb.
  // The caller's actual concepts, literal phrases and date bounds still decide
  // which reports enter the answer. Feed content never asserts a policy detail
  // absent from its fetched title/description, or copies linked attachments.
  const economic = economicTopic(query);
  const fed = economic || /(?:^|[^\p{L}\p{N}])(?:federal\s+reserve|fomc|federal\s+open\s+market\s+committee)(?=$|[^\p{L}\p{N}])/iu.test(query);
  async function readCatalog(source, items, checked, errors, catalogFallbacks) {
    try {
       // Actual production reads of this catalog exceeded 4.5s. Retain its
       // coverage with a bounded 8s deadline; other source deadlines stay as-is.
       const result = await readSource(source.url, 'xml', source.name === 'European Commission' ? 8000 : 4500, CATALOG_CACHE_MS, budget);
      const parsed = parseFeed(result.body, source, result.fetched_at);
      items.push(...(source.max_items ? parsed.sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at)).slice(0, source.max_items) : parsed));
      checked.push({ source: source.name, url: source.url, fetched_at: result.fetched_at, license: source.license, terms_url: source.terms_url,
        ...(source.coverage_limit ? { coverage_limit: source.coverage_limit } : {}) });
    } catch (error) {
      errors.push({ source: source.name, url: source.url, error: String(error.message || error), ...(error.observed_at ? { observed_at: error.observed_at, retry_after: error.retry_after, backoff_max_age_seconds: 30 } : {}) });
      if (source.name === 'European Commission') {
        // Actual large-catalog timeouts must not erase the smaller official
        // feed that the shared headlines worker demonstrably still serves.
        // Keep the original failure, disclose limited fallback coverage, and
        // never claim that these fifteen reports exhaust the full catalog.
        const fallbackURL = new URL(source.url); fallbackURL.searchParams.set('pagesize', '15');
        const fallback = { ...source, url: fallbackURL.href };
        try {
          const result = await readSource(fallback.url, 'xml', 4500, CATALOG_CACHE_MS, budget);
          items.push(...parseFeed(result.body, fallback, result.fetched_at));
          checked.push({ source: fallback.name, url: fallback.url, fetched_at: result.fetched_at,
            license: fallback.license, terms_url: fallback.terms_url, fallback_for: source.url,
            coverage_limit: '15 newest reports from the smaller official catalog' });
          catalogFallbacks.push({ source: fallback.name, failed_url: source.url, fallback_url: fallback.url,
            fetched_at: result.fetched_at, coverage_limit: 15 });
        } catch (fallbackError) {
          errors.push({ source: fallback.name, url: fallback.url, error: String(fallbackError.message || fallbackError) });
        }
      }
    }
  }
  const catalogs = [...SOURCES, ...(space ? SPACE_SOURCES : []), ...(fed ? [FED] : [])];
  // Only independent catalog reads overlap. Merge in the old order so ties,
  // duplicate URLs and provenance are independent of completion order.
  for (let start = 0; start < catalogs.length; start += 3) {
    const batch = await Promise.all(catalogs.slice(start, start + 3).map(async source => {
      const result = { items: [], checked: [], errors: [], catalogFallbacks: [] };
      await readCatalog(source, result.items, result.checked, result.errors, result.catalogFallbacks);
      return result;
    }));
    for (const result of batch) {
      items.push(...result.items); checked.push(...result.checked); errors.push(...result.errors);
      catalogFallbacks.push(...result.catalogFallbacks);
    }
  }
  if (economic) {
    const result = await enrichStatements(items, query, windowStart, windowEnd, budget);
    checked.push(...result.checked); errors.push(...result.errors);
  }
  // RSS 2.0 is essential: Global Voices' RSS 0.92 search omits dates/authors.
  if (optechTopic(query)) {
    try {
      const result = await readSource(OPTECH.url, 'xml', 4500, CATALOG_CACHE_MS, budget);
      items.push(...parseOptechFeed(result.body, result.fetched_at));
      checked.push({ source: OPTECH.name, url: OPTECH.url, fetched_at: result.fetched_at,
        license: OPTECH.license, terms_url: OPTECH.terms_url, cache_max_age_seconds: 300,
        coverage_limit: 'At most three News sections from each of five English technical newsletters; no podcasts or price reporting' });
    } catch (error) {
      errors.push({ source: OPTECH.name, url: OPTECH.url, error: String(error.message || error),
        ...(error.observed_at ? { observed_at: error.observed_at, retry_after: error.retry_after } : {}) });
    }
  }
  const gv = { ...SOURCES[0], url: `https://globalvoices.org/?${new URLSearchParams({ s: query, feed: 'rss2' })}` };
  try {
     const result = await readSource(gv.url, 'xml', 7500, CACHE_MS, budget);
    items.push(...parseFeed(result.body, gv, result.fetched_at));
    checked.push({ source: gv.name, url: gv.url, fetched_at: result.fetched_at, license: gv.license, terms_url: gv.terms_url });
  } catch (error) { errors.push({ source: gv.name, url: gv.url, error: String(error.message || error) }); }
  for (const url of globalVoicesArchiveURLs(query, windowStart, windowEnd)) {
    const source = { ...SOURCES[0], url };
    try {
      const result = await readSource(url, 'xml', 7500, CACHE_MS, budget);
      // The publisher's standard search feed has ten entries. Keep that bound
      // explicitly even if its configuration changes; no archive pagination.
      items.push(...parseFeed(result.body, source, result.fetched_at).slice(0, 10));
      checked.push({ source: source.name, url, fetched_at: result.fetched_at,
        license: source.license, terms_url: source.terms_url, cache_max_age_seconds: 60,
        coverage_limit: 'At most ten results per closed month, at most three months; exact requested publication bounds remain enforced' });
    } catch (error) { errors.push({ source: source.name, url, error: String(error.message || error) }); }
  }
  try {
     const result = await wikinews(query, budget);
    items.push(...result.items); checked.push(result.checked);
  } catch (error) { errors.push({ source: 'Wikinews', url: WIKINEWS, error: String(error.message || error) }); }
  try {
     const result = await government(query, windowStart, windowEnd, budget);
    items.push(...result.items); checked.push(...result.checked); errors.push(...result.errors);
  } catch (error) { errors.push({ source: GOV.name, url: 'https://www.gov.uk/api/search.json', error: String(error.message || error) }); }
  try {
    const result = await voiceOfAmerica(query, windowStart, windowEnd, budget, items);
    items.push(...result.items); checked.push(...result.checked); errors.push(...result.errors);
  } catch (error) { errors.push({ source: VOA.name, url: VOA.url, error: String(error.message || error) }); }
  const archiveURL = governmentArchiveURL(query, windowStart, windowEnd);
  // The outer module can still query two NASA news types and NASA Science.
  // Reserve their cache/fetch/retry capacity before optional GOV.UK discovery.
  const science = /(?:^|[^\p{L}\p{N}])(?:exoplanets?|gravitational\s+waves?|webb|hubble|chandra|roman|lisa|tess|astronomy|astrophysics|galax(?:y|ies)|nebulae?|black\s+holes?)(?=$|[^\p{L}\p{N}])/iu.test(query);
  const archiveLimit = space || science ? 28 : 38;
  if (archiveURL && budget.fetches + budget.cacheCalls < archiveLimit) {
    try {
      const result = await government(query, windowStart, windowEnd, budget, true, archiveLimit);
      items.push(...result.items); checked.push(...result.checked); errors.push(...result.errors);
    } catch (error) { errors.push({ source: GOV.name, url: archiveURL, error: String(error.message || error) }); }
  }
  // Existing publisher/date verification finishes before this supplement. Keep
  // outer NASA capacity; optional discovery cannot assert an unverified result.
  if (nciTopic(query)) for (const source of NCI_SOURCES) {
    if (budget.fetches + budget.cacheCalls >= archiveLimit) break;
    try {
      const result = await readSource(source.url, 'xml', 4500, CATALOG_CACHE_MS, budget, true);
      items.push(...parseFeed(result.body, source, result.fetched_at).slice(0, source.max_items));
      checked.push({ source: source.name, url: source.url, fetched_at: result.fetched_at,
        license: source.license, terms_url: source.terms_url, cache_max_age_seconds: 300,
        source_content_type: source.source_content_type, coverage_limit: source.coverage_limit });
    } catch (error) {
      errors.push({ source: source.name, url: source.url, error: String(error.message || error),
        ...(error.observed_at ? { observed_at: error.observed_at, retry_after: error.retry_after } : {}) });
    }
  }
  const now = new Date();
  const articles = selectArticles(items, query, windowStart, windowEnd);
  return formatSearch(articles, checked, errors, catalogFallbacks, query, now);
}
function selectArticles(items, query, windowStart, windowEnd) {
  const matches = matcher(query), seen = new Set(), now = new Date();
  return items.map(item => ({ ...item })).filter(item => {
    if (!isNewsArticle(item, query)) return false;
    if (Date.parse(item.published_at) > now.getTime() || seen.has(item.url)) return false;
    if (windowStart !== null && !fitsPublicationWindow(item, windowStart, windowEnd)) return false;
    // The original publisher's Earth Observatory collection identifies its
    // publication, even when its name is absent from a reporting sentence.
    // Only that exact first-party URL path supplies this additional context.
    const publisher = item.source === 'NASA' && /^https:\/\/science\.nasa\.gov\/earth\/earth-observatory\//.test(item.url)
      ? 'NASA Earth Observatory' : item.source;
    const titleHit = matches(`${item.title}\0${publisher}`);
    const descriptionHit = matches(`${item.title}\0${item.description_match_text || item.description}\0${publisher}`);
    // Match NASA publisher identity consistently with title/description and the
    // WordPress wrapper. The excerpt itself stays verbatim; NASA need not be
    // repeated in every original sentence. All non-publisher terms still match
    // inside one sentence, with credit/UI blocks excluded above.
    const excerpt = topicExcerpt(item.match_text, item.source === 'NASA' ? value => matches(`${value}\0${publisher}`) : matches);
    const bodyHit = Boolean(excerpt);
    if (!titleHit && !descriptionHit && !bodyHit) return false;
    item.match_scope = titleHit ? 'title_or_publisher' : descriptionHit ? 'description' : 'article_body';
    // These bounded original editorial summaries carry study-design qualifiers
    // (e.g. preclinical models). Quote the whole summary, not just the first
    // acronym-bearing sentence; every character is fetched publisher wording.
    item.topic_excerpt = item.source === NCI.name && item.description_match_text?.length <= 600 && descriptionHit
      ? item.description_match_text : item.source === OPTECH.name && titleHit ? item.description : excerpt;
    item.relevance_tier = now.getTime() - Date.parse(item.published_at) > 30 * 86400000 ? 2 : titleHit || descriptionHit ? 0 : 1;
    seen.add(item.url);
    return true;
  }).sort(articleOrder).slice(0, 5)
    .map(({ match_text, description_match_text, ...item }) => ({ ...item, age_days: Math.floor((now.getTime() - Date.parse(item.published_at)) / 86400000) }));
}
function formatSearch(articles, checked, errors, catalogFallbacks, query, now) {
  const top = articles[0];
  const scope = [...new Set(checked.map(source => source.source))].join(', ') || 'none (all source reads failed)';
  const lead = top ? `${top.source} published "${top.title}" on ${top.published_at}${top.age_days > 30 ? ' (archive coverage, over 30 days old)' : ''}. ${top.topic_excerpt || top.description ? `Publisher excerpt: "${top.topic_excerpt || top.description}"${top.topic_excerpt ? '' : ' (description may be truncated)'}. ` : ''}Source: ${top.url}.`
    : checked.length ? `No dated matching reports for "${query}" were found in the checked sources.`
      : 'The news sources could not be read; no news result is being asserted.';
  const readings = articles.map((item, i) => `${i + 1}. ${item.source}${item.author ? `; ${item.author}` : ''} (${item.url}): "${item.title}"; published ${item.published_at}; ${item.license} (${item.license_url}).${item.match_scope === 'article_body' ? ' Background match in an article sentence.' : ''}${item.relevance_tier === 2 ? ' Archive coverage, over 30 days old.' : ''}${item.topic_excerpt ? ` Publisher excerpt: "${item.topic_excerpt}"` : item.description ? ` Publisher description (possibly truncated): "${item.description}"` : ''}`).join('\n');
  // Canonical answer and the existing YAML's summary signal both contain evidence.
  const answer = `${lead}${readings ? '\n\n' + readings : ''}\n\nChecked coverage for "${query}": ${scope}. Reports within 30 days precede archive coverage; direct title/description matches precede background sentence matches within recent and archive coverage. Newest publication first within each group. This is not a global news ranking.${errors.length ? ` ${errors.length} source reads failed; see source_errors.` : ''}`;
  const short = top ? `${top.source} reported "${top.title}".` : null;
  const prefix = top ? `${top.source} reports: "` : '';
  const room = 80 - Array.from(prefix).length - 3;
  const title = top ? (Array.from(top.title).length <= room ? top.title : Array.from(top.title).slice(0, room - 1).join('').replace(/\s+\S*$/, '') + '…') : '';
  const brief = short && Array.from(short).length <= 80 ? short
    : top ? `${prefix}${title}".`
      : checked.length ? 'No dated matching reports were found in the checked sources.' : 'The news sources could not be read.';
  return {
    intent: 'NEWS_SEARCH_GENERAL', query, answer, summary: answer, brief,
    sources: articles.map(item => item.url), result_count: articles.length,
    articles, readings, headline: top?.title || null, source: top?.source || null,
    url: top?.url || null, published_at: top?.published_at || null,
    published_unix: top ? Math.floor(Date.parse(top.published_at) / 1000) : 0,
    on_topic: articles.length > 0, confidence: top ? 0.94 : checked.length ? 0.7 : 0,
    confidence_basis: 'Compatibility retrieval-status heuristic, not a calibrated probability of factual correctness.',
    source_feed: [...new Set(articles.map(item => item.source))].join(', '),
    coverage: scope, ordering: 'recent direct title/description matches, recent background sentence matches, archive direct matches, archive background sentence matches; publication date descending within each group',
    sources_checked: checked, source_errors: errors, catalog_fallbacks: catalogFallbacks,
    retrieval_status: !checked.length ? 'unavailable' : !articles.length ? 'no_matches' : errors.length ? 'partial' : 'ok',
    attribution: 'Titles and excerpts quoted from the credited publishers, without endorsement. Authors, original links and reuse licences are listed per article. Formatting is normalized; long descriptions and briefs are explicitly abridged. GOV.UK: Contains public sector information licensed under the Open Government Licence v3.0. No images, logos or model-generated news claims.',
    as_of: now.toISOString(), source_cache_max_age_seconds: 300, query_source_cache_max_age_seconds: 60,
    source_failure_backoff_max_age_seconds: 30,
    source_cache_scope: 'bounded isolate memory and optional Cloudflare colocation cache; original fetch timestamps preserved',
  };
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    if (path !== '/news' && !path.startsWith('/news/')) return original.fetch(request, env, ctx);
    if (!['GET', 'HEAD'].includes(request.method)) return response({ error: 'method_not_allowed' }, 405);
    let raw;
    try { raw = path.startsWith('/news/') ? decodeURIComponent(path.slice(6)) : url.searchParams.get('query') || url.searchParams.get('q') || url.searchParams.get('search') || url.searchParams.get('question'); }
    catch { return response({ error: 'invalid_query_encoding' }, 400); }
    const query = extractQuery(raw, !url.searchParams.has('query') && url.searchParams.has('question'));
    if (Array.from(query).length > 200) return response({ error: 'query_too_long', message: 'Search query must be at most 200 characters.' }, 400);
    if (pending.size > 16) return response({ error: 'busy', message: 'The public-source queue is busy; retry later.' }, 429);
    const start = url.searchParams.get('news_window_start'), end = url.searchParams.get('news_window_end');
    const budget = ctx?.newswireBudget || new RetrievalBudget();
    const body = await search(query, start && Number.isFinite(Date.parse(start)) ? Date.parse(start) : null,
       end && Number.isFinite(Date.parse(end)) ? Date.parse(end) : Date.now(), budget);
    if (!ctx?.newswireBudget) await budget.flush();
    const r = response(body, body.retrieval_status === 'unavailable' ? 503 : 200);
    return request.method === 'HEAD' ? new Response(null, r) : r;
  },
};

// Exposed for evidence-based local checks; no extra HTTP route is installed.
export { parseFeed, matcher, extractQuery, topicExcerpt, editorialMetadata, governmentQuery, isNewsArticle, articleOrder, originalVOA, parseOptechFeed, optechTopic, OPTECH_NOTICE, globalVoicesArchiveURLs, economicTopic, statementBody, governmentArchiveURL, nciTopic, readSource };
