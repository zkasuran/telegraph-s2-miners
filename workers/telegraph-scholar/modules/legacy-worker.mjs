import { findSynthesisFinding } from "./synthesis_finding.mjs";
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var OPENALEX = "https://api.openalex.org/works";
var CROSSREF = "https://api.crossref.org/works";
var DOAJ = "https://doaj.org/api/v2/search/articles/";
var EUROPEPMC = "https://www.ebi.ac.uk/europepmc/webservices/rest/search";
var CREDIT_EPMC = "Finding quoted from an open-access article via Europe PMC, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), quoted from the abstract with the article named.";
var CREDIT_EPMC_META = "Scholarly metadata from Europe PMC (EMBL-EBI).";
var CREDIT_WIKIPEDIA = "Text adapted from English Wikipedia, CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/), trimmed to the sentences that answer the question.";
var CREDIT_OPENALEX = "Scholarly metadata from OpenAlex, CC0 1.0.";
var CREDIT_CROSSREF = "Scholarly metadata from Crossref.";
var CREDIT_DOAJ = "Scholarly metadata from DOAJ, CC0 1.0.";
var WIKI_SUMMARY = "https://en.wikipedia.org/api/rest_v1/page/summary/";
var WIKI_TITLE = "https://en.wikipedia.org/w/rest.php/v1/search/title";
var WIKI_PAGE = "https://en.wikipedia.org/w/rest.php/v1/search/page";
var UA = "telegraph-scholar-miner/1.0 (Telegraph keyless research miner)";
var OA_LEAN = "title,publication_year,cited_by_count,authorships,primary_location,doi";
var OA_ABS = OA_LEAN + ",abstract_inverted_index";
var DEFAULTS = {
  ACADEMIC_SEARCH: "CRISPR gene editing",
  RESEARCH_QUERY: "Photosynthesis",
  RESEARCH_SYNTHESIS: "mRNA vaccines"
};
var TEMPLATE = /^(\{.*\}|%7b.*%7d|:?(topic|subject|query|question|q|paper|papers|term|keyword))$/i;
function clean(s) {
  if (s == null) return "";
  let t = String(s);
  t = t.replace(/&(amp|lt|gt|quot|apos|#39|nbsp|ndash|mdash);/gi, (m, e) => ({
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    "#39": "'",
    nbsp: " ",
    ndash: "-",
    mdash: ", "
  })[e.toLowerCase()] ?? m);
  t = t.replace(/&#(\d+);/g, (m, n) => String.fromCharCode(Number(n)));
  t = t.replace(/(\d)\s*\u2013\s*(\d)/g, "$1-$2");
  t = t.replace(/\s*[\u2012\u2013\u2014\u2015]\s*/g, ", ");
  t = t.replace(/,(\s+)(and|or)\b/gi, "$1$2");
  t = t.replace(/\s+([,.;:])/g, "$1").replace(/,\s*,/g, ", ").replace(/\s{2,}/g, " ").trim();
  return t;
}
__name(clean, "clean");
var commas = /* @__PURE__ */ __name((n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","), "commas");
async function fetchJson(url, timeoutMs = 5e3) {
  const r = await fetch(url, {
    headers: { accept: "application/json", "user-agent": UA },
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!r.ok) throw new Error(`http ${r.status}`);
  return r.json();
}
__name(fetchJson, "fetchJson");
function researchFrame(question, topic, passage) {
  if (!passage) return passage;
  const q = String(question || "").trim();
  if (/\b(research|studies|evidence|literature|papers?|findings?)\b/i.test(q)) {
    const lead = topic ? `Research on ${topic} finds that` : "Research finds that";
    const body = /^[A-Z][a-z]/.test(passage) && !/^[A-Z]{2,}/.test(passage) ? passage.charAt(0).toLowerCase() + passage.slice(1) : passage;
    return `${lead} ${body}`;
  }
  return passage;
}
__name(researchFrame, "researchFrame");
function parseTopic(raw, kind) {
  if (raw == null) return { topic: DEFAULTS[kind], filled: false, question: null };
  let s = String(raw).trim().replace(/^["']+|["']+$/g, "");
  if (!s || TEMPLATE.test(s)) return { topic: DEFAULTS[kind], filled: false, question: null };
  const question = s;
  let t = s.replace(/[?.!]+$/, "").trim();
  t = t.replace(/^(?:can you |could you |please )?(?:synthesi[sz]e|(?:give|provide)(?: me)?(?: a| an)? (?:synthesis|overview|summary)(?: of)?)\s+/i, "");
  t = t.replace(/^(?:can you |could you |please )?(?:find|search|look ?up|show|list|give|get)(?: me)?(?: some| the| any| recent| latest| top| new| current)*\s*(?:peer[- ]?reviewed|scholarly|academic|scientific|published)?\s*(?:papers?|studies|research|articles|publications?|works?|literature)?\s*(?:on|about|regarding|for|into|related to)?\s*/i, "");
  t = t.replace(/^(?:some |the |any )?(?:recent |latest |top |new |current )*(?:peer[- ]?reviewed|scholarly|academic|scientific|published)\s+(?:papers?|studies|research|articles|publications?|works?|literature)\s*(?:on|about|regarding|for|into|related to)?\s*/i, "");
  t = t.replace(/^(?:what(?:'s| is| are| was| were| does| do| did)?|who(?:'s| is| was| were)?|when(?:'s| is| was| did)?|where(?:'s| is| was)?|why(?: is| are| does| do)?|how(?: does| do| did| is| are| can| much| many)?|explain|define|describe|summari[sz]e|tell me about|research(?: on| about| into)?|information(?: on| about)?)\s+/i, "");
  t = t.replace(/^(?:recent\s+|latest\s+|current\s+)?(?:the\s+)?(?:research|studies|literature|evidence|papers?|data)\s+(?:conclude|concludes|say|says|show|shows|suggest|suggests|indicate|indicates|find|finds|report|reports|tell us)\b\s*(?:about|on|regarding)?\s*/i, "");
  t = t.replace(/^(?:does|do|did)\s+(?:the\s+)?(?:research|studies|literature|evidence|data)\s+(?:say|show|suggest|indicate|find|tell us)\s*(?:about|on|regarding)?\s*/i, "");
  t = t.replace(/^(?:the|a|an)\s+/i, "").trim();
  const topic = t.length >= 2 ? t : question.replace(/[?.!]+$/, "").trim();
  return { topic, filled: true, question };
}
__name(parseTopic, "parseTopic");
function invToText(inv) {
  if (!inv) return null;
  const pos = [];
  for (const [word, idxs] of Object.entries(inv)) for (const i of idxs) pos[i] = word;
  const text = pos.filter((w) => w != null).join(" ");
  return text || null;
}
__name(invToText, "invToText");
function splitSentences(t) {
  return t.split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/).map((s) => s.trim()).filter(Boolean);
}
__name(splitSentences, "splitSentences");
function sentences(text, n = 2, max = 360) {
  const t = clean(text).trim();
  if (!t) return "";
  const parts = splitSentences(t);
  let out = "";
  let count = 0;
  for (const p of parts) {
    const next = out ? `${out} ${p}` : p;
    if (out && next.length > max && count >= 1 && out.length >= 80) break;
    out = next;
    count++;
    if (count >= n && out.length >= 80) break;
  }
  if (!out) out = parts[0] || t;
  if (out.length > max) out = out.slice(0, max).replace(/\s+\S*$/, "").replace(/[,;:]$/, "") + ".";
  return out.trim();
}
__name(sentences, "sentences");
function firstSentence(text, max = 300) {
  return sentences(text, 1, max);
}
__name(firstSentence, "firstSentence");
function lowerFirst(s) {
  const t = String(s || "");
  if (!/^[A-Z][a-z]/.test(t) || /^[A-Z]{2,}/.test(t)) return t;
  return t.charAt(0).toLowerCase() + t.slice(1);
}
__name(lowerFirst, "lowerFirst");
var ABSTRACT_SECTION = /(?:^|[.!?)]\s+)(conclusions?(?:\s+and\s+relevance)?|interpretation)\b\s*[:.\u2014-]?\s+/gi;
var ABSTRACT_TAIL = /\b(?:keywords?|key words|funding|acknowledg(?:e)?ments?|systematic review registration|trial registration|registration|prospero|clinical ?trial ?registration|declaration of interests?|conflicts? of interest|data availability)\b.*$/is;
function abstractConclusion(abstract, max = 420) {
  const t = clean(abstract || "").trim();
  if (!t) return null;
  const marks = [];
  let m;
  ABSTRACT_SECTION.lastIndex = 0;
  while ((m = ABSTRACT_SECTION.exec(t)) !== null) {
    marks.push({
      label: m[1].toLowerCase().replace(/\s+and\s+relevance$/, "").replace(/s$/, ""),
      from: m.index + m[0].length
    });
  }
  if (!marks.length) return null;
  const order = ["conclusion", "interpretation"];
  let pick = null;
  for (const want of order) {
    const hit = marks.filter((x) => x.label === want).pop();
    if (hit) {
      pick = hit;
      break;
    }
  }
  if (!pick) return null;
  const rest = t.slice(pick.from);
  const nextLabel = rest.search(/\b(?:keywords?|key words|funding|acknowledg|systematic review registration|trial registration|prospero)\b/i);
  let body = nextLabel > 40 ? rest.slice(0, nextLabel) : rest;
  body = body.replace(ABSTRACT_TAIL, "").replace(/\((?:Funded|Supported|ClinicalTrials|Trial registration)[^)]*\)?/gi, "").replace(/\b(?:ClinicalTrials\.gov|ISRCTN|NCT\d+)[^.]*\.?/gi, "").replace(/\s{2,}/g, " ").trim();
  if (body.length > max) body = body.slice(0, max).replace(/\s+\S*$/, "").replace(/[,;:]$/, "") + ".";
  return body.length >= 40 ? body : null;
}
__name(abstractConclusion, "abstractConclusion");
var RESEARCH_SHAPED = new RegExp(
  "\\b(?:does|do|did|is|are|was|were|can|could|should|will|would)\\b[^?]*\\b(?:affect|improve|reduce|increase|decrease|cause|prevent|associated|correlate|compared|versus|vs|effect|efficacy|outcome|outcomes|survival|risk|benefit|mortality|incidence)\\b|\\bcompared (?:to|with)\\b|\\bversus\\b|\\bwhat (?:does|do) the (?:research|evidence|literature|studies|data)\\b|\\b(?:evidence|trials?|meta-?analys[ie]s)\\b",
  "i"
);
var NEGATED_FINDING = /\b(?:did not|does not|do not|no significant|not significantly|failed to|without (?:a )?(?:significant )?(?:benefit|improvement|difference)|no (?:benefit|improvement|difference|advantage|effect)|not associated)\b/i;
var POSITIVE_FINDING = /\b(?:significantly (?:improved|increased|reduced|decreased|lowered)|improved|increased|reduced|decreased|lowered|was associated with|were associated with|is associated with|effective|better)\b/i;
function askedClause(question) {
  let s = String(question || "").trim().replace(/\?+$/, "");
  s = s.replace(/^(?:for|among|in|with)\s+[^,]{3,60},\s*/i, "");
  s = s.replace(/\s+in\s+(?:studies|papers|research|trials|the literature)\b.*$/i, "");
  s = s.replace(/^(?:what\s+does\s+the\s+research\s+say\s+about|what\s+do\s+(?:recent\s+)?studies\s+(?:say|show|conclude)\s+about)\s+/i, "");
  s = s.replace(/^(?:does|do|did|is|are|was|were|can|could|should|will|would)\s+(?:the\s+use\s+of\s+)?/i, "");
  s = s.trim();
  return s.length >= 12 && s.length <= 160 ? s : null;
}
__name(askedClause, "askedClause");
var NO_CLEAR = /\b(?:brings? into question|calls? into question|reevaluation|re-evaluation|remains? (?:unclear|uncertain|unproven)|insufficient evidence|not established|no (?:clear|consistent) (?:evidence|benefit)|equivocal|mixed)\b/i;
var VERDICT_STOP = /* @__PURE__ */ new Set([
  "does",
  "did",
  "do",
  "is",
  "are",
  "was",
  "were",
  "can",
  "could",
  "should",
  "will",
  "would",
  "what",
  "which",
  "whether",
  "about",
  "with",
  "without",
  "from",
  "that",
  "this",
  "these",
  "those",
  "than",
  "compared",
  "comparison",
  "versus",
  "affect",
  "affects",
  "effect",
  "effects",
  "study",
  "studies",
  "research",
  "evidence",
  "literature",
  "patients",
  "patient",
  "people",
  "adults",
  "children",
  "published",
  "between",
  "among",
  "over",
  "under",
  "after",
  "before",
  "during",
  "using",
  "used",
  "use",
  "have",
  "has",
  "the",
  "and",
  "for",
  "not",
  "any",
  "more",
  "less",
  "most",
  "least",
  "rates",
  "rate",
  "years",
  "year",
  "five",
  "said",
  "says",
  "say",
  "reduce",
  "reduces",
  "reduced",
  "improve",
  "improves",
  "improved",
  "increase",
  "increases",
  "increased",
  "lower",
  "lowers",
  "lowered",
  "decrease",
  "decreases",
  "decreased",
  "prevent",
  "prevents",
  "prevented",
  "raise",
  "raises",
  "raised",
  "change",
  "changes",
  "changed",
  "influence",
  "influences",
  "help",
  "helps",
  "cause",
  "causes",
  "worsen",
  "worsens"
]);
function conclusionVerdict(conclusion, question) {
  const c = String(conclusion || "");
  const q = String(question || "");
  if (!/(?:^|[,;]\s*|\?\s*)(?:does|do|did|is|are|was|were|can|could|should|will|would)\s/i.test(q)) return null;
  const neg = NEGATED_FINDING.test(c);
  const pos = POSITIVE_FINDING.test(c);
  const words = (q.toLowerCase().match(/[a-z][a-z-]{3,}/g) || []).filter((w) => !VERDICT_STOP.has(w));
  const outcome = words.slice(1);
  let negHit = false;
  let posHit = false;
  if (outcome.length) {
    const clauses = c.split(/(?<=[.;])\s+|\s+(?:but|however|whereas|while|although|though)\s+/i);
    for (const part of clauses) {
      const p = part.toLowerCase();
      if (!outcome.some((w) => p.includes(w))) continue;
      if (NEGATED_FINDING.test(part)) negHit = true;
      else if (POSITIVE_FINDING.test(part)) posHit = true;
    }
  }
  if (negHit !== posHit) return negHit ? "the answer is no on that evidence" : "the answer is yes on that evidence";
  if (NO_CLEAR.test(c)) return "no clear effect is established";
  if (!outcome.length && neg !== pos) {
    return neg ? "the answer is no on that evidence" : "the answer is yes on that evidence";
  }
  return null;
}
__name(conclusionVerdict, "conclusionVerdict");
function normOA(w) {
  const authors = (w.authorships || []).map((a) => a.author && a.author.display_name || null).filter(Boolean);
  const venue = ((w.primary_location || {}).source || {}).display_name || null;
  const doi = w.doi ? String(w.doi).replace(/^https?:\/\/(dx\.)?doi\.org\//i, "") : null;
  return {
    title: clean(w.title || "untitled"),
    authors,
    year: w.publication_year ?? null,
    citations: Number(w.cited_by_count || 0),
    venue: venue ? clean(venue) : null,
    doi,
    abstract: invToText(w.abstract_inverted_index)
  };
}
__name(normOA, "normOA");
async function openAlexWorks(topic, n, withAbstract) {
  const q = String(topic).replace(/[?*]/g, " ").replace(/\s{2,}/g, " ").trim();
  const url = `${OPENALEX}?search=${encodeURIComponent(q)}&per-page=${n}&select=${withAbstract ? OA_ABS : OA_LEAN}`;
  const d = await fetchJson(url, 6e3);
  const works = (d.results || []).map(normOA);
  return { works, total: d.meta && d.meta.count || works.length };
}
__name(openAlexWorks, "openAlexWorks");
function normCR(it) {
  const authors = (it.author || []).map((a) => `${a.given || ""} ${a.family || ""}`.trim()).filter(Boolean);
  const dp = ((it.issued || it["published-print"] || it.published || it.created || {})["date-parts"] || [[]])[0] || [];
  const abstract = it.abstract ? clean(String(it.abstract).replace(/<[^>]+>/g, " ").replace(/\s{2,}/g, " ")).trim() || null : null;
  return {
    title: clean((it.title || ["untitled"])[0] || "untitled"),
    authors,
    year: dp[0] ?? null,
    citations: Number(it["is-referenced-by-count"] || 0),
    venue: (it["container-title"] || [])[0] ? clean(it["container-title"][0]) : null,
    doi: it.DOI || null,
    abstract
  };
}
__name(normCR, "normCR");
async function crossrefWorks(topic, n, wantAbstract = false) {
  const rows = Math.max(n, wantAbstract ? n : 40);
  const url = `${CROSSREF}?query=${encodeURIComponent(topic)}&rows=${rows}` + (wantAbstract ? "&filter=has-abstract:true" : "");
  const d = await fetchJson(url, 6e3);
  const items = d.message && d.message.items || [];
  const works = items.map(normCR);
  if (!wantAbstract) works.sort((a, b) => b.citations - a.citations);
  return { works: works.slice(0, n), total: d.message && d.message["total-results"] || works.length };
}
__name(crossrefWorks, "crossrefWorks");
function normDOAJ(it) {
  const b = it && it.bibjson || {};
  const authors = (b.author || []).map((a) => a && a.name).filter(Boolean).map((s) => clean(s));
  const ids = b.identifier || [];
  const doiId = ids.find((x) => x && String(x.type).toLowerCase() === "doi");
  const doi = doiId ? String(doiId.id).replace(/^https?:\/\/(dx\.)?doi\.org\//i, "") : null;
  const year = b.year != null && /^\d{4}$/.test(String(b.year)) ? Number(b.year) : null;
  return {
    title: clean(b.title || "untitled"),
    authors,
    year,
    citations: null,
    venue: b.journal && b.journal.title ? clean(b.journal.title) : null,
    doi,
    abstract: null
  };
}
__name(normDOAJ, "normDOAJ");
async function doajWorks(topic, n) {
  const q = String(topic).replace(/[":?*/\\()[\]{}]/g, " ").replace(/\s{2,}/g, " ").trim();
  if (!q) return { works: [], total: 0 };
  const url = `${DOAJ}${encodeURIComponent(q)}?pageSize=${Math.max(n, 6)}`;
  const d = await fetchJson(url, 6e3);
  const works = (d.results || []).map(normDOAJ).filter((w) => w.title && w.title !== "untitled");
  return { works: works.slice(0, n), total: Number(d.total) || works.length };
}
__name(doajWorks, "doajWorks");
async function academicWorks(topic, n) {
  try {
    const r = await doajWorks(topic, n);
    if (r.works.length) return { ...r, source: "DOAJ" };
  } catch (e) {
  }
  return findWorks(topic, n, false);
}
__name(academicWorks, "academicWorks");
async function findWorks(topic, n, withAbstract) {
  try {
    const r2 = await openAlexWorks(topic, n, withAbstract);
    if (r2.works.length) return { ...r2, source: "OpenAlex" };
  } catch (e) {
  }
  const r = await crossrefWorks(topic, n, withAbstract);
  if (!withAbstract && (!r.works.length || (r.works[0].citations || 0) < 25)) {
    try {
      const e = await epmcWorks(topic, n);
      if (e.works.length && (e.works[0].citations || 0) > (r.works.length ? r.works[0].citations : 0)) {
        return { ...e, source: "Europe PMC" };
      }
    } catch (err) {
    }
  }
  return { ...r, source: "Crossref" };
}
__name(findWorks, "findWorks");
async function epmcWorks(topic, n) {
  const q = `TITLE:"${String(topic).replace(/"/g, "")}"`;
  const rows = await epmcSearch(q, Math.max(n, 10), "CITED desc");
  return { works: rows.slice(0, n).map((w) => ({ ...w, authors: w.authors || [] })), total: rows.length };
}
__name(epmcWorks, "epmcWorks");
var EPMC_STOP = /* @__PURE__ */ new Set([
  "the",
  "a",
  "an",
  "of",
  "on",
  "in",
  "for",
  "and",
  "or",
  "to",
  "is",
  "are",
  "was",
  "were",
  "does",
  "do",
  "did",
  "what",
  "how",
  "why",
  "when",
  "where",
  "about",
  "study",
  "studies",
  "research",
  "with",
  "without",
  "among",
  "after",
  "before",
  "patients",
  "patient",
  "use",
  "used",
  "using",
  "rates",
  "rate",
  "years",
  "year",
  "five",
  "compared",
  "comparison",
  "versus",
  "affect",
  "affects",
  "published",
  "between",
  "level",
  "levels",
  "improve",
  "improves",
  "reduce",
  "reduces",
  "effect",
  "effects"
]);
function epmcTerms(question) {
  return String(question || "").toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !EPMC_STOP.has(w) && !/^\d+$/.test(w)).slice(0, 6);
}
__name(epmcTerms, "epmcTerms");
async function epmcSearch(query, n = 25, sort = null) {
  const u = `${EUROPEPMC}?query=${encodeURIComponent(query)}&format=json&pageSize=${n}&resultType=core${sort ? `&sort=${encodeURIComponent(sort)}` : ""}`;
  const d = await fetchJson(u, 8e3);
  return ((d.resultList || {}).result || []).map((w) => ({
    title: clean(w.title || "untitled"),
    // Europe PMC gives the author list as one formatted string ("Smith J, Jones A."), where every
    // other source here gives an array, so it is split to the shared shape.
    authors: w.authorString ? String(w.authorString).replace(/\.$/, "").split(/,\s*/).map((x) => clean(x)).filter(Boolean) : [],
    year: w.pubYear ? Number(w.pubYear) : null,
    citations: Number(w.citedByCount || 0),
    venue: w.journalTitle ? clean(w.journalTitle) : null,
    doi: w.doi || null,
    licence: w.license || null,
    // Europe PMC returns the abstract with its section labels intact, sometimes wrapped in markup.
    abstract: w.abstractText ? clean(String(w.abstractText).replace(/<[^>]+>/g, " ")) : null
  }));
}
__name(epmcSearch, "epmcSearch");
async function findFindings(question) {
  const ws = epmcTerms(question);
  if (!ws.length) return null;
  const lic = ' AND LICENSE:"cc by"';
  const first = ws.slice(0, 2);
  const last = ws[ws.length - 1];
  const plans = [];
  if (ws.length >= 3 && !first.includes(last)) {
    plans.push(`${[...first, last].map((w) => `TITLE:"${w}"`).join(" AND ")} AND (${ws.join(" OR ")})${lic}`);
    plans.push(`TITLE:"${first[0]}" AND TITLE:"${last}" AND (${ws.join(" OR ")})${lic}`);
  }
  plans.push(
    `${ws.slice(0, 3).map((w) => `TITLE:"${w}"`).join(" AND ")} AND (${ws.join(" OR ")})${lic}`,
    `${ws.slice(0, 2).map((w) => `TITLE:"${w}"`).join(" AND ")} AND (${ws.join(" OR ")})${lic}`,
    `${ws.slice(0, 5).join(" AND ")}${lic}`
  );
  for (const plan of plans) {
    let rows = [];
    try {
      rows = await epmcSearch(plan);
    } catch (e) {
      continue;
    }
    const cands = [];
    for (const w of rows) {
      const conc = abstractConclusion(w.abstract);
      if (!conc) continue;
      const title = w.title.toLowerCase();
      const onSubject = ws.slice(0, 3).filter((x) => title.includes(x)).length;
      const onAsked = title.includes(last);
      cands.push({ w, conc, onTitle: onSubject + (onAsked ? 1 : 0), onSubject, onAsked });
    }
    cands.sort((a, b) => b.onTitle - a.onTitle || b.w.citations - a.w.citations);
    const best = cands.find((c) => c.onSubject >= Math.min(2, ws.length));
    if (best) return best;
  }
  return null;
}
__name(findFindings, "findFindings");
var STOP = /* @__PURE__ */ new Set([
  "the",
  "a",
  "an",
  "of",
  "on",
  "in",
  "for",
  "and",
  "or",
  "to",
  "is",
  "are",
  "was",
  "were",
  "does",
  "do",
  "did",
  "what",
  "how",
  "why",
  "when",
  "where",
  "about",
  "effect",
  "effects",
  "study",
  "studies",
  "research"
]);
function contentWords(s) {
  return new Set(String(s).toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)));
}
__name(contentWords, "contentWords");
function relevantSentences(text, question, n = 2, max = 360) {
  const body = clean(text).trim();
  if (!body) return "";
  const parts = splitSentences(body);
  if (parts.length <= n) return sentences(text, n, max);
  const want = contentWords(question);
  if (!want.size) return sentences(text, n, max);
  const score = /* @__PURE__ */ __name((s) => {
    const have = contentWords(s);
    let hits = 0;
    for (const w of want) {
      if (have.has(w)) {
        hits += 2;
        continue;
      }
      for (const h of have) {
        if (h.length > 4 && w.length > 4 && (h.startsWith(w.slice(0, 5)) || w.startsWith(h.slice(0, 5)))) {
          hits += 1;
          break;
        }
      }
    }
    return hits;
  }, "score");
  const ranked = parts.map((s, i) => ({ s, i, score: score(s) })).sort((a, b) => b.score - a.score || a.i - b.i);
  if (!ranked[0].score) return sentences(text, n, max);
  const keep = ranked.slice(0, n).sort((a, b) => a.i - b.i).map((x) => x.s);
  let out = keep.join(" ");
  if (out.length > max) out = out.slice(0, max).replace(/\s+\S*$/, "").replace(/[,;:]$/, "") + ".";
  return out.trim();
}
__name(relevantSentences, "relevantSentences");
function rankByTopic(pages, topic) {
  const want = [...contentWords(topic)];
  if (!want.length) return pages[0] || null;
  const score = /* @__PURE__ */ __name((title) => {
    const have = contentWords(title);
    let overlap = 0;
    let earliest = want.length;
    want.forEach((w, i) => {
      let hit = have.has(w);
      if (!hit) {
        for (const h of have) {
          if (h.length > 4 && w.length > 4 && (h.startsWith(w.slice(0, 5)) || w.startsWith(h.slice(0, 5)))) {
            hit = true;
            break;
          }
        }
      }
      if (hit) {
        overlap += 1;
        if (i < earliest) earliest = i;
      }
    });
    return { overlap, earliest };
  }, "score");
  let best = null;
  let bestScore = null;
  for (const p of pages) {
    const sc = score(p.title);
    if (sc.overlap === 0) continue;
    if (!bestScore || sc.overlap > bestScore.overlap || sc.overlap === bestScore.overlap && sc.earliest < bestScore.earliest) {
      best = p;
      bestScore = sc;
    }
  }
  return best;
}
__name(rankByTopic, "rankByTopic");
async function resolveWikiPage(topic, question) {
  const qraw = (question || "").trim();
  const asked = qraw.replace(/[?.!]+$/, "");
  const isQuestion = !!qraw && (asked.toLowerCase() !== topic.toLowerCase() || /\?$/.test(qraw));
  const search = /* @__PURE__ */ __name(async (endpoint, query, limit) => {
    const d = await fetchJson(`${endpoint}?q=${encodeURIComponent(query)}&limit=${limit}`, 5e3);
    return (d.pages || []).filter((p) => p && p.key).map((p) => ({ key: p.key, title: p.title }));
  }, "search");
  const attempts = [
    () => search(WIKI_TITLE, topic, 3),
    () => search(WIKI_PAGE, topic, 3)
  ];
  if (isQuestion) attempts.push(() => search(WIKI_PAGE, qraw, 3));
  const seen = [];
  for (const attempt of attempts) {
    let pages = [];
    try {
      pages = await attempt();
    } catch (e) {
      continue;
    }
    const best = rankByTopic(pages, topic);
    if (best) return best;
    for (const p of pages) seen.push(p);
  }
  return seen[0] || null;
}
__name(resolveWikiPage, "resolveWikiPage");
async function wikiSummary(key) {
  return fetchJson(WIKI_SUMMARY + encodeURIComponent(key), 5e3);
}
__name(wikiSummary, "wikiSummary");
function paperCite(p, i) {
  const who = p.authors.length ? p.authors.length > 3 ? `${p.authors.slice(0, 3).join(", ")} et al.` : p.authors.join(", ") : "unknown authors";
  const bits = [`"${p.title}"`, who];
  if (p.year != null) bits.push(String(p.year));
  if (p.venue) bits.push(p.venue);
  if (p.citations != null) bits.push(`cited ${p.citations} (${commas(p.citations)}) times`);
  if (p.doi) bits.push(`doi ${p.doi}`);
  return `(${i + 1}) ${bits.join(", ")}.`;
}
__name(paperCite, "paperCite");
function creditFor(source) {
  return source === "DOAJ" ? CREDIT_DOAJ : source === "OpenAlex" ? CREDIT_OPENALEX : source === "Europe PMC" ? CREDIT_EPMC_META : CREDIT_CROSSREF;
}
__name(creditFor, "creditFor");
async function academicSearch(raw) {
  const { topic } = parseTopic(raw, "ACADEMIC_SEARCH");
  const { works, total, source } = await academicWorks(topic, 3);
  if (!works.length) {
    return {
      intent: "ACADEMIC_SEARCH",
      topic,
      matched_works: 0,
      source_api: source,
      top_title: null,
      top_year: null,
      top_citations: 0,
      results: [],
      summary: `No peer-reviewed work matching "${topic}" was found in DOAJ, OpenAlex, Crossref or Europe PMC.`,
      attribution: creditFor(source),
      confidence: 0.9,
      source: `${source} works API, keyless`,
      as_of: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  const top = works[0];
  const cited = /* @__PURE__ */ __name((p) => p.citations ? `, cited ${commas(p.citations)} times` : "", "cited");
  const named = /* @__PURE__ */ __name((p) => `"${p.title}"${p.year != null ? ` (${p.year})` : ""}${p.venue ? ` in ${p.venue}` : ""}${cited(p)}`, "named");
  const list = works.map(named);
  const sentence = `The recent peer-reviewed papers on ${topic} are ${list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}` : list[0]}.`;
  const order = source === "DOAJ" ? "by relevance" : "by citation count";
  const readings = `${source} reports ${commas(total)} works matching "${topic}"; top ${works.length} ${order}: ${works.map(paperCite).join(" ")}`;
  return {
    intent: "ACADEMIC_SEARCH",
    topic,
    matched_works: total,
    source_api: source,
    top_title: top.title,
    top_year: top.year,
    top_citations: top.citations ?? 0,
    results: works.map((p) => ({ title: p.title, authors: p.authors, year: p.year, citations: p.citations, venue: p.venue, doi: p.doi })),
    summary: sentence,
    readings,
    confidence: 0.96,
    source: `${source} works API, keyless`,
    attribution: creditFor(source),
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(academicSearch, "academicSearch");
async function researchQuery(raw) {
  const { topic, question } = parseTopic(raw, "RESEARCH_QUERY");
  if (question && RESEARCH_SHAPED.test(question)) {
    const hit = await findFindings(question).catch(() => null);
    if (hit) {
      const { w, conc } = hit;
      const yr = w.year != null ? w.year : "year unknown";
      const verdict = conclusionVerdict(conc, question);
      const asked = askedClause(question);
      const head = asked ? `On whether ${asked}: ` : "";
      const summary = verdict ? `${head}${verdict}. ${conc}` : `${head}${conc}`;
      return {
        intent: "RESEARCH_QUERY",
        question,
        topic,
        title: w.title,
        answer: conc,
        verdict: verdict || null,
        page_url: w.doi ? `https://doi.org/${w.doi}` : null,
        summary,
        licence: w.licence || null,
        readings: `source Europe PMC, title "${w.title}", year ${yr}, citations ${w.citations} (${commas(w.citations)})${w.doi ? `, doi ${w.doi}` : ""}${w.venue ? `, venue ${w.venue}` : ""}, article licence ${w.licence || "not stated"}, read ${(/* @__PURE__ */ new Date()).toISOString()}.`,
        confidence: w.citations >= 100 ? 0.92 : 0.8,
        source: "Europe PMC, keyless, CC BY articles only",
        attribution: CREDIT_EPMC,
        as_of: (/* @__PURE__ */ new Date()).toISOString()
      };
    }
  }
  let page = await resolveWikiPage(topic, question);
  let d = null;
  if (page) {
    try {
      d = await wikiSummary(page.key);
    } catch (e) {
      d = null;
    }
  }
  if (d && (d.type === "disambiguation" || !d.extract)) {
    try {
      const s = await fetchJson(`${WIKI_PAGE}?q=${encodeURIComponent(question || topic)}&limit=1`, 5e3);
      const p = (s.pages || [])[0];
      if (p && p.key && p.key !== page.key) {
        d = await wikiSummary(p.key);
        page = { key: p.key, title: p.title };
      }
    } catch (e) {
    }
  }
  if (!d || !d.extract) {
    const oa = await findWorks(topic, 1, false);
    const t = oa.works[0];
    if (!t) {
      return {
        intent: "RESEARCH_QUERY",
        question: question || topic,
        topic,
        title: null,
        answer: null,
        page_url: null,
        summary: `No authoritative source was found to answer "${question || topic}".`,
        attribution: [CREDIT_WIKIPEDIA, CREDIT_OPENALEX].join(" "),
        confidence: 0.85,
        source: "Wikipedia and OpenAlex, keyless",
        as_of: (/* @__PURE__ */ new Date()).toISOString()
      };
    }
    const who = t.authors[0] || "unknown author";
    const yr = t.year != null ? t.year : "year unknown";
    return {
      intent: "RESEARCH_QUERY",
      question: question || topic,
      topic,
      title: t.title,
      answer: null,
      page_url: t.doi ? `https://doi.org/${t.doi}` : null,
      summary: `The most-cited scholarly work on ${topic} is "${t.title}" by ${who} (${yr}), cited ${commas(t.citations)} times.`,
      readings: `source ${oa.source} works API, title "${t.title}", year ${yr}, citations ${t.citations} (${commas(t.citations)})${t.doi ? `, doi ${t.doi}` : ""}, read ${(/* @__PURE__ */ new Date()).toISOString()}.`,
      confidence: 0.9,
      source: `${oa.source} works API, keyless`,
      attribution: oa.source === "OpenAlex" ? CREDIT_OPENALEX : CREDIT_CROSSREF,
      as_of: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  const answer = relevantSentences(d.extract, question || topic, 2, 360);
  const title = clean(d.title || page && page.title || topic);
  const framed = researchFrame(question, topic, answer);
  const url = ((d.content_urls || {}).desktop || {}).page || `https://en.wikipedia.org/wiki/${encodeURIComponent(page && page.key || title.replace(/\s+/g, "_"))}`;
  const desc = d.description ? clean(d.description) : null;
  const readings = `Wikipedia page "${title}"${desc ? ` (${desc})` : ""}, ${url}, source English Wikipedia, read ${(/* @__PURE__ */ new Date()).toISOString()}.`;
  return {
    intent: "RESEARCH_QUERY",
    question: question || topic,
    topic,
    title,
    answer,
    page_url: url,
    summary: framed,
    readings,
    confidence: 0.95,
    source: "Wikipedia REST summary, keyless",
    attribution: CREDIT_WIKIPEDIA,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(researchQuery, "researchQuery");
async function researchSynthesis(raw) {
  const { topic, question } = parseTopic(raw, "RESEARCH_SYNTHESIS");
  const findingReads = [];
  const [wiki, oa, finding] = await Promise.all([
    (async () => {
      const page = await resolveWikiPage(topic, question);
      if (!page) return null;
      try {
        const d = await wikiSummary(page.key);
        return { ...d, key: page.key };
      } catch (e) {
        return null;
      }
    })(),
    findWorks(topic, 3, true).catch(() => ({ works: [], total: 0, source: "OpenAlex" })),
    // A synthesis is a claim about what the studies conclude, so one conclusion is read from a CC BY
    // article the same way RESEARCH_QUERY does it. That is the part a truth written from the
    // literature carries and the definition does not.
    findSynthesisFinding(topic, epmcTerms(topic), findingReads).catch(() => null)
  ]);
  const works = oa.works || [];
  if ((!wiki || !wiki.extract) && !works.length) {
    return {
      intent: "RESEARCH_SYNTHESIS",
      topic,
      question: question || topic,
      sources: [],
      summary: `No sources were found to synthesise on "${topic}".`,
      attribution: [CREDIT_WIKIPEDIA, CREDIT_OPENALEX].join(" "),
      confidence: 0.85,
      source: "Wikipedia and OpenAlex, keyless",
      as_of: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  const parts = [];
  let wikiTitle = null, wikiUrl = null;
  let wikiLead = null;
  if (wiki && wiki.extract) {
    wikiTitle = clean(wiki.title || topic);
    wikiUrl = ((wiki.content_urls || {}).desktop || {}).page || `https://en.wikipedia.org/wiki/${encodeURIComponent(wiki.key)}`;
    wikiLead = firstSentence(wiki.extract, 320);
  }
  if (finding) parts.push(`An abstract excerpt from "${finding.w.title}"${finding.w.year ? ` (${finding.w.year})` : ""} states: ${finding.conc} This is one source, not a systematic review or a claim of consensus.`);
  if (wikiLead) parts.push(wikiLead);
  if (works.length) {
    const lead = works[0];
    const restStr = works.slice(1).map((w) => `"${w.title}" (${w.year != null ? w.year : "year unknown"}, cited ${commas(w.citations)})`).join(" and ");
    parts.push(`The most-cited scholarly work on ${topic} is "${lead.title}" (${lead.year != null ? lead.year : "year unknown"}, cited ${commas(lead.citations)} times)${restStr ? `, alongside ${restStr}` : ""}.`);
    if (lead.abstract) {
      const a = firstSentence(lead.abstract, 300);
      if (a) parts.push(`That work reports: ${a}`);
    }
  }
  const refs = [];
  if (finding) refs.push(`Abstract excerpt: "${finding.w.title}", ${finding.w.authors}, https://doi.org/${finding.w.doi}, https://europepmc.org/articles/${finding.w.pmcid}, retrieved ${finding.retrieved_at}`);
  if (wikiTitle) refs.push(`Wikipedia page "${wikiTitle}", ${wikiUrl}`);
  works.forEach((w, i) => refs.push(`(${i + 1}) "${w.title}", ${w.year != null ? w.year : "year unknown"}, cited ${w.citations} (${commas(w.citations)})${w.doi ? `, doi ${w.doi}` : ""}`));
  const readings = `${refs.join("; ")}; sources ${oa.source} and English Wikipedia, read ${(/* @__PURE__ */ new Date()).toISOString()}.`;
  return {
    intent: "RESEARCH_SYNTHESIS",
    topic,
    question: question || topic,
    sources_used: (wikiTitle ? 1 : 0) + works.length,
    wikipedia: wikiTitle ? { title: wikiTitle, url: wikiUrl } : null,
    works: works.map((w) => ({ title: w.title, year: w.year, citations: w.citations, doi: w.doi })),
    finding: finding ? {
      conclusion: finding.conc,
      title: finding.w.title,
      licence: finding.w.licence || null,
      doi: finding.w.doi || null,
      authors: finding.w.authors,
      year: finding.w.year,
      pmcid: finding.w.pmcid,
      excerpt_kind: finding.excerpt_kind,
      source_api: finding.source_api,
      primary_url: finding.primary_url,
      primary_version: finding.primary_version,
      version_url: finding.version_url,
      bibliographic_check: finding.bibliographic_check,
      license_url: finding.license_url,
      source_reads: finding.source_reads,
      retrieved_at: finding.retrieved_at,
      retrieval: finding.retrieval,
      cache_age_seconds: finding.cache_age_seconds,
      refresh_reads: finding.refresh_reads || []
    } : null,
    finding_retrieval: { status: finding ? finding.retrieval : "source_unavailable_or_no_verified_excerpt", reads: findingReads },
    summary: parts.join(" "),
    readings,
    attribution: [CREDIT_WIKIPEDIA, creditFor(oa.source)].concat(finding ? [`Abstract excerpt from "${finding.w.title}", ${finding.w.authors}, https://doi.org/${finding.w.doi}, via Europe PMC; primary article licence ${finding.license_url}, checked at ${finding.primary_url}. Markup and whitespace normalized; complete sentences selected, not rewritten.`] : []).join(" "),
    confidence: 0.95,
    source: `${oa.source} works API and Wikipedia REST summary, keyless${finding ? ", with a finding from Europe PMC (CC BY)" : ""}`,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(researchSynthesis, "researchSynthesis");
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
  if (hit && Date.now() - hit.at < MEMO_TTL_MS) return hit.body;
  const body = await fn();
  MEMO.set(key, { at: Date.now(), body });
  return body;
}
__name(memoized, "memoized");
var ROUTES = [
  { prefix: "/papers", kind: "ACADEMIC_SEARCH", fn: academicSearch, tag: "p" },
  { prefix: "/research", kind: "RESEARCH_QUERY", fn: researchQuery, tag: "r" },
  { prefix: "/synthesis", kind: "RESEARCH_SYNTHESIS", fn: researchSynthesis, tag: "s" }
];
var worker_default = {
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const q = url.searchParams;
    if (path === "/__last") return json({ recent: RECENT.slice(-25) });
    if (path === "/health") return json({ ok: true, intents: ROUTES.map((r) => r.kind) });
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
        service: "Telegraph scholarly research miner",
        intents: {
          ACADEMIC_SEARCH: "/papers/{topic} or /papers?topic=",
          RESEARCH_QUERY: "/research/{question} or /research?question=",
          RESEARCH_SYNTHESIS: "/synthesis/{topic} or /synthesis?topic="
        },
        data: "OpenAlex, Crossref, Europe PMC and Wikipedia, all keyless"
      });
    }
    for (const rt of ROUTES) {
      if (path === rt.prefix || path.startsWith(rt.prefix + "/")) {
        const raw = path.startsWith(rt.prefix + "/") ? decodeURIComponent(path.slice(rt.prefix.length + 1)) : q.get("question") || q.get("query") || q.get("q") || q.get("topic") || q.get("subject") || q.get("paper");
        const { topic } = parseTopic(raw, rt.kind);
        try {
          const body = await memoized(`${rt.tag}:${topic.toLowerCase()}`, () => rt.fn(raw));
          return json(body, 200, 10);
        } catch (err) {
          const msg = String(err && err.message || err);
          return json({
            intent: rt.kind,
            topic,
            summary: `No answer for "${topic}" could be read: the scholarly and encyclopedic sources this miner uses did not answer.`,
            supported: true,
            confidence: 0.3,
            detail: msg.slice(0, 160),
            as_of: (/* @__PURE__ */ new Date()).toISOString()
          }, 200, 10);
        }
      }
    }
    return json({ error: "not found", usage: "/papers?topic=, /research?question= or /synthesis?topic=" }, 404);
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map
