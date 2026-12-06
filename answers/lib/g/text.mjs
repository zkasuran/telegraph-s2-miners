// Language-model intents with retrieval: chat, summarisation, extraction, text authenticity, task quality, product authenticity, shipment risk, plagiarism, image captions.
import { getJson, postJson, cached, UA } from "../util.mjs";
import { makeRoute, S, N, I, B, L, E, findUrls, findDates, today, clip } from "../engine.mjs";
import { chat, allow, llmReady } from "../llm.mjs";
import { safeFetch, sha256, wikiExtracts } from "./net.mjs";

// ---------------- helpers ----------------
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "-", mdash: "-", hellip: "..." };
export function htmlToText(html) {
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] || "";
  const body = html.replace(/<(script|style|noscript|svg|nav|footer|header|form)[\s\S]*?<\/\1>/gi, " ").replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr)>/gi, "\n").replace(/<[^>]+>/g, " ");
  const dec = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16))).replace(/&(\w+);/g, (m, k) => ENT[k] ?? m);
  return { title: dec(title).replace(/\s+/g, " ").trim(), text: dec(body).replace(/[ \t\f\v]+/g, " ").replace(/\s*\n\s*/g, "\n").replace(/\n{3,}/g, "\n\n").trim() };
}
export async function pageText(url, maxBytes = 600000) {
  const r = await safeFetch(url, { timeout: 12000, maxBytes, headers: { accept: "text/html,application/json;q=0.9,*/*;q=0.5" } });
  const ct = String(r.headers["content-type"] || "");
  const raw = r.body.toString("utf8");
  if (r.status >= 400) throw Object.assign(new Error(`http ${r.status}`), { status: r.status });
  if (/json/.test(ct)) return { title: "", text: raw.slice(0, 20000), url: r.finalUrl, type: "json" };
  if (/html/.test(ct) || /^\s*</.test(raw)) { const h = htmlToText(raw); return { ...h, url: r.finalUrl, type: "html" }; }
  return { title: "", text: raw.slice(0, 20000), url: r.finalUrl, type: ct };
}
const looksPrediction = (t) => /\bwill\b[^.?]*\?|\b(?:likely|unlikely|chance|probab|going to happen|expected to)\b/i.test(t);

// ---------------- chat ----------------
export const chatRoute = makeRoute({
  intent: "CHAT_COMPLETION",
  params: ["message"],
  persona: "a knowledgeable, direct assistant who gives complete, practical answers",
  guide: `Answer the message directly and fully with concrete, specific content (steps, examples, numbers, names). Lead with the answer itself. Use plain prose or a short numbered list inside the paragraph. If the message asks whether something will happen, start with "Likely", "Unlikely" or "Uncertain" and give the reasoning. Otherwise leave "verdict" as an empty string.`,
  words: 170,
  maxTokens: 900,
  fields: [S("reply", "the full answer to the message"), E("verdict", ["Likely", "Unlikely", "Uncertain"], "only for a will-it-happen question, otherwise empty"), S("brief", "the answer in one plain sentence of at most 80 characters")],
  skipLlm: ["reply"],
  finish(out, { input, reason }) { out.reply = reason; if (!looksPrediction(input.text)) delete out.verdict; },
});

// ---------------- summarisation ----------------
export const summarize = makeRoute({
  intent: "TEXT_SUMMARIZATION",
  params: ["text"],
  persona: "a faithful summarizer who reports only what the source says",
  guide: `Write a summary that is faithful to the source: every statement must be supported by the text in the request or by the FACTS, with its names, numbers and dates kept exact. Never add outside information, opinions or inferences. Cover the main points in order of importance in three to five sentences (fewer for a short text). Do not describe the summary itself, start with the content.`,
  words: 110,
  fields: [],
  async run(input) {
    const text = input.text.trim();
    const facts = []; const sources = [];
    const urls = findUrls(text);
    const bare = text.replace(/https?:\/\/\S+/g, "").trim();
    if (urls[0] && bare.split(/\s+/).length < 40) { try { const p = await pageText(urls[0]); facts.push(`Page text of ${p.url}${p.title ? ` (title: ${p.title})` : ""}: ${clip(p.text, 7000)}`); sources.push(p.url); } catch (e) { facts.push(`The page ${urls[0]} could not be fetched (${String(e.message).slice(0, 60)}).`); } }
    else if (bare.split(/\s+/).length < 12) {
      const ws = await wikiExtracts(bare.replace(/^(?:summari[sz]e|summary of|tell me about|what is|who is|explain)\s+/i, ""), { n: 2, chars: 2500 }).catch(() => []);
      for (const w of ws.slice(0, 1)) { facts.push(`Wikipedia "${w.title}": ${w.extract.replace(/\s+/g, " ")}`); sources.push(w.url); }
    }
    return { facts, sources };
  },
});

// ---------------- content extraction ----------------
async function fredLatest(id, n = 1) {
  const text = await cached(`fredx:${id}`, 900e3, async () => { const r = await fetch(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}&cosd=${new Date(Date.now() - 800 * 86400e3).toISOString().slice(0, 10)}`, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(`http ${r.status}`); return r.text(); });
  return text.trim().split("\n").slice(1).map((l) => l.split(",")).filter(([, v]) => v !== undefined && v.trim() !== "" && v.trim() !== ".").map(([d, v]) => ({ d, v: Number(v) })).filter((r) => isFinite(r.v)).slice(-n);
}
async function macroFacts() {
  const [un, cpi, ff, y10, gdp] = await Promise.all(["UNRATE", "CPIAUCSL", "DFF", "DGS10", "A191RL1Q225SBEA"].map((id) => fredLatest(id, id === "CPIAUCSL" ? 40 : 1).catch(() => null)));
  const f = [];
  if (gdp?.[0]) f.push(`US real GDP growth (BEA, annualised quarterly rate) was ${gdp[0].v}% for Q${Math.floor((Number(gdp[0].d.slice(5, 7)) - 1) / 3) + 1} ${gdp[0].d.slice(0, 4)} (the quarter starting ${gdp[0].d}; FRED A191RL1Q225SBEA).`);
  if (cpi?.length) {
    const last = cpi.at(-1); const target = Date.parse(last.d) - 365 * 86400e3;
    const prev = cpi.filter((x) => Math.abs(Date.parse(x.d) - target) < 50 * 86400e3).sort((a, b) => Math.abs(Date.parse(a.d) - target) - Math.abs(Date.parse(b.d) - target))[0];
    if (prev) { const months = Math.round((Date.parse(last.d) - Date.parse(prev.d)) / (30.44 * 86400e3)); f.push(`US consumer prices (CPI-U) rose ${((last.v / prev.v - 1) * 100).toFixed(1)}% over the ${months} months from ${prev.d.slice(0, 7)} to ${last.d.slice(0, 7)} (FRED CPIAUCSL).`); }
  }
  if (un?.[0]) f.push(`The US unemployment rate was ${un[0].v}% in ${un[0].d.slice(0, 7)} (FRED UNRATE).`);
  if (ff?.[0]) f.push(`The effective federal funds rate was ${ff[0].v}% on ${ff[0].d} (FRED DFF).`);
  if (y10?.[0]) f.push(`The 10-year Treasury yield was ${y10[0].v}% on ${y10[0].d} (FRED DGS10).`);
  return f;
}
export const extract = makeRoute({
  intent: "CONTENT_EXTRACTION",
  params: ["content", "fields"],
  persona: "a data-extraction specialist who pulls requested fields out of text, pages and citations",
  guide: `Do what the request asks. When the request asks for the main points of a report that is not attached, answer with the main points of the economy from the FACTS (growth, inflation, labour market, policy rate, yields) stated as figures with their dates and name the source. When it names fields (title, date, merchant, total, authors), extract exactly those from the content or the fetched page and put them in "brief" as name: value pairs separated by semicolons (at most 80 characters). When it asks a question without content, answer it directly and put the key points in "content". "title" is the title of the page or document. "entities" lists the named entities, dates and quantities found. "url" is the source URL if any. Copy values exactly as written. When you answer from FACTS, state only what the FACTS show and add no interpretation they do not support.`,
  words: 120,
  fields: [S("title"), S("content", "the extracted readable text or the answer"), S("url"), L("entities"), S("brief", "name: value pairs, at most 80 characters")],
  async run(input) {
    const urls = findUrls(input.text);
    const facts = []; const sources = [];
    if (!urls.length && /\b(?:latest|recent|current)\b[^.?]{0,40}\b(?:economic|economy|jobs|inflation|macro)[^.?]{0,20}\b(?:report|outlook|data|release)\b|\bmain points\b[^.?]{0,40}\beconomic report\b/i.test(input.text)) {
      const mf = await macroFacts().catch(() => []);
      if (mf.length) { facts.push(`No report text was attached to the request. Current US macro data from FRED, read just now, is the nearest published picture of the economy: ${mf.join(" ")}`); sources.push("https://fred.stlouisfed.org"); }
    }
    for (const u of urls.slice(0, 1)) {
      try {
        const cr = /api\.crossref\.org\/works\/([^\s'")]+)/.exec(u);
        if (cr) { const d = await getJson(`https://api.crossref.org/works/${cr[1]}`, { timeout: 9000 }); const m = d.message; facts.push(`Crossref record: title "${(m.title || [])[0]}"; container "${(m["container-title"] || [])[0] || ""}"; authors ${(m.author || []).map((a) => `${a.given || ""} ${a.family || ""}`.trim()).join("; ")}; published ${(m.issued?.["date-parts"] || [[]])[0].join("-")}; DOI ${m.DOI}; publisher ${m.publisher}.`); sources.push(u); }
        else { const p = await pageText(u); facts.push(`Page ${p.url}${p.title ? ` title "${p.title}"` : ""}: ${clip(p.text, 6000)}`); sources.push(p.url); }
      } catch (e) { facts.push(`The URL ${u} could not be fetched (${String(e.message).slice(0, 60)}); extract from the text in the request.`); }
    }
    return { facts, sources, fields: urls[0] ? { url: urls[0] } : undefined };
  },
});

// ---------------- text authenticity ----------------
async function wikiSearchPhrase(host, phrase, n = 3) {
  const u = `https://${host}/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(`"${phrase}"`)}&srlimit=${n}&format=json&origin=*`;
  const d = await cached(`ws:${host}:${phrase}`, 3600e3, () => getJson(u, { timeout: 7000, retries: 1 }));
  return (d.query?.search || []).map((x) => ({ title: x.title, snippet: String(x.snippet || "").replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ").slice(0, 300), url: `https://${host}/wiki/${encodeURIComponent(x.title.replace(/ /g, "_"))}` }));
}
export const textAuth = makeRoute({
  intent: "TEXT_AUTHENTICITY_CHECK",
  params: ["text"],
  persona: "a fact-checker and provenance analyst who judges whether a text, quotation, document or claim is authentic, misattributed or fabricated",
  guide: `Judge the text. For a quotation or attributed statement, say who actually said or wrote it (or that no reliable source exists) and cite the evidence in FACTS (Wikiquote and Wikisource searches: a quote on a person's page under "Misattributed" or "Disputed" is not authentic). For documents, citations, reviews or claims, test internal consistency, anachronisms, impossible details, stylistic tells and verifiability. Verdict meanings: Authentic (verified to the original source), Likely authentic, Likely fabricated, Fabricated (contradicted by the record), Unverifiable (no reliable way to check). reasons are the strongest points, one short string each. confidence is your stated confidence from 0 to 1.`,
  words: 140,
  fields: [E("verdict", ["Authentic", "Likely authentic", "Likely fabricated", "Fabricated", "Unverifiable"]), L("reasons", "strongest reasons for the verdict"), N("confidence", "0 to 1")],
  async run(input) {
    const text = input.text;
    const q = /["\u201c\u201d]([^"\u201c\u201d]{12,240})["\u201c\u201d]/.exec(text)?.[1] || (text.length < 260 ? text.replace(/^(?:is this|did|who said)[^:]*:\s*/i, "") : null);
    const facts = [];
    if (q) {
      const phrase = q.split(/\s+/).slice(0, 10).join(" ");
      const [wq, ws, wp] = await Promise.all([wikiSearchPhrase("en.wikiquote.org", phrase).catch(() => []), wikiSearchPhrase("en.wikisource.org", phrase, 2).catch(() => []), wikiSearchPhrase("en.wikipedia.org", phrase, 2).catch(() => [])]);
      if (wq.length) facts.push(`Wikiquote pages containing the phrase: ${wq.map((x) => `"${x.title}" (${x.snippet})`).join(" | ")}.`); else facts.push("Wikiquote has no page containing the exact opening phrase.");
      if (ws.length) facts.push(`Wikisource texts containing the phrase: ${ws.map((x) => `"${x.title}" (${x.snippet})`).join(" | ")}.`);
      if (wp.length) facts.push(`Wikipedia articles containing the phrase: ${wp.map((x) => `"${x.title}" (${x.snippet})`).join(" | ")}.`);
    }
    const doi = /\b10\.\d{4,9}\/[^\s"'<>]+/.exec(text)?.[0]?.replace(/[.,;)]+$/, "");
    if (doi) { const m = await getJson(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, { timeout: 8000, retries: 0 }).then((d) => d.message).catch(() => null); facts.push(m ? `Crossref has DOI ${doi}: "${(m.title || [])[0]}" by ${(m.author || []).slice(0, 3).map((a) => a.family).join(", ")} (${(m.issued?.["date-parts"] || [[]])[0][0]}).` : `Crossref has no record for DOI ${doi}.`); }
    return { facts };
  },
});

// ---------------- task execution quality ----------------
export const taskQuality = makeRoute({
  intent: "TASK_EXECUTION_QUALITY",
  params: ["task", "result"],
  persona: "a strict evaluator who checks whether a result actually satisfies the task it was given",
  guide: `Check the result against the task item by item: verify each fact, figure, name and constraint in the result against the text given in the task and against reliable knowledge (and FACTS). verdict is "satisfies" only when every requested element is present and correct, "partially_satisfies" when some are correct and others missing or wrong, "fails" when the core answer is wrong or missing. Name the specific error or confirm the specific correct values in the reason. score is 0 to 10 and must agree with the verdict (satisfies 8 to 10, partially_satisfies 4 to 7, fails 0 to 3).`,
  words: 100,
  fields: [E("verdict", ["satisfies", "partially_satisfies", "fails"]), S("reason", "why the result was judged so"), N("score", "0 to 10")],
  skipLlm: ["reason"],
  async run(input) {
    // The request is either "Task: ... Result: ..." text or a JSON object with "task" and "result".
    let js = null;
    if (/^\s*\{[\s\S]*\}\s*$/.test(input.text)) { try { js = JSON.parse(input.text); } catch { js = null; } }
    const t = (js && js.task) || /Task:\s*([\s\S]*?)(?:\s*Result:)/i.exec(input.text)?.[1] || input.params.task || input.text.slice(0, 200);
    const q = String(t).replace(/^(?:look up|find|report|tell me|what is|who wrote)\s+(?:the\s+)?(?:novel|book|film|movie|play|song|album|city|country)?\s*/i, "").replace(/\b(?:and report|and tell|and give|answer:).*$/i, "").replace(/[.?]+$/, "").slice(0, 100);
    if (!q || /Text:/.test(t)) return { facts: [], brief: true, words: 60 };
    const ws = await wikiExtracts(q, { n: 2, chars: 700 }).catch(() => []);
    // A page counts only when it shares at least two content words with the task: a loose search hit would put unrelated claims into the verdict.
    const words = new Set(String(t).toLowerCase().match(/[a-z]{5,}/g) || []);
    const near = ws.filter((w) => { const hay = `${w.title} ${w.extract.slice(0, 400)}`.toLowerCase(); let n = 0; for (const x of words) if (hay.includes(x)) n++; return n >= 2; });
    return { facts: near.map((w) => `Wikipedia "${w.title}": ${w.extract.replace(/\s+/g, " ")}`), brief: true, words: 60 };
  },
  finish(out, { reason }) {
    out.reason = reason;
    if (out.score !== undefined) { const v = out.verdict; const s = Math.max(0, Math.min(10, out.score)); out.score = v === "satisfies" ? Math.max(8, s) : v === "fails" ? Math.min(3, s) : v === "partially_satisfies" ? Math.min(7, Math.max(4, s)) : s; }
  },
});

// ---------------- product authenticity ----------------
function gtinCheck(code) {
  const d = code.replace(/\D/g, "");
  if (![8, 12, 13, 14].includes(d.length)) return null;
  const body = d.slice(0, -1); let sum = 0;
  [...body].reverse().forEach((c, i) => { sum += Number(c) * (i % 2 === 0 ? 3 : 1); });
  const check = (10 - (sum % 10)) % 10;
  const p3 = Number(d.padStart(13, "0").slice(0, 3));
  const note = (p3 >= 20 && p3 <= 29) || (p3 >= 200 && p3 <= 299) ? "its prefix is in the GS1 restricted-circulation range (in-store codes), which is never assigned to a brand owner" : p3 >= 978 && p3 <= 979 ? "its prefix is the ISBN range" : "its prefix is a normal GS1 company-prefix range";
  return `Barcode ${d}: ${d.length}-digit GTIN, check digit ${d.at(-1)} is ${Number(d.at(-1)) === check ? "valid" : `INVALID (it should be ${check})`}; ${note}.`;
}
async function nafdac(text) {
  if (!/nafdac/i.test(text)) return [];
  const notice = /\b(\d{3,4}\/20\d{2})\b/.exec(text)?.[1];
  const prod = /(?:Verify|Check|Confirm)\s+(?:the\s+)?(.+?)\s+presentation/i.exec(text)?.[1]?.replace(/\s+\d+\s*(?:mg|g|ml)\b.*$/i, "").trim();
  const batch = /\bbatch\s+([A-Z0-9-]{4,})/i.exec(text)?.[1];
  const search = async (q, timeout) => { try { return { ok: true, posts: await cached(`nafdac:${q}`, 6 * 3600e3, () => getJson(`https://nafdac.gov.ng/wp-json/wp/v2/posts?search=${encodeURIComponent(q)}&per_page=4&_fields=link,title,date,modified,content`, { timeout, retries: 0 })) }; } catch (e) { return { ok: false, err: String(e.message || e).slice(0, 40) }; } };
  const wantId = notice ? notice.replace("/", "-") : null;
  const choose = (posts) => posts.find((p) => wantId && (p.link.includes(wantId) || p.link.includes(wantId.replace(/^0+/, "")) || p.title.rendered.includes(notice))) || (prod && posts.find((p) => p.title.rendered.toLowerCase().includes(prod.split(" ")[0].toLowerCase()))) || null;
  let pick = null; const errs = [];
  for (const [q, t] of [[notice && `Public Alert No. ${notice}`, 12000], [prod, 8000]]) {
    if (!q || pick) continue;
    const r = await search(q, t);
    if (!r.ok) { errs.push(r.err); continue; }
    pick = choose(r.posts || []);
  }
  const out = [];
  if (pick) {
    const txt = htmlToText(pick.content.rendered).text;
    const bn = batch ? batch.toUpperCase() : null;
    const inAlert = bn ? txt.toUpperCase().replace(/[\s-]/g, "").includes(bn.replace(/[\s-]/g, "")) : null;
    out.push(`NAFDAC notice found: "${htmlToText(pick.title.rendered).text}" (${pick.link}, published ${pick.date.slice(0, 10)}, last modified ${pick.modified.slice(0, 10)}). Notice text: ${clip(txt, 2600)}`);
    if (bn) out.push(`Batch check: the batch "${bn}" ${inAlert ? "APPEARS" : "does NOT appear"} in the text of that notice.`);
  } else if (errs.length) out.push(`The NAFDAC website did not answer in time (${errs[0]}), so the notice text could not be read. Do not conclude that the notice does not exist.`);
  else out.push(`NAFDAC site search for ${[notice, prod].filter(Boolean).join(" / ")} returned no matching public alert.`);
  return out;
}
export const product = makeRoute({
  intent: "PRODUCT_AUTHENTICITY",
  params: ["product"],
  persona: "a brand-protection investigator and pharmaceutical regulatory analyst who judges product authenticity from identifiers, regulator notices and listing evidence",
  guide: `Judge authenticity from the evidence. For a regulator notice, say exactly what the notice states (product, batch, expiry, manufacturer, the finding) and whether the batch in the request matches it. Keep the conclusion to that batch or presentation: do not extrapolate to other lots. For consumer goods weigh price against retail, seller and shipping origin, packaging and print quality, model and serial formats, hardware details, barcode and QR evidence (FACTS has the barcode arithmetic) and the sales channel. Verdict meanings: Authentic, Likely authentic, Likely counterfeit, Counterfeit, Inconclusive. authentic is true only for Authentic or Likely authentic. evidence lists the decisive observations, one short string each.`,
  words: 150,
  fields: [S("product"), E("verdict", ["Authentic", "Likely authentic", "Likely counterfeit", "Counterfeit", "Inconclusive"]), B("authentic"), L("evidence", "decisive observations")],
  defaults: { product: (i) => i.text.slice(0, 160) },
  deadline: 26000,
  async run(input) {
    const facts = [];
    for (const m of input.text.matchAll(/\b\d{8,14}\b/g)) { const g = gtinCheck(m[0]); if (g) facts.push(g); }
    facts.push(...(await nafdac(input.text).catch(() => [])));
    return { facts };
  },
  finish(out) { if (out.verdict) out.authentic = /^(Authentic|Likely authentic)$/.test(out.verdict); },
});

// ---------------- shipment delay risk ----------------
export const shipment = makeRoute({
  intent: "SHIPMENT_DELAY_RISK",
  params: ["shipment"],
  persona: "a logistics risk analyst covering ocean, air, rail, road and parcel shipments",
  guide: `Assess delay risk for the route, mode and date in the request using current conditions: chokepoints and diversions (Red Sea and Suez versus Cape of Good Hope routing adds roughly 10 to 14 days Asia to North Europe, Panama Canal drought limits, Black Sea and Strait of Hormuz), seasonal peaks (pre-Lunar New Year, Golden Week, Q4 peak season, Black Friday and holiday parcel peaks), weather seasons (typhoons and monsoon in Asia, Atlantic hurricanes June to November, North European winter storms), port congestion, labour action, customs inspections and carrier reliability. For a tracking problem with no route, explain what a stalled scan usually means and the typical resolution window. risk_level is low, moderate, high or severe. delay_probability is a number from 0 to 1 that agrees with the level (low under 0.25, moderate 0.25 to 0.5, high 0.5 to 0.75, severe above 0.75). factors are short strings. summary is one or two sentences.`,
  words: 130,
  fields: [E("risk_level", ["low", "moderate", "high", "severe"]), N("delay_probability", "0 to 1"), L("factors"), S("summary", "one or two sentences")],
  finish(out) {
    if (out.delay_probability !== undefined) { out.delay_probability = Math.max(0, Math.min(1, out.delay_probability)); const p = out.delay_probability; const lvl = p < 0.25 ? "low" : p < 0.5 ? "moderate" : p < 0.75 ? "high" : "severe"; if (!out.risk_level) out.risk_level = lvl; }
  },
});

// ---------------- plagiarism ----------------
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim();
function shingleCoverage(passage, source, k = 4) {
  const a = norm(passage).split(" "), b = norm(source).split(" ");
  if (a.length < k) return a.every((w) => b.includes(w)) ? 1 : 0;
  const set = new Set(); for (let i = 0; i + k <= b.length; i++) set.add(b.slice(i, i + k).join(" "));
  let hit = 0, tot = 0; for (let i = 0; i + k <= a.length; i++) { tot++; if (set.has(a.slice(i, i + k).join(" "))) hit++; }
  return tot ? hit / tot : 0;
}
function cleanWiki(raw) { return String(raw).replace(/\{\{[^{}]*\}\}/g, "").replace(/\{\{[^{}]*\}\}/g, "").replace(/<\/?(?:poem|section|noinclude|includeonly|ref)[^>]*>/gi, "").replace(/<[^>]+>/g, "").replace(/^==.*==$/gm, "").replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/'''?/g, "").replace(/^:+/gm, "").replace(/\n{2,}/g, "\n").trim(); }
export const plagiarism = makeRoute({
  intent: "PLAGIARISM_DETECTION",
  params: ["text"],
  persona: "a plagiarism analyst who traces passages to their original source",
  guide: `Open with the verdict: whether the passage matches a published source verbatim or closely, the author, the work and the numbered location (act, scene, chapter, section, sonnet or line numbers) of the match. Quote the matching passage from the retrieved source text in FACTS and give the source link. State the match percentage from FACTS. If FACTS holds no retrieved source, identify the work from your own knowledge only when you are sure of it. Say that no retrieved source confirms the wording.`,
  brief: true,
  words: 110,
  fields: [],
  async run(input) {
    const text = input.text;
    const passage = /Passage:\s*([\s\S]+)$/i.exec(text)?.[1]?.trim() || /["\u201c]([^"\u201d]{40,})["\u201d]/.exec(text)?.[1] || text;
    const words = passage.split(/\s+/);
    const facts = []; const sources = [];
    for (const n of [9, 6]) {
      const phrase = words.slice(0, n).join(" ");
      const hits = await wikiSearchPhrase("en.wikisource.org", phrase.replace(/[",]/g, "")).catch(() => []);
      const best = hits[0];
      if (best) {
        const html = await getJson(`https://en.wikisource.org/w/api.php?action=parse&page=${encodeURIComponent(best.title)}&prop=text&format=json&disablelimitreport=1&redirects=1&origin=*`, { timeout: 9000, retries: 1 }).then((d) => d.parse?.text?.["*"] || "").catch(() => "");
        const src = html ? htmlToText(html.replace(/<sup[\s\S]*?<\/sup>/gi, "")).text : "";
        if (src) {
          const cov = shingleCoverage(passage, src);
          const lines = src.split("\n").filter((l) => l.trim());
          const find = (frag) => lines.findIndex((l) => norm(l).includes(norm(frag).split(" ").slice(0, 3).join(" ")));
          const s = find(words.slice(0, 4).join(" ")), e = find(words.slice(-5).join(" "));
          let b0 = s; while (b0 > 0 && /[,;:.!?'"\u2019]$/.test(lines[b0 - 1].trim()) && lines[b0 - 1].trim().length >= 14 && lines[b0 - 1].length < 100 && !/^[IVXLCDM]+\.?$/.test(lines[b0 - 1].trim())) b0--;
          facts.push(`Wikisource page "${best.title}" (${best.url}) contains the opening words of the passage. 4-word-sequence overlap between the passage and the page text: ${(cov * 100).toFixed(0)}%. ${s >= 0 ? `Counting verse or text lines from the start of the work's own text on that page, the passage starts at line ${s - b0 + 1}${e >= s ? ` and ends at line ${e - b0 + 1}` : ""}.` : ""} Page text: ${clip(lines.slice(0, 40).join(" / "), 1800)}`);
          sources.push(best.url);
          break;
        }
      }
    }
    if (!facts.length) facts.push(`No Wikisource page contains the opening words of the passage (${words.length} words).`);
    return { facts, sources };
  },
});

// ---------------- image captions ----------------
const VLM = process.env.VLM_MODEL || "google/gemini-3.5-flash-lite";
async function vision(prompt, mime, b64) {
  const body = { model: VLM, max_tokens: 300, temperature: 0.2, messages: [{ role: "user", content: [{ type: "text", text: prompt }, { type: "image_url", image_url: { url: `data:${mime};base64,${b64}` } }] }] };
  const d = await postJson("https://api.gmi-serving.com/v1/chat/completions", body, { timeout: 25000, headers: { authorization: `Bearer ${process.env.GMI_API_KEY}` } });
  return String(d?.choices?.[0]?.message?.content || "").trim();
}
export const caption = makeRoute({
  intent: "IMAGE_CAPTIONING",
  params: ["image_url", "url"],
  persona: "an accessibility specialist who writes factual image captions and alt text",
  fields: [],
  async run(input, ctx) {
    const urls = findUrls(input.text).concat([input.params.image_url, input.params.url].filter(Boolean));
    const url = urls.find((u) => /\.(jpe?g|png|gif|webp|bmp)(\?|$)/i.test(u)) || urls[0];
    if (!url) return { facts: ["The request holds no image URL."], found: false };
    if (!llmReady() || !allow(ctx.ip || "x")) return { facts: [], found: false };
    const expected = /\b([0-9a-f]{64})\b/i.exec(input.text)?.[1]?.toLowerCase();
    let r;
    try { r = await safeFetch(url, { timeout: 12000, maxBytes: 7_000_000, headers: { accept: "image/*,*/*;q=0.5" } }); } catch (e) { return { direct: true, found: false, reason: `The image at ${url} could not be fetched (${e.code || e.message}), so no caption can be written from its pixels.`, fields: {}, confidence: 0.6 }; }
    const buf = r.body; const ct = String(r.headers["content-type"] || "");
    const magic = buf[0] === 0xff && buf[1] === 0xd8 ? "image/jpeg" : buf.subarray(1, 4).toString() === "PNG" ? "image/png" : buf.subarray(0, 3).toString() === "GIF" ? "image/gif" : buf.subarray(8, 12).toString() === "WEBP" ? "image/webp" : null;
    if (r.status >= 400 || !(magic || /^image\//.test(ct))) return { direct: true, found: false, reason: `The URL ${url} did not return an image (HTTP ${r.status}, content type ${ct || "unknown"}), so no caption can be written.`, fields: {}, confidence: 0.6 };
    const digest = sha256(buf);
    const ask = input.text.replace(/https?:\/\/\S+/g, "").replace(/\b[0-9a-f]{64}\b/gi, "").replace(/\b(?:expected\s+)?image sha-?256:?/gi, "").trim().slice(0, 300);
    let cap;
    try { cap = await vision(`Look at this image and answer the request. Describe only what is clearly visible: the main subjects and their setting, and any legible text (quote it). Name no person or place unless it is written in the image. Do not guess details you cannot see. Reply with exactly one plain sentence of at most 28 words, no preamble.\nRequest: ${ask || "Write a caption."}`, magic || ct.split(";")[0], buf.toString("base64")); } catch (e) { return { direct: true, found: false, reason: `The image was fetched (${buf.length} bytes, SHA-256 ${digest}) but the vision model did not answer.`, fields: {}, confidence: 0.6 }; }
    const hashLine = expected && digest !== expected ? ` The file at the URL has SHA-256 ${digest.slice(0, 16)}..., which does not match the expected ${expected.slice(0, 12)}..., so it is not the image the request describes.` : "";
    return { direct: true, reason: `${cap}${hashLine}`, fields: {}, sources: [r.finalUrl], confidence: 0.9, extra: { caption: cap, image_sha256: digest, sha256_matches_expected: expected ? digest === expected : undefined, model: VLM } };
  },
});
