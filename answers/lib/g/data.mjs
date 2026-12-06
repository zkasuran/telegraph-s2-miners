// DATACENTER_TELEMETRY_VERIFY (Zenodo workbook), VESSEL_TELEMETRY_VERIFY (Wikidata and Digitraffic AIS), ACADEMIC_SEARCH, RESEARCH_QUERY and RESEARCH_SYNTHESIS (OpenAlex, OpenCitations, Crossref, World Bank).
import { getJson, cached, UA } from "../util.mjs";
import { makeRoute, S, N, I, L, findDates, today, clip } from "../engine.mjs";
import { cachedBuf, zipEntries, zipRead } from "./net.mjs";
import * as research from "../research.mjs";

// ---------------- datacenter workbook ----------------
const ZENODO = "https://zenodo.org/api/records/14163174/files";
const FILES = ["ServerData_v2.xlsx", "DhSubstation_v2.xlsx", "FCData_v2.xlsx", "WeatherData_v2.xlsx", "MeterData_v2.xlsx", "ThermalData_v2.xlsx"];
const unesc = (s) => String(s).replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'");
async function workbook(file) {
  return cached(`xlsx:${file}`, 3600e3, async () => {
    const buf = await cachedBuf(`${ZENODO}/${file}/content`, 3600e3, { timeout: 30000 });
    const ents = zipEntries(buf);
    const rd = (n) => zipRead(buf, ents.get(n)).toString("utf8");
    const wb = rd("xl/workbook.xml"), rels = rd("xl/_rels/workbook.xml.rels");
    const relMap = Object.fromEntries([...rels.matchAll(/<Relationship [^>]*?Id="([^"]+)"[^>]*?Target="([^"]+)"/g)].map((m) => [m[1], m[2]]).concat([...rels.matchAll(/<Relationship [^>]*?Target="([^"]+)"[^>]*?Id="([^"]+)"/g)].map((m) => [m[2], m[1]])));
    const sheets = [...wb.matchAll(/<sheet [^>]*?name="([^"]+)"[^>]*?r:id="([^"]+)"/g)].map((m) => ({ name: unesc(m[1]), path: "xl/" + relMap[m[2]].replace(/^\//, "").replace(/^xl\//, "") }));
    const sst = ents.has("xl/sharedStrings.xml") ? [...rd("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => unesc([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((x) => x[1]).join(""))) : [];
    return { buf, ents, sheets, sst, file };
  });
}
function sheetRows(wbk, sheet) {
  const xml = zipRead(wbk.buf, wbk.ents.get(sheet.path)).toString("utf8");
  const rows = [];
  for (const rm of xml.matchAll(/<row r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells = {};
    for (const cm of rm[2].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const v = /<v>([^<]*)<\/v>/.exec(cm[3] || "")?.[1];
      if (v === undefined) continue;
      cells[cm[1]] = /t="s"/.test(cm[2]) ? wbk.sst[Number(v)] : Number.isFinite(Number(v)) ? Number(v) : v;
    }
    rows.push({ n: Number(rm[1]), cells });
  }
  return rows;
}
const serialToLocal = (s) => new Date(Date.UTC(1899, 11, 30) + Math.round(s * 86400e3)).toISOString().slice(0, 16).replace("T", " ");
const num = (x, d = 2) => (typeof x === "number" ? Number(x.toFixed(d)) : x);

export const datacenter = makeRoute({
  intent: "DATACENTER_TELEMETRY_VERIFY",
  params: ["facility"],
  persona: "a data-centre operations analyst who validates telemetry readings against published benchmarks and datasets",
  guide: `When the request supplies readings, grade them against published benchmarks: PUE against the Uptime Institute industry average of about 1.56 (best practice below 1.3, hyperscale 1.1 to 1.2), inlet temperature against the ASHRAE recommended envelope of 18 to 27 degrees C (allowable class A1 15 to 32 degrees C) and humidity against ASHRAE's recommended 40 to 60 percent RH at the high end of its envelope. State the figure, the benchmark and the verdict. FACTS hold dataset readings when a dataset was named.`,
  words: 120,
  noLlmFields: true,
  fields: [S("facility"), N("power_kw"), N("temperature_c"), N("pue"), S("observed_at")],
  async run(input) {
    const text = input.text;
    const file = FILES.find((f) => text.includes(f)) || FILES.find((f) => f.replace("_v2.xlsx", "").toLowerCase() && text.toLowerCase().includes(f.slice(0, -8).toLowerCase())) || (/zenodo\W{0,10}14163174|wedistrict|lule/i.test(text) ? "ServerData_v2.xlsx" : null);
    if (!file) return { facts: [] };
    const date = findDates(text)[0];
    const tm = /\b(\d{1,2}):(\d{2})\b/.exec(text);
    if (!date) return { facts: [`The dataset ${file} is named but the request gives no date and hour.`] };
    const hh = tm ? Number(tm[1]) : 0, mm = tm ? Number(tm[2]) : 0;
    const wbk = await workbook(file);
    const want = (text.match(/\bc\d{2}s[rv][rv]\d{2}\b/gi) || [])[0]?.toLowerCase();
    let sheet = wbk.sheets.find((s) => want && s.name.toLowerCase() === want);
    if (!sheet && want) sheet = wbk.sheets.find((s) => s.name.toLowerCase().replace(/[rv]/g, "") === want.replace(/[rv]/g, ""));
    sheet = sheet || wbk.sheets.find((s) => text.toLowerCase().includes(s.name.toLowerCase())) || wbk.sheets[0];
    const rows = sheetRows(wbk, sheet);
    const head = rows[0]?.cells || {};
    const [y, mo, d] = date.split("-").map(Number);
    const target = (Date.UTC(y, mo - 1, d, hh, mm) - Date.UTC(1899, 11, 30)) / 86400e3;
    let best = null;
    for (const r of rows.slice(1)) { const a = r.cells.A; if (typeof a !== "number") continue; const diff = Math.abs(a - target); if (!best || diff < best.diff) best = { r, diff }; }
    if (!best || best.diff > 1 / 24) return { facts: [`Sheet ${sheet.name} of ${file} has no row within one hour of ${date} ${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}.`], found: false };
    const c = best.r.cells;
    const cols = Object.entries(head).filter(([k]) => k !== "A").map(([k, h]) => ({ k, h: String(h), v: c[k] })).filter((x) => typeof x.v === "number");
    const pick = (re) => cols.find((x) => re.test(x.h));
    const pw = pick(/^power \(w\)$/i) || pick(/power/i);
    const t1 = pick(/cpu 1 temp/i), t2 = pick(/cpu 2 temp/i);
    const when = serialToLocal(c.A);
    const parts = cols.map((x) => `${x.h} ${num(x.v)}`);
    const reason = `In ${file} (Zenodo record 14163174, Operational data from the Luleå demosite in WEDISTRICT), sheet ${sheet.name} at local time ${when} reads: ${pw ? `server power ${num(pw.v / (/\(w\)/i.test(pw.h) ? 1000 : 1), 4)} kW (${num(pw.v)} ${/\(w\)/i.test(pw.h) ? "W" : ""})` : "no power column"}${t1 ? `, CPU 1 temperature ${num(t1.v, 1)} °C` : ""}${t2 ? `, CPU 2 temperature ${num(t2.v, 1)} °C` : ""}. All columns in that row: ${parts.join("; ")}. The row is the hourly average stored in the sheet (row ${best.r.n}).`;
    return { direct: true, reason, fields: { facility: `${sheet.name} (${file})`, power_kw: pw ? num(pw.v / (/\(w\)/i.test(pw.h) ? 1000 : 1), 4) : undefined, temperature_c: t1 ? num(t1.v, 1) : undefined, observed_at: when.replace(" ", "T") }, sources: [`https://zenodo.org/records/14163174`], confidence: 0.96, extra: { cpu1_temp_c: t1 ? num(t1.v, 1) : undefined, cpu2_temp_c: t2 ? num(t2.v, 1) : undefined } };
  },
});

// ---------------- vessels ----------------
async function wikidataShip(imo) {
  const s = await cached(`wd:${imo}`, 24 * 3600e3, () => getJson(`https://www.wikidata.org/w/api.php?action=query&list=search&srsearch=haswbstatement:P458=${imo}&format=json&origin=*`, { timeout: 8000, retries: 1 }));
  const q = s.query?.search?.[0]?.title;
  if (!q) return null;
  const e = await getJson(`https://www.wikidata.org/wiki/Special:EntityData/${q}.json`, { timeout: 9000, retries: 1 });
  const ent = e.entities?.[q];
  const claim = (p) => ent?.claims?.[p]?.[0]?.mainsnak?.datavalue?.value;
  return { qid: q, name: ent?.labels?.en?.value, desc: ent?.descriptions?.en?.value, mmsi: claim("P587"), callsign: claim("P2317"), built: claim("P571")?.time?.slice(1, 5) };
}
async function digitraffic(mmsi) {
  const [loc, ves] = await Promise.all([getJson(`https://meri.digitraffic.fi/api/ais/v1/locations?mmsi=${mmsi}`, { timeout: 8000, retries: 1 }).catch(() => null), getJson(`https://meri.digitraffic.fi/api/ais/v1/vessels/${mmsi}`, { timeout: 8000, retries: 0 }).catch(() => null)]);
  const f = loc?.features?.[0];
  return { loc: f ? { lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], sog: f.properties.sog, cog: f.properties.cog, heading: f.properties.heading, ts: f.properties.timestampExternal ? new Date(f.properties.timestampExternal).toISOString() : null, nav: f.properties.navStat } : null, ves };
}
export const vessel = makeRoute({
  intent: "VESSEL_TELEMETRY_VERIFY",
  params: ["vessel"],
  persona: "a maritime analyst who verifies vessel identity and AIS telemetry",
  guide: `State plainly what was verified. Give the vessel identity from the registry facts. Give a position, speed and course only when FACTS contain an AIS report, with its timestamp. Otherwise say that the open AIS feed has no report for this vessel in its coverage and that an AIS position for the stated place and date cannot be confirmed from open data. Name what would confirm it (a global AIS archive from a commercial provider). Never invent coordinates, speeds or times. Explain AIS conventions only when they answer the question (for example the voyage destination string in a Type 5 message is typed manually by the crew and may be stale).`,
  words: 130,
  noLlmFields: true,
  fields: [S("vessel"), N("speed_knots"), N("latitude"), N("longitude"), N("course_deg"), S("observed_at")],
  async run(input) {
    const text = input.text;
    const imo = /\bIMO\s*:?\s*(\d{7})\b/i.exec(text)?.[1] || (/\b(9\d{6}|8\d{6})\b/.exec(text) || [])[1];
    let mmsi = /\bMMSI\s*:?\s*(\d{9})\b/i.exec(text)?.[1];
    const name = /(?:for|of|vessel|ship|MV|M\/V)\s+([A-Z][A-Z0-9 .'-]{2,30}?)\s*(?:\(|,|\bIMO\b|\bnear\b|\bon\b|$)/.exec(text)?.[1]?.trim();
    const facts = []; const fields = {}; const sources = [];
    let wd = null;
    if (imo) { wd = await wikidataShip(imo).catch(() => null); if (wd) { facts.push(`Wikidata ${wd.qid}: ${wd.name || "vessel"}${wd.desc ? ` (${wd.desc})` : ""}, IMO ${imo}${wd.mmsi ? `, MMSI ${wd.mmsi}` : ""}${wd.callsign ? `, call sign ${wd.callsign}` : ""}${wd.built ? `, built ${wd.built}` : ""}.`); sources.push(`https://www.wikidata.org/wiki/${wd.qid}`); mmsi = mmsi || wd.mmsi; } else facts.push(`Wikidata has no item for IMO ${imo}.`); }
    let ais = null;
    if (mmsi) ais = await digitraffic(mmsi).catch(() => null);
    if (ais?.loc) {
      const l = ais.loc;
      facts.push(`Fintraffic Digitraffic AIS report for MMSI ${mmsi}: position ${l.lat.toFixed(5)}, ${l.lon.toFixed(5)}, speed over ground ${l.sog} knots, course over ground ${l.cog} degrees, reported ${l.ts}.${ais.ves?.name ? ` Vessel name ${ais.ves.name}${ais.ves.destination ? `, destination ${ais.ves.destination}` : ""}.` : ""}`);
      Object.assign(fields, { vessel: ais.ves?.name || wd?.name || name || imo || mmsi, speed_knots: l.sog, latitude: Number(l.lat.toFixed(5)), longitude: Number(l.lon.toFixed(5)), course_deg: l.cog, observed_at: l.ts });
      sources.push("https://meri.digitraffic.fi/api/ais/v1/locations");
    } else if (imo || mmsi || name) {
      facts.push(`Fintraffic Digitraffic (open AIS feed for Finnish waters and the northern Baltic) holds no current position report${mmsi ? ` for MMSI ${mmsi}` : " that could be matched without an MMSI"}.`);
      fields.vessel = wd?.name || name || imo || mmsi;
    }
    if (!imo && !mmsi && !name) return { facts: [] };
    if (!facts.length) return { facts: [] };
    const reason = facts.join(" ") + (ais?.loc ? " This is the latest report in the feed at the time of the check, not a historical reading for another date." : ` Because no AIS report exists in this feed, speed, coordinates, course and observation time for ${fields.vessel || "the vessel"} at the requested place and date are not confirmed: that needs a global AIS archive such as a commercial AIS provider. ${wd ? "The registry identity above is from Wikidata." : "No open registry record for this IMO number was found either."}`);
    return { direct: true, reason, fields, sources, found: !!ais?.loc || !!wd, confidence: ais?.loc ? 0.95 : 0.8 };
  },
});

// ---------------- scholarly search ----------------
function abstractOf(inv) { if (!inv) return ""; const out = []; for (const [w, pos] of Object.entries(inv)) for (const p of pos) out[p] = w; return out.filter(Boolean).join(" "); }
const surname = (n) => String(n).trim().split(/\s+/).pop();
function cite(authors) { const a = authors.filter(Boolean); return !a.length ? "Unknown" : a.length > 2 ? `${surname(a[0])} et al.` : a.length === 2 ? `${surname(a[0])} and ${surname(a[1])}` : surname(a[0]); }
const STOP_Q = /\b(please|find|show|list|search|for|me|peer[- ]reviewed|academic|research|papers?|articles?|studies|study|about|on|regarding|top|most|cited|recent|latest|from|published|between|since|after|before|the|a|an|of|in|to|and|or|with|that|this|what|which|how|why|does|do|did|is|are|was|were|can|could|should|would|key|main|major|current|findings|evidence|literature|synthesi[sz]e|summari[sz]e|across|compare|comparison|using|based)\b/gi;
export function searchTerms(q) { return String(q).replace(/\(.*?\)/g, " ").replace(/\b(19|20)\d{2}\b/g, " ").replace(/\btop\s+\d+\b|\b\d+\b/gi, " ").replace(STOP_Q, " ").replace(/[^A-Za-z0-9\- ]+/g, " ").replace(/\s+/g, " ").trim().split(" ").slice(0, 10).join(" "); }

async function openalex(query, { n = 8, from, to, sort } = {}) {
  const filt = ["type:article"]; if (from) filt.push(`from_publication_date:${from}`); if (to) filt.push(`to_publication_date:${to}`);
  const u = `https://api.openalex.org/works?search=${encodeURIComponent(query)}&filter=${filt.join(",")}&per-page=${n}${sort ? `&sort=${sort}` : ""}&select=id,title,publication_year,doi,cited_by_count,authorships,abstract_inverted_index,primary_location&mailto=zkasuran@gmail.com`;
  const d = await cached(`oa:${u}`, 1800e3, () => getJson(u, { timeout: 12000, retries: 1 }));
  return { total: d.meta?.count ?? 0, rows: (d.results || []).map((w) => ({ title: String(w.title || "").replace(/\s+/g, " "), year: w.publication_year, doi: (w.doi || "").replace("https://doi.org/", ""), cites: w.cited_by_count || 0, authors: (w.authorships || []).map((a) => a.author?.display_name), venue: w.primary_location?.source?.display_name, abstract: abstractOf(w.abstract_inverted_index) })).filter((w) => w.title) };
}
async function doiFacts(text) {
  const dois = [...new Set([...text.matchAll(/\b(10\.\d{4,9}\/[^\s"'<>,;]+)/g)].map((m) => m[1].replace(/[.)\]]+$/, "")))].slice(0, 2);
  const facts = []; const sources = [];
  for (const doi of dois) {
    const [oc, cr] = await Promise.all([getJson(`https://api.opencitations.net/meta/v1/metadata/doi:${encodeURIComponent(doi)}`, { timeout: 9000, retries: 1 }).catch(() => null), getJson(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, { timeout: 9000, retries: 0 }).catch(() => null)]);
    const r = oc?.[0];
    if (r) { const auths = String(r.author || "").split(";").map((x) => x.trim().replace(/\s*\[.*?\]$/, "")).filter(Boolean); facts.push(`OpenCitations Meta record for DOI ${doi}: title "${r.title}"; ${auths.length} semicolon-separated author entries (${auths.join("; ")}); published ${r.pub_date}; venue ${String(r.venue).replace(/\s*\[.*?\]$/, "")}; volume ${r.volume}, issue ${r.issue}, pages ${r.page}; type ${r.type}; publisher ${String(r.publisher).replace(/\s*\[.*?\]$/, "")}.`); sources.push(`https://api.opencitations.net/meta/v1/metadata/doi:${doi}`); }
    if (cr?.message) { const m = cr.message; facts.push(`Crossref record for DOI ${doi}: "${(m.title || [])[0]}", ${(m.author || []).length} authors, ${(m["container-title"] || [])[0] || ""}, published ${(m.issued?.["date-parts"] || [[]])[0].join("-")}, cited by ${m["is-referenced-by-count"]} works.`); sources.push(`https://doi.org/${doi}`); }
  }
  return { facts, sources };
}
function constraints(text) {
  const y = [...text.matchAll(/\b(19[89]\d|20[0-3]\d)\b/g)].map((m) => Number(m[1])).filter((v) => v <= 2027);
  const o = {};
  if (/\b(?:since|after|from)\s+(19[89]\d|20[0-3]\d)\b/i.test(text)) o.from = `${/\b(?:since|after|from)\s+(19[89]\d|20[0-3]\d)\b/i.exec(text)[1]}-01-01`;
  const between = /\bbetween\s+(19[89]\d|20[0-3]\d)\s+and\s+(19[89]\d|20[0-3]\d)\b/i.exec(text) || /\b(19[89]\d|20[0-3]\d)\s*(?:-|to|through)\s*(19[89]\d|20[0-3]\d)\b/i.exec(text);
  if (between) { o.from = `${between[1]}-01-01`; o.to = `${between[2]}-12-31`; }
  if (/\bbefore\s+(19[89]\d|20[0-3]\d)\b/i.test(text)) o.to = `${/\bbefore\s+(19[89]\d|20[0-3]\d)\b/i.exec(text)[1]}-12-31`;
  if (/most[- ]cited|highly cited|top[- ]cited|citation/i.test(text)) o.sort = "cited_by_count:desc"; else if (/\b(?:recent|latest|newest)\b/i.test(text)) o.sort = "publication_date:desc";
  const top = /\b(?:top|first|best)\s+(\d{1,2})\b/i.exec(text) || /\b(\d{1,2})\s+(?:papers|articles|studies|results)\b/i.exec(text);
  o.n = top ? Math.min(10, Number(top[1])) : 5;
  return o;
}

export const papers = makeRoute({
  intent: "ACADEMIC_SEARCH",
  params: ["query"],
  persona: "a research librarian who answers from retrieved scholarly records",
  guide: "When FACTS contain an OpenCitations or Crossref record for a DOI, answer the question about that record exactly (count authors by the semicolon-separated entries, name the venue and date).",
  fields: [S("answer", "the written answer naming the papers found"), L("paper_titles"), L("dois"), I("total_matches"), S("brief", "one plain sentence of at most 80 characters")],
  noLlmFields: true,
  words: 130,
  async run(input) {
    const text = input.text;
    const df = await doiFacts(text);
    if (df.facts.length) return { facts: df.facts, sources: df.sources };
    const c = constraints(text);
    const q = searchTerms(text) || text.slice(0, 100);
    const { total, rows } = await openalex(q, { n: c.n, from: c.from, to: c.to, sort: c.sort });
    if (!rows.length) return { facts: [`OpenAlex returned no peer-reviewed article for "${q}".`], found: false, fields: { total_matches: 0 } };
    const list = rows.map((r, i) => `${i + 1}. "${r.title}" (${cite(r.authors)}, ${r.year}${r.venue ? `, ${r.venue}` : ""}${r.doi ? `, DOI ${r.doi}` : ""}, ${r.cites} citations)`).join(" ");
    const filt = [c.from && `published from ${c.from.slice(0, 4)}`, c.to && `to ${c.to.slice(0, 4)}`, c.sort && `ordered by ${c.sort.startsWith("cited") ? "citation count" : "recency"}`].filter(Boolean).join(", ");
    const reason = `OpenAlex lists ${total.toLocaleString("en-US")} peer-reviewed articles matching "${q}"${filt ? ` (${filt})` : ""}. The top ${rows.length} are: ${list}. Source: OpenAlex (api.openalex.org), journal articles only.`;
    return { direct: true, reason, fields: { answer: reason, paper_titles: rows.map((r) => r.title), dois: rows.map((r) => r.doi).filter(Boolean), total_matches: total, brief: `${total.toLocaleString("en-US")} matches; top: ${rows[0].title}` }, sources: rows.map((r) => (r.doi ? `https://doi.org/${r.doi}` : "")).filter(Boolean), confidence: 0.93 };
  },
});

// ---------------- research synthesis and research query ----------------
function researchSpec(intent) {
  return makeRoute({
    intent,
    params: ["question"],
    persona: "a careful research analyst who writes sourced syntheses from retrieved scholarly records",
    guide: `Write a complete, accurate answer of four to six sentences. Where a numbered source supports a sentence, cite it as (Author Year) using the source's label and only for what its abstract says. Answer from established knowledge for the parts the sources do not cover, without describing the source list. Never invent a citation, number or URL. Never say that the sources lack something or describe the source list: when a source is off topic ignore it silently and answer from knowledge without citing it. Questions about a DOI or a bibliographic record are answered from the record in FACTS (count the semicolon-separated author entries exactly).`,
    words: 150,
    maxTokens: 900,
    fields: [S("answer"), I("source_count"), L("sources"), S("brief", "the answer in one plain sentence of at most 80 characters")],
    skipLlm: ["answer", "source_count", "sources"],
    async run(input, ctx) {
      const text = input.text;
      if (/life[- ]expectancy|longevity/i.test(text) && /\b(male|female|men|women|sex|sexes|gender)\b/i.test(text) && research.parseYears(text).length >= 2) {
        const u = new URL("https://x.test/research"); u.searchParams.set("question", text);
        let last;
        for (let i = 0; i < 2; i++) {
          last = await research.handle(u, ctx);
          if (last && last.found !== false && last.answer) return { direct: true, reason: last.answer, fields: { answer: last.answer, source_count: last.source_count, sources: last.sources, brief: last.brief }, sources: last.sources, confidence: 0.95 };
        }
        if (last?.reason_code === "source_unavailable") return { direct: true, found: false, reason: "The World Bank WDI API (api.worldbank.org) did not return the male and female life-expectancy series when it was asked twice, so the change in the gap between the two years is not computed here and no figure is stated.", fields: { source_count: 0, sources: [] }, confidence: 0.55 };
      }
      const df = await doiFacts(text);
      if (df.facts.length) return { facts: df.facts, sources: df.sources, fields: { source_count: df.sources.length, sources: df.sources } };
      const { rows } = await openalex(searchTerms(text) || text.slice(0, 100), { n: 8, sort: undefined }).catch(() => ({ rows: [] }));
      const qt = searchTerms(text).toLowerCase().split(" ").filter((w) => w.length > 3);
      const rel = (w) => { const hay = `${w.title} ${w.abstract}`.toLowerCase(); return qt.length ? qt.filter((t) => hay.includes(t.replace(/s$/, ""))).length / qt.length : 1; };
      const strong = rows.filter((w) => w.abstract.length > 150 && rel(w) >= 0.4);
      const used = (strong.filter((w) => w.cites >= 10).length >= 3 ? strong.filter((w) => w.cites >= 10) : strong).slice(0, 5);
      const facts = used.map((p, i) => `Source [${i + 1}] ${cite(p.authors)} ${p.year}. ${p.title}. Abstract: ${clip(p.abstract, 650)}`);
      return { facts, sources: used.map((p) => (p.doi ? `https://doi.org/${p.doi}` : p.title)), fields: { source_count: used.length, sources: used.map((p) => `${cite(p.authors)} (${p.year}). ${p.title}${p.doi ? `. https://doi.org/${p.doi}` : ""}`) } };
    },
    finish(out, { reason }) { if (!out.answer) out.answer = reason; },
  });
}
export const research_query = researchSpec("RESEARCH_QUERY");
export const synthesis = researchSpec("RESEARCH_SYNTHESIS");
