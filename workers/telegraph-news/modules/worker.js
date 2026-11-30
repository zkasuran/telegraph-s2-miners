// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
import { absoluteWindow } from './publication-window.mjs';
import { RetrievalBudget } from './retrieval-budget.mjs';
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var GLOBALVOICES = "https://globalvoices.org/feed/";
var WIKINEWS = "https://en.wikinews.org/w/api.php";
var NASA = "https://www.nasa.gov/news-release/feed/";
var EC_PRESS = "https://ec.europa.eu/commission/presscorner/api/rss?language=en&pagesize=15";
var US_GOV_FEEDS = [
  ["https://www.nist.gov/news-events/news/rss.xml", "NIST"],
  ["https://www.nsf.gov/rss/rss_www_news.xml", "the US National Science Foundation"],
  ["https://www.energy.gov/rss/articles.xml", "the US Department of Energy"]
];
var CREDIT_GV = "Reporting from Global Voices, CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/).";
var CREDIT_WIKINEWS = "Reporting from Wikinews, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).";
var CREDIT_NASA = "News releases from NASA, a work of the United States Government.";
var LICENSED_FEEDS = "Global Voices, Wikinews, the European Commission, NASA, NIST, the NSF and the US Department of Energy";
var CREDIT_USGOV = "News releases from United States Government agencies, which carry no copyright.";
var CREDIT_EC = "Press releases (C) European Union, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), summarised here.";
var CATEGORY = {
  world: "world",
  international: "world",
  global: "world",
  business: "business",
  economy: "business",
  finance: "business",
  markets: "business",
  politics: "politics",
  election: "politics",
  government: "politics",
  technology: "technology",
  tech: "technology",
  ai: "technology",
  software: "technology",
  science: "science",
  climate: "science",
  environment: "science",
  space: "science",
  health: "health",
  medicine: "health",
  covid: "health",
  entertainment: "entertainment",
  film: "entertainment",
  music: "entertainment",
  arts: "entertainment",
  education: "education",
  school: "education"
};
var UA = "telegraph-newswire-miner/1.0 (+https://github.com/zkasuran/telegraph-newswire-miner; zkasuran@gmail.com)";
var TEMPLATE = /^(\{.*\}|%7b.*%7d|:?(topic|category|query|q|search|question|keyword|keywords))$/i;
var HL_FILLER = "what's|whats|what is|what are|headlines|headline|stories|story|latest|current|recent|breaking|news|about|regarding|around|related|category|topic|please|today|show|tell|give|me|any|now|the|top|are|is|on|for|in|to|of|what";
var NS_FILLER = "what's|whats|what is|search for|search|find me|find|look up|look|articles|article|stories|story|latest|recent|relevant|most|regarding|around|related|about|news|please|today|show|tell|give|know|have|you|do|the|for|on|to|of|me|any|now|is|are|up|what";
var HL_HAS = new RegExp(`\\b(?:${HL_FILLER})\\b`, "i");
var HL_ALL = new RegExp(`\\b(?:${HL_FILLER})\\b`, "gi");
var NS_HAS = new RegExp(`\\b(?:${NS_FILLER})\\b`, "i");
var NS_ALL = new RegExp(`\\b(?:${NS_FILLER})\\b`, "gi");
function extractTerm(raw, has, all) {
  if (raw == null) return null;
  let s = String(raw).trim();
  if (!s) return null;
  if (TEMPLATE.test(s)) return null;
  s = s.replace(/[?!.]+$/, "").trim();
  if (!/\s/.test(s) || !has.test(s)) return s;
  const cleaned = s.replace(all, " ").replace(/[?!.,]+/g, " ").replace(/\s+/g, " ").trim();
  return cleaned || null;
}
__name(extractTerm, "extractTerm");
function extractTopic(raw) {
  if (raw == null) return null;
  let s = String(raw).trim();
  if (!s) return null;
  if (TEMPLATE.test(s)) return null;
  s = s.replace(/[?!.]+$/, "").trim();
  const about = /\b(?:about|regarding|concerning|on the (?:topic|subject) of|related to|covering|(?:news|articles?|stories|story|updates?|coverage)\s+(?:on|about|regarding|for|around|covering))\s+(.+)$/i.exec(s);
  let core = about ? about[1] : s;
  core = core.replace(
    /[\s,]+(?:from\b|published\b|in the (?:last|past)\b|over the (?:last|past)\b|during\b|between\b|excluding\b|except\b|within\b|as of\b|since\b|before\b|after\b|dated\b|limited to\b|restricted to\b)[\s\S]*$/i,
    ""
  );
  const LEAD = /^\s*(?:please\s+)?(?:can you\s+|could you\s+)?(?:return|find|fetch|get|give(?:\s+me)?|show(?:\s+me)?|list|provide|search(?:\s+for)?|look\s+up|tell\s+me|pull(?:\s+up)?|surface|round\s+up|the|top|latest|most\s+recent|recent|breaking|current|best|leading|first|main|key|a|an|some|any|all|\d+|five|ten|three|four|two|several)\b[\s,]*/i;
  let prev;
  do {
    prev = core;
    core = core.replace(LEAD, "");
  } while (core !== prev && core);
  core = core.replace(/\b(?:news\s+)?(?:headlines?|articles?|stories|story|coverage|reports?|pieces?|updates?)\b/gi, " ").replace(/\bnews\b/gi, " ").replace(/^\s*(?:on|of|for|in|about|regarding|around)\b[\s,]*/i, "").replace(/[\s,]+$/, "").replace(/^[\s,]+/, "").replace(/\s+/g, " ").trim();
  if (core) return core;
  return extractTerm(raw, NS_HAS, NS_ALL);
}
__name(extractTopic, "extractTopic");
function stripCdata(s) {
  return String(s).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
}
__name(stripCdata, "stripCdata");
function decodeEntities(s) {
  return String(s).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0*39;/g, "'").replace(/&apos;/g, "'").replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10))).replace(/&amp;/g, "&");
}
__name(decodeEntities, "decodeEntities");
function clean(s) {
  return decodeEntities(stripCdata(s)).replace(/\s+/g, " ").trim();
}
__name(clean, "clean");
function cleanTitle(title, source) {
  if (source && title.endsWith(` - ${source}`)) return title.slice(0, -(source.length + 3)).trim();
  return title;
}
__name(cleanTitle, "cleanTitle");
function relTime(pubDate) {
  const t = Date.parse(pubDate || "");
  if (Number.isNaN(t)) return "";
  const mins = Math.round((Date.now() - t) / 6e4);
  if (mins < 0) return "";
  if (mins < 2) return "just now";
  if (mins < 60) return `about ${mins} minutes ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `about ${hrs} hour${hrs === 1 ? "" : "s"} ago`;
  const days = Math.round(hrs / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}
__name(relTime, "relTime");
function pubUnix(pubDate, given) {
  if (Number.isFinite(given)) return given;
  const t = Date.parse(pubDate || "");
  return Number.isNaN(t) ? 0 : Math.floor(t / 1e3);
}
__name(pubUnix, "pubUnix");
async function fetchText(url, timeoutMs = 7e3) {
  const r = await fetch(url, {
    headers: { accept: "application/rss+xml, application/atom+xml, application/xml, text/xml", "user-agent": UA },
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!r.ok) throw new Error(`http ${r.status}`);
  return r.text();
}
__name(fetchText, "fetchText");
async function fetchJson(url, timeoutMs = 5e3) {
  const r = await fetch(url, { headers: { accept: "application/json", "user-agent": UA }, signal: AbortSignal.timeout(timeoutMs) });
  if (!r.ok) throw new Error(`http ${r.status}`);
  return r.json();
}
__name(fetchJson, "fetchJson");
function buildAnswer(items, opt) {
  const top = items[0];
  const rel = relTime(top.pubDate);
  const recent = rel ? ` (${rel})` : "";
  const t0 = cleanTitle(top.title, top.source);
  const src0 = top.source || "an unnamed source";
  const note0 = top.note ? ` (${top.note})` : "";
  let lead;
  if (opt.offTopic) {
    lead = `No current article on "${opt.label}" was found in the licensed feeds read here. The latest story available is "${t0}" from ${src0}${note0}`;
  } else if (opt.mode === "headlines") {
    lead = opt.label === "top stories" ? `The top news headlines today are "${t0}" from ${src0}${note0}` : `The top ${opt.label} news headlines today are "${t0}" from ${src0}${note0}`;
  } else {
    lead = `Recent news articles about ${opt.label} include "${t0}" from ${src0}${note0}`;
  }
  const sentence = `${lead}, published ${top.pubDate}${recent}.`;
  const list = items.slice(0, 5).map((it, i) => {
    const t = cleanTitle(it.title, it.source);
    const s = it.source || "unknown source";
    const n = it.note ? ` (${it.note})` : "";
    const u = opt.includeUrl && it.link ? ` (${it.link})` : "";
    return `(${i + 1}) "${t}" from ${s}${n}${u}, published ${it.pubDate}`;
  }).join("; ");
  const alsoTitles = items.slice(1, 3).map((it) => `"${cleanTitle(it.title, it.source)}"`);
  const also = !alsoTitles.length ? "" : ` Also in the top: ${alsoTitles.join(" and ")}.`;
  let summary;
  if (opt.mode === "search") {
    summary = opt.offTopic ? `No current article specifically about ${opt.label} was found in the licensed feeds read here. The most recent items the feeds returned are listed below with their sources and dates.` : `Recent coverage related to ${opt.label} was found in the licensed feeds read here. The matching articles are listed below with their sources and publication dates.`;
  } else {
    summary = `${sentence}${also}`;
  }
  const readings = `${list}.`;
  const articles = items.slice(0, 5).map((it) => ({
    title: cleanTitle(it.title, it.source),
    source: it.source || null,
    url: it.link || null,
    published_at: it.pubDate || null,
    ...it.points != null ? { points: it.points } : {},
    ...it.num_comments != null ? { comments: it.num_comments } : {}
  }));
  const body = {
    intent: opt.intent,
    headline: t0,
    source: top.source || null,
    url: top.link || null,
    published_at: top.pubDate || null,
    published_unix: pubUnix(top.pubDate, top.published_unix),
    result_count: articles.length,
    articles,
    summary,
    readings,
    confidence: opt.confidence,
    source_feed: opt.feed,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
  body[opt.mode === "headlines" ? "topic" : "query"] = opt.label;
  return body;
}
__name(buildAnswer, "buildAnswer");
function noResults(intent, key, label, feed) {
  const summary = intent === "NEWS_SEARCH" ? `No current article specifically about ${label} was found in the licensed feeds read here.` : `No current news headlines were found for "${label}".`;
  const body = {
    intent,
    headline: null,
    source: null,
    url: null,
    published_at: null,
    published_unix: 0,
    result_count: 0,
    articles: [],
    summary,
    confidence: 0.7,
    source_feed: feed,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
  body[key] = label;
  return body;
}
__name(noResults, "noResults");
function sortRecent(items) {
  return items.slice().sort((a, b) => pubUnix(b.pubDate) - pubUnix(a.pubDate));
}
__name(sortRecent, "sortRecent");
function feedItems(xml, sourceName) {
  const blocks = String(xml).match(/<(?:item|entry)\b[\s\S]*?<\/(?:item|entry)>/gi) || [];
  return blocks.map((b) => {
    const pick = /* @__PURE__ */ __name((tag) => {
      const m = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, "i").exec(b);
      return m ? clean(m[1].replace(/<[^>]+>/g, " ")) : null;
    }, "pick");
    const href = /<link\b[^>]*href="([^"]+)"/i.exec(b);
    const date = pick("pubDate") || pick("published") || pick("updated") || pick("dc:date");
    const author = pick("dc:creator") || pick("author") || pick("name");
    return {
      title: pick("title"),
      link: href ? href[1] : pick("link"),
      source: sourceName,
      author: author && author !== sourceName ? author : null,
      pubDate: date,
      published_unix: date && Number.isFinite(Date.parse(date)) ? Math.floor(Date.parse(date) / 1e3) : 0,
      description: (pick("description") || pick("summary") || "").slice(0, 300) || null
    };
  }).filter((x) => x.title);
}
__name(feedItems, "feedItems");
async function feedArticles(url, sourceName, timeoutMs = 7e3) {
  const xml = await fetchText(url, timeoutMs);
  return feedItems(xml, sourceName);
}
__name(feedArticles, "feedArticles");
async function wikinewsArticles(query) {
  const base = `${WIKINEWS}?action=query&format=json&formatversion=2&prop=extracts&exintro=1&explaintext=1&exlimit=5`;
  const url = query ? `${base}&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrsort=create_timestamp_desc&gsrlimit=5` : `${base}&generator=categorymembers&gcmtitle=Category:Published&gcmsort=timestamp&gcmdir=desc&gcmlimit=5`;
  const d = await fetchJson(url, 8e3);
  return ((d.query || {}).pages || []).map((p) => ({
    title: clean(p.title || ""),
    link: p.title ? `https://en.wikinews.org/wiki/${encodeURIComponent(String(p.title).replace(/ /g, "_"))}` : null,
    source: "Wikinews",
    author: null,
    // A Wikinews article opens with its own dateline, which is the publication date.
    pubDate: datelineOf(p.extract),
    published_unix: datelineOf(p.extract) ? Math.floor(Date.parse(datelineOf(p.extract)) / 1e3) : 0,
    description: clean(String(p.extract || "").split("\n").slice(1).join(" ")).slice(0, 300) || null
  })).filter((x) => x.title);
}
__name(wikinewsArticles, "wikinewsArticles");
function datelineOf(extract) {
  const first = String(extract || "").split("\n")[0].trim();
  const t = Date.parse(first);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}
__name(datelineOf, "datelineOf");
var SYNONYMS = {
  technology: ["tech", "digital", "software", "computing", "internet", "ai", "artificial intelligence", "chip", "semiconductor", "robot"],
  business: ["economy", "economic", "trade", "market", "industry", "commerce", "finance", "investment"],
  politics: ["government", "election", "parliament", "minister", "president", "policy", "summit"],
  science: ["research", "study", "scientist", "discovery", "climate", "space", "physics", "biology"],
  health: ["medical", "medicine", "disease", "hospital", "patient", "vaccine", "outbreak"],
  world: ["international", "global", "foreign", "nation", "country"],
  entertainment: ["film", "music", "culture", "art", "festival", "theatre"],
  education: ["school", "university", "student", "teacher", "learning"],
  sport: ["match", "tournament", "championship", "olympic", "player"]
};
function topicTerms(topic) {
  const t = String(topic).toLowerCase().trim();
  const terms = /* @__PURE__ */ new Set([t]);
  for (const w of t.split(/\s+/)) if (w.length > 3) terms.add(w);
  for (const [key, syns] of Object.entries(SYNONYMS)) {
    if (t === key || t.includes(key) || syns.includes(t)) {
      terms.add(key);
      for (const s of syns) terms.add(s);
    }
  }
  return [...terms];
}
__name(topicTerms, "topicTerms");
var escapeRe = /* @__PURE__ */ __name((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "escapeRe");
function matchTopic(items, topic) {
  if (!topic) return items;
  const res = topicTerms(topic).map((w) => new RegExp(`\\b${escapeRe(w)}\\b`, "i"));
  const inTitle = [];
  const inBody = [];
  for (const it of items) {
    if (res.some((re) => re.test(it.title))) inTitle.push(it);
    else if (res.some((re) => re.test(it.description || ""))) inBody.push(it);
  }
  return [...sortRecent(inTitle), ...sortRecent(inBody)];
}
__name(matchTopic, "matchTopic");
async function newsFor(query, intent, label) {
  const searches = query ? [.../* @__PURE__ */ new Set([query, ...topicTerms(query).slice(0, 4)])].slice(0, 3) : [null];
  const [gv, na, ec, gov1, gov2, gov3, ...wns] = await Promise.all([
    feedArticles(GLOBALVOICES, "Global Voices").catch(() => []),
    feedArticles(NASA, "NASA").catch(() => []),
    feedArticles(EC_PRESS, "European Commission").catch(() => []),
    ...US_GOV_FEEDS.map(([u, name]) => feedArticles(u, name).catch(() => [])),
    ...searches.map((s) => wikinewsArticles(s).catch(() => []))
  ]);
  const gov = [...gov1, ...gov2, ...gov3];
  const seen = /* @__PURE__ */ new Set();
  const wn = wns.flat().filter((it) => {
    if (seen.has(it.title)) return false;
    seen.add(it.title);
    return true;
  });
  const pool = sortRecent([...gv, ...wn, ...na, ...ec, ...gov]);
  const FORTNIGHT = 14 * 86400;
  const nowUnix = Math.floor(Date.now() / 1e3);
  const fresh = intent === "NEWS_HEADLINES" ? pool.filter((it) => it.published_unix && nowUnix - it.published_unix <= FORTNIGHT) : pool;
  const hits = matchTopic(fresh, query);
  const items = hits.length ? hits : fresh;
  const mode = intent === "NEWS_HEADLINES" ? "headlines" : "search";
  if (!items.length) {
    return noResults(
      intent,
      mode === "headlines" ? "topic" : "query",
      label,
      LICENSED_FEEDS
    );
  }
  const used = [...new Set(items.slice(0, 5).map((it) => it.source))];
  const credits = [];
  if (used.includes("Global Voices")) credits.push(CREDIT_GV);
  if (used.includes("Wikinews")) credits.push(CREDIT_WIKINEWS);
  if (used.includes("NASA")) credits.push(CREDIT_NASA);
  if (used.includes("European Commission")) credits.push(CREDIT_EC);
  if (used.some((s) => US_GOV_FEEDS.some(([, name]) => name === s))) credits.push(CREDIT_USGOV);
  const body = buildAnswer(items, {
    intent,
    mode,
    label,
    feed: used.join(", "),
    includeUrl: mode === "search",
    confidence: hits.length ? 0.94 : 0.7,
    offTopic: !hits.length && !!query
  });
  body.attribution = credits.join(" ");
  body.on_topic = hits.length > 0;
  return body;
}
__name(newsFor, "newsFor");
async function getHeadlines(topic) {
  return licensedHeadlines(topic);
}
__name(getHeadlines, "getHeadlines");
// Headline retrieval is separate from the registered news-search behavior.
// Reuse only short titles, dates and links, with the publisher's reuse terms.
var HEADLINE_SOURCES = [
  { url: GLOBALVOICES, name: "Global Voices", license: "CC BY 3.0", license_url: "https://creativecommons.org/licenses/by/3.0/", terms: "https://globalvoices.org/about/" },
  { url: NASA, name: "NASA", license: "NASA factual-use permission", license_url: "https://www.nasa.gov/nasa-brand-center/images-and-media/", terms: "https://www.nasa.gov/nasa-brand-center/images-and-media/" },
  { url: EC_PRESS, name: "European Commission", license: "CC BY 4.0", license_url: "https://creativecommons.org/licenses/by/4.0/", terms: "https://commission.europa.eu/legal-notice_en" },
  { url: US_GOV_FEEDS[0][0], name: "NIST", license: "NIST non-SRD reuse permission", license_url: "https://www.nist.gov/open/license", terms: "https://www.nist.gov/open/license" },
  { url: "https://www.nasa.gov/blogs/feed/", name: "NASA", license: "NASA factual-use permission", license_url: "https://www.nasa.gov/nasa-brand-center/images-and-media/", terms: "https://www.nasa.gov/nasa-brand-center/images-and-media/" },
  { url: "https://www.nasa.gov/blogs/spacestation/feed/", name: "NASA", license: "NASA factual-use permission", license_url: "https://www.nasa.gov/nasa-brand-center/images-and-media/", terms: "https://www.nasa.gov/nasa-brand-center/images-and-media/" },
  { url: "https://www.eff.org/rss/updates.xml", name: "Electronic Frontier Foundation", license: "CC BY 4.0", license_url: "https://creativecommons.org/licenses/by/4.0/", terms: "https://www.eff.org/copyright" },
  { url: "https://www.metoffice.gov.uk/feed/syndication/news-rss.xml", name: "Met Office", license: "Open Government Licence v3.0", license_url: "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/", terms: "https://www.metoffice.gov.uk/policies/tandc" }
];
const HEADLINE_PUBLISHER_NAMES = new Set(HEADLINE_SOURCES.map(entry => entry.name.toLowerCase()));
var HEADLINE_CATALOG = null;
var HEADLINE_PENDING = null;
var HEADLINE_CATALOG_TTL = 60000;
var HEADLINE_UPSTREAM_QUEUE = Promise.resolve();
var HEADLINE_FEED_CACHE = new Map();
var HEADLINE_FEED_PENDING = new Map();
var HEADLINE_CATEGORY_TERMS = {
  technology: ["technology", "tech", "digital", "software", "computing", "internet", "AI", "artificial intelligence", "chatbot", "chip", "semiconductor", "robot", "cybersecurity", "cryptography", "electronics"],
  // Bare "space" also describes social/creative venues. Require an explicit
  // physical-space term instead; retain publisher science category matches.
  science: ["science", "research", "researcher", "researchers", "scientist", "scientists", "discovery", "spaceflight", "space exploration", "space station", "space telescope", "space mission", "space launch", "space rocks", "outer space", "deep space", "deep-space", "astronaut", "astronauts", "spacewalk", "spacewalkers", "satellite", "satellites", "orbit", "orbital", "physics", "biology", "telescope", "galaxies", "galaxy", "planet", "astronomy", "laser"],
  climate: ["climate", "global warming", "greenhouse", "carbon emissions", "atmospheric carbon dioxide", "methane", "decarbonization"],
  environment: ["environment", "biodiversity", "pollution", "wildlife", "deforestation", "recycling", "environmental protection", "environmental problems", "nature conservation", "wildlife conservation", "marine conservation", "marine ecosystem", "forest ecosystem", "natural habitat", "wildlife habitat", "nature projects", "nature restoration", "nature recovery", "water investment"],
  health: ["health", "medical", "medicine", "disease", "hospital", "patient", "vaccine", "outbreak", "cancer", "NHS", "clinical", "biomonitoring"],
  business: ["business", "economy", "economic", "trade", "market", "industry", "commerce", "finance", "investment"],
  politics: ["politics", "government", "election", "parliament", "minister", "president", "policy", "summit"],
  entertainment: ["entertainment", "film", "music", "culture", "festival", "theatre"],
  education: ["education", "school", "university", "student", "teacher", "learning"]
};
function metOfficeNewsItems(xml) {
  // The advertised RSS may be used for any purpose, but its supplied content
  // and links must not be edited. Use whole plain-text title/description fields;
  // never scrape the article page or copy content:encoded/media. A changed feed
  // requiring HTML conversion is refused rather than silently rewriting it.
  return (String(xml).match(/<item\b[\s\S]*?<\/item>/gi) || []).map((block) => {
    const field = (tag) => {
      const match = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, "i").exec(block);
      if (!match) return null;
      return /^<!\[CDATA\[/.test(match[1]) ? stripCdata(match[1]) : decodeEntities(match[1]);
    };
    const title = field("title"), description = field("description"), link = field("link"), author = field("author"), pubDate = field("pubDate");
    if (!title || !description || author !== "Met Office" || !pubUnix(pubDate) ||
        [title, description, author].some((text) => /[<>]/.test(text) || text.length > 2000)) return null;
    let url;
    try { url = new URL(link); } catch { return null; }
    if (url.protocol !== "https:" || url.hostname !== "www.metoffice.gov.uk" || url.username || url.password ||
        !/^\/about-us\/news-and-media\/media-centre\/(?:weather-and-climate-news|corporate-news)\//.test(url.pathname)) return null;
    return { title, description, link, author, pubDate, published_unix: pubUnix(pubDate), source: "Met Office", categories: [], preserve_text: true };
  }).filter(Boolean);
}
function headlineFeedItems(xml, sourceName) {
  if (!/<(?:rss|feed)\b/i.test(xml)) throw new Error("response is not an RSS or Atom feed");
  if (sourceName === "Met Office") return metOfficeNewsItems(xml);
  if (sourceName === "FBI New York") return fbiNewYorkItems(xml);
  const blocks = String(xml).match(/<(?:item|entry)\b[\s\S]*?<\/(?:item|entry)>/gi) || [];
  return blocks.map((block) => {
    const pick = (tag) => {
      const match = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, "i").exec(block);
      // CDATA is an XML text wrapper, not HTML. Unwrap it before removing tags,
      // or a whole byline/description disappears along with the wrapper.
       return match ? clean(decodeEntities(stripCdata(match[1])).replace(/<[^>]+>/g, " ")) : null;
    };
    const date = pick("pubDate") || pick("published") || pick("dc:date");
    const creators = [...block.matchAll(/<dc:creator\b[^>]*>([\s\S]*?)<\/dc:creator>/gi)].map((match) => clean(decodeEntities(stripCdata(match[1])).replace(/<[^>]+>/g, " "))).filter(Boolean);
    const href = /<link\b[^>]*href="([^"]+)"/i.exec(block);
    const categories = [...block.matchAll(/<category\b[^>]*>([\s\S]*?)<\/category>/gi)].map((match) => clean(stripCdata(match[1]).replace(/<[^>]+>/g, " "))).filter(Boolean);
    return {
      title: pick("title"), link: href ? clean(href[1]) : pick("link"),
       source: sourceName, author: creators.length ? creators.join("; ") : pick("author") || null,
      pubDate: date, published_unix: pubUnix(date),
      description: (pick("description") || pick("summary") || "").slice(0, 300),
      categories
    };
  }).filter((item) => item.title);
}
function headlineMatches(item, topic, allowPublisherPrefix = false) {
  const normalized = String(topic || "").toLowerCase().trim();
  if (!normalized || ["world", "world news", "international", "global", "general", "top stories"].includes(normalized)) return true;
  if (item.source === "Federal Reserve Board") {
    // These are publisher-labelled policy/banking announcements, not claims
    // about market moves. A committee schedule is not an interest-rate decision.
    const categories = item.categories || [];
    const text = `${item.title || ""} ${item.description || ""}`;
    const banking = categories.some((value) => ["Banking and Consumer Regulatory Policy", "Orders on Banking Applications", "Enforcement Actions"].includes(value)) || /\b(?:banks?|banking|credit unions?|payment services)\b/i.test(text);
    const monetary = categories.includes("Monetary Policy");
    if (normalized === "business" || normalized === "finance") return banking || monetary || /\b(?:business|economic|economy|financial|finance|investment)\b/i.test(text);
    if (normalized === "banking" || normalized === "central banking") return banking;
    if (normalized === "economy") return monetary || /\b(?:economy|economic|inflation|gross domestic product)\b/i.test(text);
    if (normalized === "fomc") return /\b(?:FOMC|Federal Open Market Committee)\b/i.test(text);
  }
  const text = `${item.title || ""} ${item.description || ""} ${item.source || ""}`;
  const aliases = { tech: "technology" };
  const category = aliases[normalized] || normalized;
  let terms = HEADLINE_CATEGORY_TERMS[category];
  if (normalized === "ai" || normalized === "artificial intelligence") terms = ["AI", "artificial intelligence", "chatbot"];
  if (["european union", "eu", "european commission"].includes(normalized)) terms = ["European Union", "EU", "European Commission"];
  const matches = (term) => new RegExp(`(?:^|[^\\p{L}\\p{N}])${escapeRe(term)}(?=$|[^\\p{L}\\p{N}])`, "iu").test(text);
  // Categories have explicit synonyms; entities and compound queries require
  // their full phrase, rather than any single token (e.g. "New" or "South").
  // A category is a label, not an article sentence. Substring matching an
  // instrument name such as Deep Space Climate Observatory falsely labels a
  // weather article as climate reporting. Require an exact category label.
  const categories = (item.categories || []).map((value) => value.toLowerCase().trim());
  const labels = terms || [normalized];
  // EFF's full article bodies can mention entities as historical background.
  // For non-category queries require a direct title or exact category match,
  // rather than treating "New York Times" in a podcast excerpt as New York news.
  const titleMatches = (term) => new RegExp(`(?:^|[^\\p{L}\\p{N}])${escapeRe(term)}(?=$|[^\\p{L}\\p{N}])`, "iu").test(item.title || "");
  const isEFF = item.source === "Electronic Frontier Foundation";
  if (labels.some(isEFF && !terms ? titleMatches : matches) || labels.some(term => categories.includes(term.toLowerCase()))) return true;
  // An unquoted publisher prefix may identify the publication, not a literal
  // phrase in its headline. Only trust the catalog attribution and require the
  // remaining topic in the title. Preserve all existing direct phrase matches.
  const publisher = String(item.source || "").toLowerCase();
  if (!allowPublisherPrefix || terms || !HEADLINE_PUBLISHER_NAMES.has(publisher)) return false;
  const aliasesForPublisher = isEFF ? [publisher, "eff"] : [publisher];
  const prefix = aliasesForPublisher.find(name => normalized.startsWith(name + " "));
  const subject = prefix && normalized.slice(prefix.length + 1).trimStart();
  return Boolean(subject && titleMatches(subject));
}
function headlineNewsItem(item, topic) {
  const broad = !topic || /^(?:world(?: news)?|international|global|general|top stories|science|space|technology|tech|health|education|politics|business|entertainment|environment|climate)$/i.test(topic.trim());
  const materialRequest = /\b(?:images?|photos?|photographs?|pictures?|events?|celebrat(?:e|ion)|aaron swartz)\b/i.test(topic || "");
  // Scenic image captions and invitations are useful resources, but do not
  // occupy broad reported-news slots. Explicit material requests retain them.
  if (broad && !materialRequest && item.source === "NASA" && (item.categories || []).includes("Topography") && /\/earth-observatory\//i.test(item.link || "")) return false;
  if (broad && !materialRequest && item.source === "Electronic Frontier Foundation" && /^(?:join (?:us|eff)\b|celebrate\b)/i.test(item.title || "")) return false;
  if (item.source === "European Commission") {
    let url;
    try { url = new URL(item.link); } catch { return false; }
    if (url.protocol !== "https:" || url.hostname !== "ec.europa.eu") return false;
    // A companion factsheet or Q&A is documentation, not another news event.
    // Keep such records only for an explicit request for that material. Speeches
    // and statements remain accurately labelled by their verbatim source titles.
    if (/\/fs_\d+_/i.test(url.pathname)) return /\b(?:factsheets?|fact sheets?)\b/i.test(topic || "");
    if (/\/qanda_\d+_/i.test(url.pathname)) return /\b(?:q&a|questions? and answers?|questions?)\b/i.test(topic || "");
    return true;
  }
  if (item.source !== "NASA") return true;
  let path;
  try {
    const url = new URL(item.link);
    if (url.protocol !== "https:" || !["www.nasa.gov", "science.nasa.gov"].includes(url.hostname)) return false;
    path = url.pathname;
  } catch { return false; }
  // NASA's broad RSS endpoint mixes news with photo captions and reference
  // bulletins. A recently uploaded image is not a new reported event. Preserve
  // these resources only when the caller explicitly asks for that material.
  if (path.startsWith("/image-article/")) return /\b(?:images?|photos?|photographs?|pictures?)\b/i.test(topic || "");
  const general = !topic || /^(?:nasa|world(?: news)?|international|global|general|top stories|science|space|technology|tech|health)$/i.test(topic.trim());
  if (general && /\/nesc\/tb-/i.test(path)) return false;
  return true;
}
async function headlineFeedText(url, format, budget) {
  const fresh = (entry) => entry && Date.now() - Date.parse(entry.fetched_at) >= 0 && Date.now() - Date.parse(entry.fetched_at) < HEADLINE_CATALOG_TTL;
  if (fresh(HEADLINE_FEED_CACHE.get(url))) return HEADLINE_FEED_CACHE.get(url);
  if (HEADLINE_FEED_PENDING.has(url)) return HEADLINE_FEED_PENDING.get(url);
  const job = HEADLINE_UPSTREAM_QUEUE.catch(() => {}).then(async () => {
    if (fresh(HEADLINE_FEED_CACHE.get(url))) return HEADLINE_FEED_CACHE.get(url);
    // Cache only successfully validated public feed bodies, for at most 60s.
    // The timestamp is the origin read, never the time a cached body is reused.
    const cache = typeof caches !== "undefined" ? caches.default : null;
    const key = new Request(`https://telegraph-news.margyn.workers.dev/__public-feed-cache?v=1&url=${encodeURIComponent(url)}`);
    if (cache) {
      try {
        const hit = await budget.cache('match', key);
        const fetched_at = hit && hit.headers.get("x-newswire-fetched-at");
        const age = fetched_at ? Date.now() - Date.parse(fetched_at) : Infinity;
        if (hit && age >= 0 && age < HEADLINE_CATALOG_TTL) {
          const entry = { text: await hit.text(), fetched_at };
          HEADLINE_FEED_CACHE.set(url, entry);
          return entry;
        }
      } catch {}
    }
    let text;
    const read = async (timeoutMs) => {
      const response = await budget.fetch(url, {
        headers: { accept: format === "json" ? "application/json" : format === "html" ? "text/html" : "application/rss+xml, application/atom+xml, application/xml, text/xml", "user-agent": UA },
        signal: AbortSignal.timeout(timeoutMs)
      });
      if (!response.ok) {
        await response.body?.cancel();
        throw new Error(`http ${response.status}`);
      }
      return response.text();
    };
    try {
      // The larger EC response was observed taking longer than the old 4s
      // timeout in production. It is an optional sparse-topic expansion, not a
      // replacement for the fast core feed. Make one bounded 8s attempt only.
      text = await read(url === "https://ec.europa.eu/commission/presscorner/api/rss?language=en&pagesize=100" ? 8000 : 4000);
    } catch (error) {
    if (/budget exhausted|redirect chain|Invalid public-source redirect/.test(String(error.message))) throw error;
    if (url === "https://ec.europa.eu/commission/presscorner/api/rss?language=en&pagesize=100") throw error;
    // A live post-deployment check observed a transient HTTP 520 from EC.
    // Retry transport/rate-limit/server failures once, sequentially, with backoff.
    if (/^http /.test(String(error.message)) && !/^http (?:408|429|5\d\d)$/.test(String(error.message))) throw error;
    await new Promise((resolve) => setTimeout(resolve, 600));
      text = await read(2000);
    }
    if (text.length > 2000000) throw new Error("source exceeds response limit");
    if (format === "json") {
      const body = JSON.parse(text);
      if (!body || typeof body !== "object" || body.error) throw new Error("invalid source JSON");
    } else if (format === "html") {
      if (!/application\/ld\+json/i.test(text)) throw new Error("article contains no structured publication metadata");
    } else if (!headlineFeedItems(text, "").length) throw new Error("feed contains no parseable titles");
    const fetched_at = new Date().toISOString();
    if (cache) {
      try { await budget.cache('put', key, new Response(text, { headers: { "content-type": format === "json" ? "application/json" : format === "html" ? "text/html" : "application/rss+xml", "cache-control": "public, max-age=60", "x-newswire-fetched-at": fetched_at } })); } catch {}
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
    const entry = { text, fetched_at };
    HEADLINE_FEED_CACHE.set(url, entry);
    return entry;
  });
  HEADLINE_UPSTREAM_QUEUE = job.then(() => {}, () => {});
  HEADLINE_FEED_PENDING.set(url, job);
  try { return await job; } finally { HEADLINE_FEED_PENDING.delete(url); }
}
async function headlineCatalog(budget) {
  if (HEADLINE_CATALOG && HEADLINE_CATALOG.sources.every((source) => Date.now() - Date.parse(source.fetched_at) < HEADLINE_CATALOG_TTL)) return HEADLINE_CATALOG;
  if (HEADLINE_PENDING) return HEADLINE_PENDING;
  HEADLINE_PENDING = (async () => {
    const items = [], sources = [], errors = [];
    for (const source of HEADLINE_SOURCES) {
      try {
        const result = await headlineFeedText(source.url, "xml", budget);
        const records = headlineFeedItems(result.text, source.name);
        if (!records.length) throw new Error("feed contains no parseable titles");
        const fetched_at = result.fetched_at;
        sources.push({ source: source.name, url: source.url, fetched_at, license: source.license, license_url: source.license_url, terms_url: source.terms });
        for (const item of records) items.push({ ...item, source_feed: source.url, fetched_at, license: source.license, license_url: source.license_url });
      } catch (error) {
        errors.push({ source: source.name, url: source.url, error: String(error.message || error) });
      }
    }
    const catalog = { at: Date.now(), items, sources, errors };
    // An entirely failed refresh must not become a cached successful response.
    if (sources.length) HEADLINE_CATALOG = catalog;
    return catalog;
  })();
  try { return await HEADLINE_PENDING; } finally { HEADLINE_PENDING = null; }
}
const MAX_RETURNED_HEADLINES = 5;
function headlineCount(raw) {
  // Remove the quantity only from a leading modifier + headline noun frame.
  const match = /^(\s*(?:(?:please\s+)?(?:show(?:\s+me)?|give\s+me|list|find|get|provide)\s+(?:the\s+)?)?)(\d{1,3})\s+((?:(?:top|latest|newest|recent|current|breaking)\s+)?headlines?)(?=$|[\s?!.,])/i.exec(raw || "");
  if (match) return { count: Number(match[2]), topic: match[1] + match[3].replace(/^newest\b/i, "latest") + raw.slice(match[0].length) };
  const inverted = /^(\s*(?:(?:please\s+)?(?:show(?:\s+me)?|give\s+me|list|find|get|provide)\s+)?)(?:the\s+)?(top|latest|newest|recent|current|breaking)\s+(\d{1,3})\s+(headlines?)(?=$|[\s?!.,])/i.exec(raw || "");
  if (!inverted) return null;
  const modifier = inverted[2].replace(/^newest$/i, "latest");
  return { count: Number(inverted[3]), topic: `${inverted[1]}${modifier} ${inverted[4]}${raw.slice(inverted[0].length)}` };
}
async function licensedHeadlines(topic, requestedDays = 14, todayOnly = false, explicitWindow = null, todayAt = null, literalTopic = false, limit = MAX_RETURNED_HEADLINES) {
  // Edge-cache operations share the invocation's platform limit with source
  // requests. Verify publications first; persist optional source bodies only
  // after retrieval, using the shared, redirect-aware request budget.
  const budget = new RetrievalBudget();
  let catalog = await headlineCatalog(budget);
  let now = explicitWindow ? new Date(Math.min(Date.now(), Date.parse(explicitWindow.end))) : new Date(todayAt ?? Date.now());
  let from = explicitWindow ? new Date(explicitWindow.start) : todayOnly ? new Date(`${now.toISOString().slice(0, 10)}T00:00:00.000Z`) : new Date(now.getTime() - requestedDays * 86400000);
  const windowLabel = explicitWindow ? explicitWindow.basis : todayOnly ? "today (UTC)" : `past ${requestedDays} ${requestedDays === 1 ? "day" : "days"}`;
  const label = topic || "top stories";
  const eligible = (item) => {
    const published = Date.parse(item.pubDate || "");
    return Number.isFinite(published) && published >= from.getTime() && published <= now.getTime() && item.link && /^https?:\/\//i.test(item.link) && headlineNewsItem(item, topic) && headlineMatches(item, topic, !literalTopic);
  };
  // The advertised field-office feed has original titles, teasers and dates,
  // but uses permalink GUIDs without <link>. Read it only for this region;
  // never turn unrelated national releases into New York regional news.
  if (/^(?:New York|FBI New York)$/i.test(topic?.trim() || "")) {
    const extra = await headlineNewYork(budget);
    catalog = { ...catalog, items: [...catalog.items, ...extra.items], sources: [...catalog.sources, ...extra.sources], errors: [...catalog.errors, ...extra.errors] };
  }
  // One advertised Board RSS read for exact financial/policy requests. Original
  // publication dates still pass the caller's window; old FOMC decisions never
  // become today's news. Other topics keep their existing source-read path.
  if (/^(?:business|finance|economy|banking|central banking|Federal Reserve(?: Board)?|monetary policy|interest rates|FOMC)$/i.test(topic?.trim() || "")) {
    const extra = await headlineFederalReserve(budget);
    catalog = { ...catalog, items: [...catalog.items, ...extra.items], sources: [...catalog.sources, ...extra.sources], errors: [...catalog.errors, ...extra.errors] };
  }
  // Read one publisher's documented public feed and verify only candidates that
  // can enter this request's newest five. Article-level original-VOA attribution
  // is required; a feed byline alone does not clear syndicated content.
  const journalism = await headlineVOA(topic, catalog, eligible, budget);
  catalog = { ...catalog, items: [...catalog.items, ...journalism.items], sources: [...catalog.sources, ...journalism.sources], errors: [...catalog.errors, ...journalism.errors] };
  // Fifteen EC records cover only a fraction of the 14-day window. Expand one
  // bounded public feed for sparse recognized topics before paying for archive
  // paging. The original fast feed remains available even if expansion fails.
  if (topic && (Object.hasOwn(HEADLINE_CATEGORY_TERMS, topic.toLowerCase().trim()) || /^(?:tech|ai|european union|eu|european commission)$/i.test(topic.trim()) || /\b(?:factsheets?|fact sheets?|q&a|questions? and answers?)\b/i.test(topic)) && new Set(catalog.items.filter(eligible).map((item) => item.link)).size < 5) {
    const extra = await headlineCommission(budget);
    catalog = { ...catalog, items: [...catalog.items, ...extra.items], sources: [...catalog.sources, ...extra.sources], errors: [...catalog.errors, ...extra.errors] };
  }
  // The first publisher feed is only 15 stories, not the complete 14-day
  // window. Read at most two additional public RSS pages only when needed.
  // This preserves the fast common path and never substitutes unrelated news.
  if (new Set(catalog.items.filter(eligible).map((item) => item.link)).size < 5) {
    const archive = await headlineArchive(from, catalog, eligible, budget);
    catalog = { ...catalog, items: [...catalog.items, ...archive.items], sources: [...catalog.sources, ...archive.sources], errors: [...catalog.errors, ...archive.errors] };
  }
  if (topic && new Set(catalog.items.filter(eligible).map((item) => item.link)).size < 5 && /(?:^|[^\p{L}\p{N}])(?:nasa|artemis|space|mars|moon|lunar|astronauts?|satellites?|jupiter|europa|hubble|webb)(?=$|[^\p{L}\p{N}])/iu.test(topic)) {
    const extra = await headlineNASA(topic, from, eligible, budget, !literalTopic);
    catalog = { ...catalog, items: [...catalog.items, ...extra.items], sources: [...catalog.sources, ...extra.sources], errors: [...catalog.errors, ...extra.errors] };
  }
  // Five feed matches do not establish the newest five reports across sources.
  // Still check the existing government source for a recognized broad category.
  // Exact entity queries keep the previous sparse-result fallback behavior.
  if (topic && (Object.hasOwn(HEADLINE_CATEGORY_TERMS, topic.toLowerCase().trim()) || new Set(catalog.items.filter(eligible).map((item) => item.link)).size < 5)) {
    const extra = await headlineGovernment(topic, from, catalog, eligible, budget);
    catalog = { ...catalog, items: [...catalog.items, ...extra.items], sources: [...catalog.sources, ...extra.sources], errors: [...catalog.errors, ...extra.errors] };
  }
  // A health-only search omits current cancer reports whose title and short
  // description directly identify a medical story. Read one bounded additional
  // public query only for the exact broad health category, preserving relevance.
  // It is checked even with five existing records: newer cancer news may exist.
  if (topic && topic.toLowerCase().trim() === "health") {
    const extra = await headlineGovernment(topic, from, catalog, eligible, budget, "cancer");
    catalog = { ...catalog, items: [...catalog.items, ...extra.items], sources: [...catalog.sources, ...extra.sources], errors: [...catalog.errors, ...extra.errors] };
  }
  // Retrieval may take time: as_of/window must follow the last source read.
  await budget.flush();
  const retrievedAt = new Date();
  now = explicitWindow ? new Date(Math.min(retrievedAt.getTime(), Date.parse(explicitWindow.end))) : todayAt === null ? retrievedAt : new Date(todayAt);
  from = explicitWindow ? new Date(explicitWindow.start) : todayOnly ? new Date(`${now.toISOString().slice(0, 10)}T00:00:00.000Z`) : new Date(now.getTime() - requestedDays * 86400000);
  const seen = new Set();
  const articles = sortRecent(catalog.items).filter((item) => {
    if (!eligible(item) || seen.has(item.link)) return false;
    seen.add(item.link);
    return true;
  }).slice(0, limit).map((item) => ({
    title: item.title, source: item.source, author: item.author,
    description: item.description || null, categories: item.categories || [],
    url: item.link, published_at: item.pubDate,
    source_feed: item.source_feed, fetched_at: item.fetched_at,
    license: item.license, license_url: item.license_url,
    ...(item.original_text_verified ? { original_text_verified: true, verification_url: item.verification_url, verified_at: item.verified_at } : {}),
    ...(item.preserve_text ? { preserve_text: true, terms_url: "https://www.metoffice.gov.uk/policies/tandc", attribution: "Contains public sector information licensed under the Open Government Licence v3.0" } : {})
  }));
  const top = articles[0];
   const scope = "Global Voices and NASA news (up to three RSS pages each), NASA general and space-station blogs, European Commission, NIST, Electronic Frontier Foundation and Met Office news feeds; Met Office RSS titles, descriptions and links are preserved in full, and its forecasts are attributed projections rather than observed outcomes; one VOA top-stories feed with at most five candidate article checks, accepting only original-VOA text with matching title, byline and publication metadata, excluding wire-service contributions and all media; one optional 100-record Commission RSS expansion for sparse recognized categories, bounded NASA metadata for sparse space topics and GOV.UK news search for broad categories or sparse topics, plus one cancer-news query for health; an advertised FBI New York RSS feed only for exact New York/FBI New York requests, retaining field-office news permalinks and source publication timestamps; FBI/DOJ releases are attributed first-party law-enforcement announcements, and charges are allegations rather than findings of guilt; EFF publishes digital-rights analysis and advocacy, government sources publish first-party announcements, VOA is US-government-funded journalism; scenic topography image captions and event invitations are excluded from broad news, and photo captions, engineering reference bulletins and Commission factsheet/Q&A companion documents require an explicit material request" + (/^(?:business|finance|economy|banking|central banking|Federal Reserve(?: Board)?|monetary policy|interest rates|FOMC)$/i.test(topic?.trim() || "") ? "; one advertised Federal Reserve Board press-release RSS feed, retaining original dates, titles and publisher categories; first-party banking and monetary-policy announcements, not market forecasts or independent reporting" : "");
  const readings = articles.map((item, index) => `${index + 1}. ${item.source}${item.author ? `; ${item.author}` : ""} (${item.url}): "${item.title}"; published ${item.published_at}; ${item.license} (${item.license_url}).`).join("\n");
  const lead = top ? `Recent headlines for "${label}" (${windowLabel}; checked sources; newest first):` : catalog.sources.length ? `No matching headlines for "${label}" were found for ${windowLabel} in the successfully checked sources.` : "The news sources could not be read; no headline is being asserted.";
  // The immutable registered YAML maps both label and reason to summary. Supply
  // the complete quoted list there so signal-only clients retain the evidence.
  // Put the complete verbatim title list before long links/licence URLs. Clients
  // with a bounded text view retain all headlines; full attribution still follows.
  const overview = articles.map((item, index) => `${index + 1}. "${item.title}" — ${item.source}, ${new Date(item.published_at).toISOString().slice(0, 10)}.`).join("\n");
  const details = articles.map((item, index) => {
    const text = item.description || "";
    const excerpt = item.preserve_text || text.length <= 160 ? text : text.slice(0, 160).trimEnd() + "…";
    return `[${index + 1}]${excerpt ? ` Publisher ${item.preserve_text ? "description" : "excerpt"}: "${excerpt}"` : ""} Source: ${item.url}${item.author ? `; ${item.author}` : ""}.${item.attribution ? ` ${item.attribution}. Terms: ${item.terms_url}.` : ""}`;
  }).join("\n");
  const credits = [...new Set(articles.map((item) => `${item.source}: ${item.license} (${item.license_url})`))].join("\n");
  const ogl = articles.some((item) => item.source === "GOV.UK" || item.source === "Met Office") ? " Contains public sector information licensed under the Open Government Licence v3.0." : "";
  const summary = `${lead}${overview ? `\n${overview}\n\nSources and publisher context:\n${details}\n\nPublisher licences:\n${credits}` : ""}\n\nPublication window: ${from.toISOString()} to ${now.toISOString()}. Coverage: ${scope}; not a global popularity ranking.${catalog.errors.length ? ` ${catalog.errors.length} source reads failed; see source_errors.` : ""} Publisher text is quoted, with abridgments marked; no endorsement implied.${ogl}`;
  return {
    summary,
    intent: "NEWS_HEADLINES_GENERAL", topic: label,
    top_headline: top ? top.title : null,
    headlines: articles.map((item) => item.title), urls: articles.map((item) => item.url),
    window: `${from.toISOString()} to ${now.toISOString()} (${windowLabel}; publication dates)`,
    headline: top ? top.title : null, source: top ? top.source : null,
    url: top ? top.url : null, published_at: top ? top.published_at : null,
    published_unix: top ? pubUnix(top.published_at) : 0,
    result_count: articles.length, articles, readings,
    on_topic: articles.length > 0, confidence: articles.length ? 0.94 : 0.7,
    source_feed: [...new Set(articles.map((item) => item.source))].join(", "),
    coverage: scope, ordering: "publication time descending within the checked feeds; not a global popularity ranking",
    sources_checked: catalog.sources, source_errors: catalog.errors,
    retrieval_status: !catalog.sources.length ? "unavailable" : !articles.length ? "no_matches" : catalog.errors.length ? "partial" : "ok",
    attribution: "Titles and short publisher descriptions quoted from the named publishers; no endorsement implied. Dates normalized only for sorting and the compact UTC overview; original timestamps, authors and licence links are supplied per article. Publisher excerpts are abridged only where marked with an ellipsis." + ogl,
    as_of: retrievedAt.toISOString(), source_cache_max_age_seconds: 60,
    source_retrieval_budget: { ...budget.snapshot(), scope: "Operations charged to the invocation that produced this answer; coalesced or cached results may have been read by an earlier invocation." },
    ...(explicitWindow ? { publication_window: explicitWindow } : {})
  };
}
function fbiNewYorkItems(xml) {
  return (String(xml).match(/<item\b[\s\S]*?<\/item>/gi) || []).map((block) => {
    const field = (tag) => {
      const match = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, "i").exec(block);
      return match ? decodeEntities(stripCdata(match[1])) : null;
    };
    const title = field("title"), description = field("description"), pubDate = field("pubDate");
    // RSS 2.0 GUIDs are permalinks unless isPermaLink="false". Only the
    // publisher's exact field-office news URL is acceptable, not an arbitrary ID.
    const guid = /<guid\b([^>]*)>([\s\S]*?)<\/guid>/i.exec(block);
    const link = field("link") || (guid && !/isPermaLink\s*=\s*["']false["']/i.test(guid[1]) ? field("guid") : null);
    if (!title || !description || !pubUnix(pubDate) || [title, description].some((s) => /[<>]/.test(s) || s.length > 2000)) return null;
    let url;
    try { url = new URL(link); } catch { return null; }
    if (url.protocol !== "https:" || url.hostname !== "www.fbi.gov" || url.username || url.password || url.search || url.hash ||
        !/^\/contact-us\/field-offices\/newyork\/news\/[\w-]+$/.test(url.pathname)) return null;
    return { title, description, link, pubDate, published_unix: pubUnix(pubDate), source: "FBI New York", author: null, categories: [] };
  }).filter(Boolean);
}
async function headlineNewYork(budget) {
  const source = { name: "FBI New York", url: "https://www.fbi.gov/feeds/new-york-news/rss.xml", license: "Public domain (US government text)", license_url: "https://www.justice.gov/legalpolicies#copyright" };
  try {
    const result = await headlineFeedText(source.url, "xml", budget);
    const records = fbiNewYorkItems(result.text);
    if (!records.length) throw new Error("feed contains no field-office news permalinks");
    return {
      items: records.map((item) => ({ ...item, source_feed: source.url, fetched_at: result.fetched_at, license: source.license, license_url: source.license_url })),
      sources: [{ source: source.name, url: source.url, fetched_at: result.fetched_at, license: source.license, license_url: source.license_url, terms_url: source.license_url }], errors: []
    };
  } catch (error) {
    return { items: [], sources: [], errors: [{ source: source.name, url: source.url, error: String(error.message || error) }] };
  }
}
function federalReserveItems(xml) {
  return headlineFeedItems(xml, "Federal Reserve Board").filter((item) => {
    let url;
    try { url = new URL(item.link); } catch { return false; }
    return url.protocol === "https:" && url.hostname === "www.federalreserve.gov" && !url.username && !url.password && !url.search && !url.hash &&
      /^\/newsevents\/pressreleases\/(?:bcreg|monetary|enforcement|orders|other)\d{8}[a-z]\.htm$/.test(url.pathname) &&
      Number.isFinite(Date.parse(item.pubDate || "")) && !/[<>]/.test(item.title);
  });
}
async function headlineFederalReserve(budget) {
  const source = { name: "Federal Reserve Board", url: "https://www.federalreserve.gov/feeds/press_all.xml", license: "Public domain (US government Board text)", license_url: "https://www.law.cornell.edu/uscode/text/17/105", terms: "https://www.federalreserve.gov/website-linking-policies.htm" };
  try {
    const result = await headlineFeedText(source.url, "xml", budget);
    const records = federalReserveItems(result.text);
    if (!records.length) throw new Error("feed contains no dated Board press releases");
    return {
      items: records.map((item) => ({ ...item, source_feed: source.url, fetched_at: result.fetched_at, license: source.license, license_url: source.license_url })),
      sources: [{ source: source.name, url: source.url, fetched_at: result.fetched_at, license: source.license, license_url: source.license_url, terms_url: source.terms }], errors: []
    };
  } catch (error) {
    return { items: [], sources: [], errors: [{ source: source.name, url: source.url, error: String(error.message || error) }] };
  }
}
async function headlineVOA(topic, catalog, eligible, budget) {
  const source = { name: "Voice of America", license: "Public domain (original VOA text only)", license_url: "https://www.voanews.com/p/5338.html", terms: "https://www.voanews.com/p/5338.html" };
  const url = "https://www.voanews.com/api/";
  const items = [], sources = [], errors = [];
  const checked = (href, fetched_at) => ({ source: source.name, url: href, fetched_at, license: source.license, license_url: source.license_url, terms_url: source.terms });
  try {
    const feed = await headlineFeedText(url, "xml", budget);
    sources.push(checked(url, feed.fetched_at));
    const existing = sortRecent(catalog.items.filter(eligible));
    const cutoff = existing.length >= 5 ? pubUnix(existing[4].pubDate) : 0;
    const candidates = sortRecent(headlineFeedItems(feed.text, source.name)).filter((item) => {
      let link;
      try { link = new URL(item.link); } catch { return false; }
      return link.protocol === "https:" && link.hostname === "www.voanews.com" && /^\/a\/[\w-]+\/\d+\.html$/.test(link.pathname) &&
        /^webdesk@voanews\.com \([^()]+\)$/.test(item.author || "") &&
        !/\b(?:Reuters|Associated Press|Agence France|AFP|AP)\b/i.test(item.author || "") &&
        pubUnix(item.pubDate) >= cutoff && eligible(item) &&
        headlineMatches({ ...item, description: "" }, topic);
    }).slice(0, 5);
    for (const item of candidates) {
      try {
        const article = await headlineFeedText(item.link, "html", budget);
        sources.push(checked(item.link, article.fetched_at));
        const structured = [...article.text.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].flatMap((match) => {
          try { const value = JSON.parse(match[1]); return Array.isArray(value) ? value : [value]; } catch { return []; }
        });
        const record = structured.find((value) => value["@type"] === "NewsArticle" && value.url === item.link);
        const author = /^webdesk@voanews\.com \(([^()]+)\)$/.exec(item.author)[1];
        const bylines = record ? (Array.isArray(record.author) ? record.author : [record.author]) : [];
        const body = /<div\b[^>]*class=["']wsw["'][^>]*>([\s\S]*?)<\/div>/i.exec(article.text)?.[1] || "";
        // Require the publisher's express attribution to its original service.
        // Ignore photo captions outside the body: no image/caption is returned.
        if (!record || record.headline !== item.title || Date.parse(record.datePublished) !== Date.parse(item.pubDate) ||
            !bylines.some((value) => value?.name === author && /^https:\/\/www\.voanews\.com\/author\//.test(value.url || "")) ||
            !/original VOA (?:[\p{L}\s]+)article/iu.test(clean(body.replace(/<[^>]+>/g, " "))) ||
            /\b(?:Reuters|Associated Press|Agence France[ -]Presse|AFP)\b/i.test(body)) continue;
        items.push({ ...item, source_feed: url, fetched_at: feed.fetched_at, license: source.license, license_url: source.license_url,
          original_text_verified: true, verification_url: item.link, verified_at: article.fetched_at });
      } catch (error) { errors.push({ source: source.name, url: item.link, error: String(error.message || error) }); }
    }
  } catch (error) { errors.push({ source: source.name, url, error: String(error.message || error) }); }
  return { items, sources, errors };
}
async function headlineCommission(budget) {
  const source = HEADLINE_SOURCES[2];
  const url = "https://ec.europa.eu/commission/presscorner/api/rss?language=en&pagesize=100";
  try {
    const result = await headlineFeedText(url, "xml", budget);
    const metadata = { source_feed: url, fetched_at: result.fetched_at, license: source.license, license_url: source.license_url };
    return {
      items: headlineFeedItems(result.text, source.name).map((item) => ({ ...item, ...metadata })),
      sources: [{ source: source.name, url, fetched_at: result.fetched_at, license: source.license, license_url: source.license_url, terms_url: source.terms }], errors: []
    };
  } catch (error) {
    return { items: [], sources: [], errors: [{ source: source.name, url, error: String(error.message || error) }] };
  }
}
async function headlineArchive(from, catalog, eligible, budget) {
  // Per-feed edge cache coalesces these bounded reads across isolates. Always
  // apply the caller's own date/topic filter; don't cache a narrow-topic catalog.
  const items = [], sources = [], errors = [], seen = new Set(catalog.items.map((item) => item.link));
  for (const publisher of HEADLINE_SOURCES.slice(0, 2)) {
    if (!catalog.sources.some((source) => source.url === publisher.url)) continue;
    const currentDates = catalog.items.filter((item) => item.source_feed === publisher.url).map((item) => Date.parse(item.pubDate || "")).filter(Number.isFinite);
    if (currentDates.length && Math.min(...currentDates) < from.getTime()) continue;
    for (const page of [2, 3]) {
      const url = `${publisher.url}?paged=${page}`;
      try {
        const result = await headlineFeedText(url, "xml", budget);
        const records = headlineFeedItems(result.text, publisher.name);
        if (!records.length) throw new Error("feed contains no parseable titles");
        const fetched_at = result.fetched_at;
        sources.push({ source: publisher.name, url, fetched_at, license: publisher.license, license_url: publisher.license_url, terms_url: publisher.terms });
        const newRecords = records.filter((item) => !seen.has(item.link));
        for (const item of newRecords) {
          seen.add(item.link);
          items.push({ ...item, source_feed: url, fetched_at, license: publisher.license, license_url: publisher.license_url });
        }
        const dates = records.map((item) => Date.parse(item.pubDate || "")).filter(Number.isFinite);
        // Stop when the public page reaches older publications, or paging does
        // not advance. Every emitted story still passes the exact window filter.
        if (!newRecords.length || (dates.length && Math.min(...dates) < from.getTime())) break;
        if (new Set([...catalog.items, ...items].filter(eligible).map((item) => item.link)).size >= 5) break;
      } catch (error) {
        errors.push({ source: publisher.name, url, error: String(error.message || error) });
        break;
      }
    }
    if (new Set([...catalog.items, ...items].filter(eligible).map((item) => item.link)).size >= 5) break;
  }
  return { items, sources, errors };
}
async function headlineGovernment(topic, from, catalog, eligible, budget, searchTerm = topic) {
  const source = { name: "GOV.UK", license: "Open Government Licence v3.0", license_url: "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/", terms: "https://www.gov.uk/help/terms-conditions" };
  const url = new URL("https://www.gov.uk/api/search.json");
  const query = searchTerm.replace(/["“”]/g, "").trim();
  url.search = new URLSearchParams({ q: /\s/.test(query) ? `"${query}"` : query, order: "-public_timestamp", count: "10", fields: "title,link,public_timestamp,description,format" });
  url.searchParams.append("filter_content_store_document_type[]", "news_story");
  url.searchParams.append("filter_content_store_document_type[]", "press_release");
  const items = [], sources = [], errors = [];
  const checked = (href, fetched_at) => ({ source: source.name, url: href, fetched_at, license: source.license, license_url: source.license_url, terms_url: source.terms });
  try {
    const result = await headlineFeedText(url.href, "json", budget);
    const index = JSON.parse(result.text);
    if (!Array.isArray(index.results)) throw new Error("invalid government search response");
    sources.push(checked(url.href, result.fetched_at));
    let reads = 0;
    for (const record of index.results.slice(0, 10)) {
      if (reads >= 5) break;
      if (!["news_story", "press_release"].includes(record.format) || !/^\/government\/news\/[\w-]+$/.test(record.link || "")) continue;
      const preview = { title: clean(record.title || ""), description: clean(record.description || ""), source: source.name };
      // Search may return body/background matches. Headlines require a direct
      // match in the title/short description; do not substitute background news.
      if (!headlineMatches(preview, topic)) continue;
      const contentUrl = "https://www.gov.uk/api/content" + record.link;
      // Avoid spending primary-read slots on index records already represented
      // in this request. Do not use the index update time as publication time.
      if (catalog.items.some((item) => item.link === "https://www.gov.uk" + record.link)) continue;
      reads++;
      try {
        const primary = await headlineFeedText(contentUrl, "json", budget);
        const content = JSON.parse(primary.text);
        if (!["news_story", "press_release"].includes(content.document_type) || content.base_path !== record.link) throw new Error("invalid government publication metadata");
        sources.push(checked(contentUrl, primary.fetched_at));
        // Index public_timestamp is an update time, not proof of publication.
        const published = Date.parse(content.first_published_at || "");
        const item = { title: clean(content.title || ""), description: clean(content.description || "").slice(0, 300), source: source.name,
          author: null, categories: [], pubDate: content.first_published_at, published_unix: Math.floor(published / 1000),
          link: "https://www.gov.uk" + record.link, source_feed: contentUrl, fetched_at: primary.fetched_at, license: source.license, license_url: source.license_url };
        if (Number.isFinite(published) && published >= from.getTime() && eligible(item)) items.push(item);
        // Retain up to five independently verified candidates before the final
        // global chronological selection, even when other feeds already have five.
        if (items.length >= 5) break;
      } catch (error) { errors.push({ source: source.name, url: contentUrl, error: String(error.message || error) }); }
    }
  } catch (error) { errors.push({ source: source.name, url: url.href, error: String(error.message || error) }); }
  return { items, sources, errors };
}
async function headlineNASA(topic, from, eligible, budget, allowPublisherPrefix) {
  const source = HEADLINE_SOURCES[1];
  const url = new URL("https://www.nasa.gov/wp-json/wp/v2/posts");
  url.search = new URLSearchParams({ search: topic, per_page: "10", orderby: "date", order: "desc", _fields: "id,date_gmt,link,title,excerpt,type" });
  const items = [], sources = [], errors = [];
  try {
    const result = await headlineFeedText(url.href, "json", budget);
    const posts = JSON.parse(result.text);
    if (!Array.isArray(posts)) throw new Error("invalid NASA post metadata");
    sources.push({ source: source.name, url: url.href, fetched_at: result.fetched_at, license: source.license, license_url: source.license_url, terms_url: source.terms });
    for (const post of posts.slice(0, 10)) {
      const original = post.date_gmt;
      if (typeof original !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:Z)?$/.test(original)) continue;
      const published = Date.parse(original.endsWith("Z") ? original : original + "Z");
      if (!Number.isFinite(published) || published < from.getTime()) continue;
      let link;
      try { link = new URL(post.link); } catch { continue; }
      if (link.protocol !== "https:" || link.hostname !== "www.nasa.gov") continue;
      const text = (html) => clean(String(html || "").replace(/<(?:script|style)\b[^>]*>[\s\S]*?<\/(?:script|style)>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&(?:hellip|nbsp|ndash|mdash|lsquo|rsquo|ldquo|rdquo);/g, (entity) => ({ "&hellip;": "…", "&nbsp;": " ", "&ndash;": "–", "&mdash;": "—", "&lsquo;": "‘", "&rsquo;": "’", "&ldquo;": "“", "&rdquo;": "”" })[entity]));
      const item = { title: text(post.title?.rendered), description: text(post.excerpt?.rendered).slice(0, 300),
        link: link.href, pubDate: new Date(published).toISOString(), published_unix: Math.floor(published / 1000),
        source: source.name, author: null, categories: [], source_feed: url.href, fetched_at: result.fetched_at,
        license: source.license, license_url: source.license_url };
      // A search endpoint may match an incidental mention in an excerpt. For
      // added topical NASA headlines, require the title (or named publisher)
      // itself to match; do not promote background mentions into headlines.
      if (item.title && headlineMatches({ ...item, description: "" }, topic, allowPublisherPrefix) && eligible(item)) items.push(item);
    }
  } catch (error) { errors.push({ source: source.name, url: url.href, error: String(error.message || error) }); }
  return { items, sources, errors };
}
function headlineQuotePair(topic) {
  const quotes = [["\"", "\""], ["'", "'"], ["“", "”"], ["‘", "’"]];
  return quotes.find(([left, right]) => topic.length >= 2 && topic.startsWith(left) && topic.endsWith(right));
}
function headlineSubject(value) {
  let topic = String(value || "").trim();
  // Balanced outer quotation marks frame an exact subject, not literal search
  // characters. Preserve inner punctuation and unmatched quotes unchanged.
  const pair = headlineQuotePair(topic);
  if (pair) topic = topic.slice(pair[0].length, -pair[1].length).trim();
  // Remove a grammatical article only for already-supported category/entity
  // names. "The Hague", "The Who" and unknown named subjects remain intact.
  const known = /^(?:world|international|global|general|top stories|technology|tech|science|climate|environment|health|business|finance|economy|banking|central banking|politics|entertainment|education|Federal Reserve(?: Board)?|monetary policy|interest rates|FOMC|European Union|European Commission|EU)$/i;
  if (/^the\s+/i.test(topic) && known.test(topic.replace(/^the\s+/i, ""))) topic = topic.replace(/^the\s+/i, "");
  return topic || null;
}
function headlinePeriodSuffix(value) {
  const match = /\s+(?:(?:in|over|during|within|from)\s+)?(?:the\s+)?(?:last|past)\s+(?:(\d+)\s+)?(hours?|days?|weeks?)[?!.]*$/i.exec(value);
  if (!match) return null;
  const subject = value.slice(0, match.index);
  return ((subject.match(/"/g) || []).length % 2 || (subject.match(/“/g) || []).length !== (subject.match(/”/g) || []).length) ? null : match;
}
function headlineTodaySuffix(value) {
  if (/^USA Today(?:\s+in\s+UTC)?[?!.]*$/i.test(value)) return null;
  const match = /\s+(?:today|on this day)(\s+in\s+UTC)?[?!.]*$/i.exec(value);
  if (!match?.[1]) return match;
  const subject = value.slice(0, match.index);
  const unclosedQuote = (subject.match(/"/g) || []).length % 2 ||
    (subject.match(/“/g) || []).length !== (subject.match(/”/g) || []).length;
  return unclosedQuote ? null : match;
}
function headlineYesterdaySuffix(value) {
  const match = /\s+yesterday(\s+in\s+UTC)?[?!.]*$/i.exec(value);
  if (!match?.[1]) return match;
  const subject = value.slice(0, match.index);
  return (subject.match(/"/g) || []).length % 2 ||
    (subject.match(/“/g) || []).length !== (subject.match(/”/g) || []).length ? null : match;
}
function headlineRequest(raw, isQuestion) {
  let value = String(raw || "").normalize("NFC").trim();
  if (!value || TEMPLATE.test(value)) return { topic: null, days: 14, today: false };
  // An unqualified request for today's headlines means top stories since UTC
  // midnight. Match the whole wrapper so literal topics and publisher names
  // (including USA Today) continue through the normal subject parser.
  if (/^(?:(?:please\s+)?(?:(?:what are|show me|give me|list|get)\s+)?)today['’]s\s+(?:(?:top|latest|recent|current|breaking)\s+)?(?:news(?:\s+headlines?)?|headlines?|(?:news\s+)?stories)(?:\s+in\s+UTC)?[?!.]*$/i.test(value)) {
    return { topic: null, days: 14, today: true };
  }
  // A trailing yesterday requests the previous UTC calendar day, not a literal
  // topic and not a rolling 24 hours. Keep a bare named subject "Yesterday".
  const yesterday = headlineYesterdaySuffix(value);
  if (yesterday) {
    // Strip the connector only from a complete headline noun and date frame.
    const subject = value.slice(0, yesterday.index).trim()
      .replace(/(\bheadlines?)\s+from$/i, "$1");
    if (headlinePeriodSuffix(subject) || !/^USA Today[?!.]*$/i.test(subject) && /\s+(?:today|on this day)[?!.]*$/i.test(subject)) {
      return { error: "invalid_window", message: "Use one explicit or relative publication window." };
    }
    const parsed = headlineRequest(subject, isQuestion);
    if (parsed.error) return parsed;
    if (parsed.explicitWindow || parsed.today || parsed.days !== 14) return { error: "invalid_window", message: "Use one explicit or relative publication window." };
    const midnight = Date.parse(new Date().toISOString().slice(0, 10) + "T00:00:00.000Z");
    const start = new Date(midnight - 86400000).toISOString();
    return { ...parsed, today: false, explicitWindow: {
      start, end: new Date(midnight - 1).toISOString(), basis: "yesterday (UTC)",
      timezone: "UTC", date_field: "original publication, not update time",
      requested_start_inclusive: start, requested_end_exclusive: new Date(midnight).toISOString()
    } };
  }
  // Reuse the current search worker's audited UTC date parser. Do not let a
  // date suffix become a literal topic or silently discard its bounds. The
  // headline service remains a recent-news service, limited to the last 14 days.
  try {
    const explicit = absoluteWindow(value);
    if (explicit) {
      if (headlinePeriodSuffix(explicit.query) || headlineYesterdaySuffix(explicit.query)) return { error: "invalid_window", message: "Use one explicit or relative publication window." };
      const floor = Date.now() - 14 * 86400000;
      const start = explicit.window.requested_start_inclusive ? Date.parse(explicit.window.start) : floor;
      const end = Date.parse(explicit.window.end);
      if (start < floor || start > end || end < floor) return { error: "unsupported_window", message: "Explicit headline dates must be ordered and within the past 14 days." };
      const parsed = headlineRequest(explicit.query, isQuestion);
      if (parsed.error) return parsed;
      if (parsed.today && /\s+in\s+UTC[?!.]*$/i.test(explicit.query)) return { error: "invalid_window", message: "Use one explicit or relative publication window." };
      return { ...parsed, days: 14, today: false, explicitWindow: { ...explicit.window, start: new Date(start).toISOString() } };
    }
  } catch (error) {
    return { error: "invalid_window", message: String(error.message || error) };
  }
  // Date constraints also appear in canonical topic strings, without a verb.
  // Consume only trailing constraint syntax; preserve named entities such as
  // The Hague and USA Today, and never silently widen an invalid time window.
  const todayMatch = headlineTodaySuffix(value);
  const suffixToday = Boolean(todayMatch);
  const suffixPeriod = headlinePeriodSuffix(value);
  let suffixDays = suffixPeriod ? Number(suffixPeriod[1] || 1) * (/hour/i.test(suffixPeriod[2]) ? 1 / 24 : /week/i.test(suffixPeriod[2]) ? 7 : 1) : 14;
  if (suffixPeriod && (!Number.isFinite(suffixDays) || suffixDays <= 0 || suffixDays > 14)) return { error: "unsupported_window", message: "The publication window must be greater than zero and at most 14 days." };
  if (suffixToday) {
    value = value.slice(0, todayMatch.index).trim();
    if (todayMatch[1]) {
      try {
        if (headlinePeriodSuffix(value) || absoluteWindow(value)) return { error: "invalid_window", message: "Use one explicit or relative publication window." };
      } catch (error) { return { error: "invalid_window", message: String(error.message || error) }; }
    }
  }
  if (suffixPeriod) {
    value = value.slice(0, suffixPeriod.index).trim();
    try {
      if (headlinePeriodSuffix(value) || headlineTodaySuffix(value)?.[1] || absoluteWindow(value)) return { error: "invalid_window", message: "Use one explicit or relative publication window." };
    } catch (error) { return { error: "invalid_window", message: String(error.message || error) }; }
  }
  if ((suffixToday || suffixPeriod) && headlineYesterdaySuffix(value)) return { error: "invalid_window", message: "Use one explicit or relative publication window." };
  // Canonical topic strings can include a trailing request noun without a
  // leading verb ("NASA headlines"). It is framing, not part of the subject.
  // Normalize only the unambiguous headline wrapper, after time bounds have
  // been consumed; do not strip publisher names such as BBC News / USA Today.
  value = value.replace(/(?:^|\s+)(?:news\s+)?headlines?$/i, "").trim();
   value = value.replace(/^headlines?\s+(?:on|about|regarding|for|in|from)\s+/i, "").trim();
   const framing = isQuestion || /^\s*\d+\s+(?:latest|recent|current|breaking|top)\b/i.test(value) || /^\s*(?:(?:please\s+)?(?:can you\s+|could you\s+)?(?:what(?:'s| are| is)?|show(?: me)?|tell me|give(?: me)?|list|find|fetch|provide|get|latest|recent|current|breaking|top)\b)/i.test(value);
   if (!framing) return { topic: headlineSubject(value), days: suffixDays, today: suffixToday, literalTopic: Boolean(headlineQuotePair(value)) };
  const today = suffixToday || /\btoday\b/i.test(value);
  const period = /\b(?:last|past)\s+(\d+)\s+(hours?|days?|weeks?)\b/i.exec(value);
  let days = period ? Number(period[1]) * (/hour/i.test(period[2]) ? 1 / 24 : /week/i.test(period[2]) ? 7 : 1) : suffixDays;
  if (!Number.isFinite(days) || days <= 0 || days > 14) return { error: "unsupported_window", message: "The publication window must be greater than zero and at most 14 days." };
  value = value.replace(/\b(?:in|over|during|within)?\s*(?:the\s+)?(?:last|past)\s+\d+\s+(?:hours?|days?|weeks?)\b/gi, " ").replace(/\btoday\b/gi, " ").replace(/[?!.]+$/, "").trim();
   // Region/category and publisher wrappers are request syntax, not search
   // terms. Require a news noun before "in"/"from" so those words inside
   // a named subject are not silently discarded.
   const about = /\b(?:headlines?|news|stories|reports?)\s+(?:in|from)\s+(.+)$/i.exec(value) || /\b(?:about|regarding|concerning|on|for)\s+(.+)$/i.exec(value);
  let topic = about ? about[1] : value;
  const lead = /^\s*(?:(?:please|can you|could you|what are|what is|what's|show me|tell me|give me|show|give|list|find|fetch|provide|get|the|top|latest|recent|current|breaking|five|three|ten|\d+)\b[\s,]*)/i;
  if (!about) { let old; do { old = topic; topic = topic.replace(lead, ""); } while (topic !== old); }
   // A subject introduced by "about/for/on" is already separated from the
   // request. Do not delete "News" or "Stories" inside a quoted publisher or
   // title (e.g. BBC News / Toy Story); only remove framing from the other path.
   if (!about) topic = topic.replace(/\b(?:headlines?|news|stories|reports?)\b/gi, " ");
   topic = topic.replace(/\s+/g, " ").trim();
    return { topic: headlineSubject(topic), days, today, literalTopic: Boolean(headlineQuotePair(topic)) };
}
async function searchNews(query) {
  return newsFor(query, "NEWS_SEARCH", query);
}
__name(searchNews, "searchNews");
var json = /* @__PURE__ */ __name((body, status = 200, ttl = 0) => new Response(JSON.stringify(body, null, 1), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": ttl ? `public, max-age=${ttl}` : "no-store",
    "access-control-allow-origin": "*"
  }
}), "json");
var MEMO = /* @__PURE__ */ new Map();
var MEMO_TTL_MS = 1e4;
var RECENT = [];
async function memoized(key, fn) {
  const hit = MEMO.get(key);
  if (hit && Date.now() - hit.at < MEMO_TTL_MS && (!hit.body.sources_checked || hit.body.sources_checked.every((source) => Date.now() - Date.parse(source.fetched_at) < HEADLINE_CATALOG_TTL))) return hit.body;
  const body = await fn();
  if (body.retrieval_status === "unavailable") return body;
  MEMO.set(key, { at: Date.now(), body });
  return body;
}
__name(memoized, "memoized");
var worker_default = {
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const q = url.searchParams;
    if (path === "/__last") return json({ recent: RECENT.slice(-25) });
    if (path === "/health") return json({ ok: true, intents: ["NEWS_HEADLINES_GENERAL", "NEWS_SEARCH_GENERAL"] });
    RECENT.push({
      at: (/* @__PURE__ */ new Date()).toISOString(),
      method: request.method,
      url: request.url,
      ua: request.headers.get("user-agent"),
      via: request.headers.get("x-telegraph-node") || request.headers.get("x-forwarded-for")
    });
    if (RECENT.length > 50) RECENT.shift();
    if (path === "/") {
      return json({
        service: "Telegraph news miner",
        intents: {
          NEWS_HEADLINES_GENERAL: "/headlines/{topic} or /headlines?topic=",
          NEWS_SEARCH_GENERAL: "/news/{query} or /news?query="
        },
       sources: "Headlines: Global Voices (CC BY 3.0), NASA news and official blogs (factual-use permission), European Commission RSS with a bounded optional sparse-topic expansion (CC BY 4.0), NIST (non-SRD reuse permission), Electronic Frontier Foundation (CC BY 4.0) and bounded GOV.UK news search (Open Government Licence v3.0). Search also reads Wikinews under its date-dependent CC BY licence. Authors, source URLs and licences accompany results. All sources are public and keyless."
      });
    }
    if (path === "/headlines" || path.startsWith("/headlines/")) {
      let named;
      try {
        named = path.startsWith("/headlines/") ? decodeURIComponent(path.slice("/headlines/".length))
          : [q.get("topic"), q.get("category")].find(value => value?.trim());
      } catch { return json({ error: "invalid_topic_encoding" }, 400); }
      const raw = [named, q.get("question"), q.get("query"), q.get("q")].find(value => value?.trim());
       if (raw && Array.from(String(raw)).length > 120) return json({ error: "topic_too_long", message: "Topic must be at most 120 characters." }, 400);
      const isQuestion = !named || /^\s*(?:what(?:'s| are| is)?|show(?: me)?|tell me|give me|list|find|fetch|provide|please)\b/i.test(named);
      const explicitCount = headlineCount(raw);
      if (explicitCount?.count === 0) return json({ error: "invalid_headline_count", message: "Request at least one headline." }, 400);
      const limit = Math.min(MAX_RETURNED_HEADLINES, explicitCount?.count ?? MAX_RETURNED_HEADLINES);
      const parsed = headlineRequest(explicitCount?.topic ?? raw, isQuestion);
      if (parsed.error) return json({ error: parsed.error, message: parsed.message }, 400);
      const topic = parsed.topic;
      if (topic && Array.from(topic).length > 120) return json({ error: "topic_too_long", message: "Topic must be at most 120 characters." }, 400);
      if (!["GET", "HEAD"].includes(request.method)) return json({ error: "method_not_allowed" }, 405);
      try {
        const bounds = parsed.explicitWindow ? `${parsed.explicitWindow.start}:${parsed.explicitWindow.end}` : "";
        // Use the same request-day snapshot for the filter, cache key and expiry.
        const todayAt = parsed.today ? Date.now() : null;
        const utcDay = todayAt === null ? "" : new Date(todayAt).toISOString().slice(0, 10);
        const computed = await memoized(`h:${topic || "top"}:${parsed.days}:${parsed.today}:${bounds}:${utcDay}:${parsed.literalTopic ? 1 : 0}:${limit}`, () => licensedHeadlines(topic, parsed.days, parsed.today, parsed.explicitWindow, todayAt, parsed.literalTopic, limit));
        // Each caller retains its own canonical input even when the same parsed
        // topic/window uses a shared cached answer. Do not mutate the cache.
        const body = { ...computed, topic: named ? String(named).normalize("NFC").trim() : computed.topic, search_topic: topic || "top stories",
          ...(explicitCount ? { requested_count: explicitCount.count, headline_limit: limit } : {}) };
        const now = Date.now();
        const remaining = body.sources_checked.length ? Math.min(...body.sources_checked.map((source) => Math.floor((HEADLINE_CATALOG_TTL - (now - Date.parse(source.fetched_at))) / 1000))) : 0;
        const untilMidnight = utcDay ? Math.floor((Date.parse(utcDay + "T00:00:00Z") + 86400000 - now) / 1000) : 10;
        const response = json(body, body.retrieval_status === "unavailable" ? 503 : 200, body.retrieval_status === "unavailable" ? 0 : Math.max(0, Math.min(10, remaining, untilMidnight)));
        return request.method === "HEAD" ? new Response(null, response) : response;
      } catch (err) {
        return json({ intent: "NEWS_HEADLINES_GENERAL", topic: topic || "top stories", top_headline: null, headlines: [], urls: [], window: "Feed retrieval failed; no publication window asserted", headline: null, articles: [], result_count: 0, summary: "The news feeds could not be read; no headline is being asserted.", retrieval_status: "unavailable", as_of: new Date().toISOString() }, 503);
      }
    }
    if (path === "/news" || path.startsWith("/news/")) {
      const raw = path.startsWith("/news/") ? decodeURIComponent(path.slice("/news/".length)) : q.get("question") || q.get("query") || q.get("q") || q.get("search");
      const query = extractTopic(raw) || "technology";
      try {
        const body = await memoized(`s:${query.toLowerCase()}`, () => searchNews(query));
        return json(body, 200, 10);
      } catch (err) {
        return json(noResults("NEWS_SEARCH", "query", query || "technology", LICENSED_FEEDS), 200, 10);
      }
    }
    return json({ error: "not found", usage: "/headlines?category=technology or /news?q=<query>" }, 404);
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map
