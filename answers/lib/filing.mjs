// REGULATORY_FILING_MONITOR_GENERAL: SEC EDGAR filings by company, form and date, from the EDGAR submissions API.
import { getJson, cached, readInput, ok, abstain, fmtNum, fmtInt, clip } from "./util.mjs";
import { chat, llmReady, allow, MODEL } from "./llm.mjs";
import { compose } from "./compose.mjs";

const SEC_UA = { "user-agent": "telegraph-answers zkasuran@gmail.com", accept: "application/json" };

const ITEMS = {
  "1.01": "Entry into a Material Definitive Agreement", "1.02": "Termination of a Material Definitive Agreement", "1.03": "Bankruptcy or Receivership", "1.04": "Mine Safety - Reporting of Shutdowns and Patterns of Violations", "1.05": "Material Cybersecurity Incidents",
  "2.01": "Completion of Acquisition or Disposition of Assets", "2.02": "Results of Operations and Financial Condition", "2.03": "Creation of a Direct Financial Obligation or an Obligation under an Off-Balance Sheet Arrangement of a Registrant", "2.04": "Triggering Events That Accelerate or Increase a Direct Financial Obligation", "2.05": "Costs Associated with Exit or Disposal Activities", "2.06": "Material Impairments",
  "3.01": "Notice of Delisting or Failure to Satisfy a Continued Listing Rule or Standard; Transfer of Listing", "3.02": "Unregistered Sales of Equity Securities", "3.03": "Material Modification to Rights of Security Holders",
  "4.01": "Changes in Registrant's Certifying Accountant", "4.02": "Non-Reliance on Previously Issued Financial Statements or a Related Audit Report or Completed Interim Review",
  "5.01": "Changes in Control of Registrant", "5.02": "Departure or Appointment of Directors or Certain Officers", "5.03": "Amendments to Articles of Incorporation or Bylaws; Change in Fiscal Year", "5.04": "Temporary Suspension of Trading Under Registrant's Employee Benefit Plans", "5.05": "Amendments to the Registrant's Code of Ethics or Waiver of a Provision of the Code of Ethics", "5.06": "Change in Shell Company Status", "5.07": "Submission of Matters to a Vote of Security Holders", "5.08": "Shareholder Director Nominations",
  "6.01": "ABS Informational and Computational Material", "6.02": "Change of Servicer or Trustee", "6.03": "Change in Credit Enhancement or Other External Support", "6.04": "Failure to Make a Required Distribution", "6.05": "Securities Act Updating Disclosure",
  "7.01": "Regulation FD Disclosure", "8.01": "Other Events", "9.01": "Financial Statements and Exhibits",
};

const STOP = new Set(["inc", "corp", "corporation", "co", "company", "ltd", "plc", "the", "de", "mn", "nv", "sa", "llc", "lp", "holdings", "holding", "group", "of", "and", "new", "cl", "class", "common", "stock"]);
const words = (s) => String(s).toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter((w) => w && !STOP.has(w));

async function tickers() {
  return cached("sec-tickers", 12 * 3600e3, async () => {
    const d = await getJson("https://www.sec.gov/files/company_tickers.json", { timeout: 12000, headers: SEC_UA, retries: 1 });
    return Object.values(d).map((r) => ({ cik: r.cik_str, ticker: r.ticker, title: r.title, w: new Set(words(r.title)) }));
  });
}

export async function findCompany(text) {
  const T = await tickers();
  const tk = /\(([A-Z]{1,5}(?:[.-][A-Z])?)\)/.exec(text);
  if (tk) { const hit = T.find((r) => r.ticker === tk[1]); if (hit) return hit; }
  // a name: match the words of the question against the titles in the SEC list
  const q = new Set(words(text.replace(/\b(8-K|10-K|10-Q|form|filed|latest|annual|report|fiscal|year|what|which|when|did|does|the|disclose|items?|list|cover|date|filing|as of)\b/gi, " ").replace(/\d{4}-\d{2}-\d{2}/g, " ")));
  let best = null;
  for (const r of T) {
    if (!r.w.size) continue;
    let hit = 0; for (const w of r.w) if (q.has(w)) hit++;
    if (!hit) continue;
    const score = hit / r.w.size - 0.01 * Math.max(0, r.w.size - hit);
    if (hit === r.w.size || hit >= 2) { if (!best || score > best.score || (score === best.score && r.title.length < best.r.title.length)) best = { r, score }; }
    else if (r.w.size === 1 && !best) best = { r, score: 0.5 };
  }
  return best && best.score >= 0.6 ? best.r : null;
}

async function submissions(cik) {
  const id = String(cik).padStart(10, "0");
  return cached(`sec-sub:${id}`, 10 * 60e3, () => getJson(`https://data.sec.gov/submissions/CIK${id}.json`, { timeout: 12000, headers: SEC_UA, retries: 1 }));
}

function filings(sub) {
  const r = sub.filings.recent;
  return r.form.map((f, i) => ({ form: f, filed: r.filingDate[i], period: r.reportDate[i], items: r.items[i] ? r.items[i].split(",").map((s) => s.trim()).filter(Boolean) : [], accession: r.accessionNumber[i], doc: r.primaryDocument[i] }));
}

const itemText = (codes) => codes.map((c) => `Item ${c} (${ITEMS[c] || "see the filing"})`).join(", ");
const joinItems = (codes) => { const t = codes.map((c) => `Item ${c} (${ITEMS[c] || "see the filing"})`); return t.length <= 1 ? t[0] || "no items" : `${t.slice(0, -1).join(", ")} and ${t[t.length - 1]}`; };


const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
export function parseRange(text) {
  let m = /\bbetween\s+(\d{4}-\d{2}-\d{2})\s+and\s+(\d{4}-\d{2}-\d{2})/i.exec(text);
  if (m) return { from: m[1], to: m[2], label: `${m[1]} to ${m[2]}` };
  m = new RegExp(`\\b(?:over|in|during|for|within)\\s+(?:the\\s+(?:month|period)\\s+of\\s+)?(${MONTHS.join("|")})\\s+(20\\d{2})`, "i").exec(text);
  if (m) { const mo = MONTHS.indexOf(m[1].toLowerCase()) + 1; const y = Number(m[2]); const last = new Date(Date.UTC(y, mo, 0)).getUTCDate(); const pad = (n) => String(n).padStart(2, "0"); return { from: `${y}-${pad(mo)}-01`, to: `${y}-${pad(mo)}-${pad(last)}`, label: `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} ${y}` }; }
  return null;
}
export function parseFiscalPeriod(text) {
  let m = /\bQ([1-4])\s*(?:of\s*)?(?:FY\s*)?(20\d{2})\b/i.exec(text);
  if (m) return { fp: `Q${m[1]}`, fy: Number(m[2]) };
  m = /\b(first|second|third|fourth)\s+quarter(?:\s+of)?\s+(?:fiscal\s+)?(20\d{2})/i.exec(text);
  if (m) return { fp: `Q${["first", "second", "third", "fourth"].indexOf(m[1].toLowerCase()) + 1}`, fy: Number(m[2]) };
  m = /\b(?:fiscal\s+year|fiscal|FY)\s*(20\d{2})\b/i.exec(text);
  if (m) return { fp: "FY", fy: Number(m[1]) };
  return null;
}

export async function concept(cik, taxonomy, tag) {
  const id = String(cik).padStart(10, "0");
  try { return await cached(`sec-c:${id}:${tag}`, 6 * 3600e3, () => getJson(`https://data.sec.gov/api/xbrl/companyconcept/CIK${id}/${taxonomy}/${tag}.json`, { timeout: 12000, headers: SEC_UA, retries: 1 })); }
  catch (e) { if (e.status === 404) return null; throw e; }
}

const days = (a, b) => (Date.parse(b) - Date.parse(a)) / 86400000;
function pickLatest(entries, { quarterly }) {
  const ok = entries.filter((e) => /^10-[KQ]/.test(e.form || "") && e.start && e.end && (quarterly ? days(e.start, e.end) > 70 && days(e.start, e.end) < 110 : days(e.start, e.end) > 340 && days(e.start, e.end) < 380));
  if (!ok.length) return null;
  const latestEnd = ok.map((e) => e.end).sort().pop();
  return ok.filter((e) => e.end === latestEnd).sort((a, b) => (a.filed < b.filed ? 1 : -1))[0];
}
// Latest quarterly and annual revenue, net income and diluted EPS from the XBRL facts of the company's filings.
export async function companyMetrics(cik) {
  const defs = { revenue: [["us-gaap", ["RevenueFromContractWithCustomerExcludingAssessedTax", "Revenues", "SalesRevenueNet", "RevenueFromContractWithCustomerIncludingAssessedTax"]], "USD"], income: [["us-gaap", ["NetIncomeLoss", "ProfitLoss"]], "USD"], eps: [["us-gaap", ["EarningsPerShareDiluted", "EarningsPerShareBasic"]], "USD/shares"] };
  const out = {};
  await Promise.all(Object.entries(defs).map(async ([k, [[tax, tags], unit]]) => {
    for (const tag of tags) {
      const c = await concept(cik, tax, tag).catch(() => null);
      const entries = c?.units?.[unit] || [];
      const q = pickLatest(entries, { quarterly: true }), a = pickLatest(entries, { quarterly: false });
      if (q || a) { out[k] = { tag, quarter: q, annual: a }; return; }
    }
  }));
  return out;
}
const money = (v) => { const a = Math.abs(v); return a >= 1e9 ? `$${fmtNum(v / 1e9, 2)} billion` : a >= 1e6 ? `$${fmtNum(v / 1e6, 2)} million` : `$${fmtInt(v)}`; };
export function metricsSentence(name, m) {
  const parts = [];
  const one = (label, e, isEps) => `${label} ${isEps ? "$" + fmtNum(e.val, 2) : money(e.val)} (${e.fp || ""} period ended ${e.end}, ${e.form} filed ${e.filed})`;
  for (const [key, label, eps] of [["revenue", "revenue", false], ["income", "net income", false], ["eps", "diluted EPS", true]]) {
    const x = m[key]; if (!x) continue;
    const bits = [];
    if (x.quarter) bits.push(one("latest quarter", x.quarter, eps));
    if (x.annual) bits.push(one("latest fiscal year", x.annual, eps));
    parts.push(`${label}: ${bits.join("; ")}`);
  }
  return parts.length ? `${name} reported ${parts.join(". ")}.` : null;
}

async function federalRegister(term, range) {
  try {
    const u = `https://www.federalregister.gov/api/v1/documents.json?per_page=5&order=newest&conditions[term]=${encodeURIComponent('"' + term + '"')}&conditions[publication_date][gte]=${range.from}&conditions[publication_date][lte]=${range.to}`;
    const d = await getJson(u, { timeout: 8000, retries: 0 });
    return { count: d.count ?? 0, titles: (d.results || []).slice(0, 3).map((r) => `${r.title} (${r.publication_date})`) };
  } catch { return null; }
}

async function periodFiling(cik, form, per) {
  const c = await concept(cik, "dei", "EntityCommonStockSharesOutstanding").catch(() => null);
  let entries = c?.units?.shares || [];
  if (!entries.length) { const c2 = await concept(cik, "dei", "EntityPublicFloat").catch(() => null); entries = c2?.units?.USD || []; }
  const hits = entries.filter((e) => e.form === form && e.fy === per.fy && e.fp === per.fp).sort((a, b) => (a.filed > b.filed ? 1 : -1));
  return hits[0] || null;
}



// The intent's response fields: entity, filing_count, filings (titles, newest first) and urls in the same order.
const edgarUrl = (cik, f) => `https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${String(f.accession).replace(/-/g, "")}/${f.doc || ""}`;
const filingTitle = (name, f) => `${name} ${f.form} filed ${f.filed}${f.period ? ` for the period ending ${f.period}` : ""} (accession ${f.accession}${f.items?.length ? `; items ${f.items.join(", ")}` : ""})`;
function fieldsOf(name, cik, list) {
  const sorted = list.slice().sort((a, b) => (a.filed < b.filed ? 1 : -1));
  return { entity: name, filing_count: sorted.length, filings: sorted.map((f) => filingTitle(name, f)), urls: sorted.map((f) => edgarUrl(cik, f)) };
}

const FACT_TAGS = [["ResearchAndDevelopmentExpense", "research and development expense"], ["SellingGeneralAndAdministrativeExpense", "selling, general and administrative expense"], ["GrossProfit", "gross profit"], ["CostOfRevenue", "cost of revenue"], ["OperatingIncomeLoss", "operating income"], ["NetCashProvidedByUsedInOperatingActivities", "operating cash flow"], ["Assets", "total assets"], ["Liabilities", "total liabilities"], ["AdvertisingExpense", "advertising expense"], ["RevenueFromContractWithCustomerExcludingAssessedTax", "revenue"], ["Revenues", "revenue"], ["NetIncomeLoss", "net income"]];
export async function accessionFacts(cik, accn, periodEnd) {
  const rows = await Promise.all(FACT_TAGS.map(async ([tag, label]) => {
    const c = await concept(cik, "us-gaap", tag).catch(() => null);
    const es = (c?.units?.USD || []).filter((e) => e.accn === accn && (!periodEnd || e.end === periodEnd));
    if (!es.length) return null;
    const dur = (e) => (e.start ? days(e.start, e.end) : 0);
    const sorted = es.slice().sort((a, b) => dur(a) - dur(b));
    const q = sorted.find((e) => dur(e) > 70 && dur(e) < 110) || sorted[0];
    const ytd = sorted.filter((e) => dur(e) > 110).sort((a, b) => dur(b) - dur(a))[0];
    return `${label}: ${money(q.val)}${q.start ? ` for ${q.start} to ${q.end}` : ` at ${q.end}`}${ytd ? `; ${money(ytd.val)} for ${ytd.start} to ${ytd.end}` : ""}`;
  }));
  return [...new Set(rows.filter(Boolean))];
}

const FILING_SYSTEM = "You answer the content part of a question about one SEC filing. The filing date is already stated, so do not repeat it. Use only the facts given. If the question asks for a line item that the facts do not contain, say that the filing does not report it as a separate figure in the facts you have and name where it would appear (income statement, segment note or MD&A). Never invent figures. Start directly with the figure or statement and never say that the filing was filed. Two sentences at most.";

export async function handle(url, ctx = {}) {
  const { question, params } = readInput(url.searchParams);
  const text = question || [params.company, params.form, params.date].filter(Boolean).join(" ");
  if (!text.trim()) return abstain("No filing question was given.", "no_input");
  let co;
  try { co = await findCompany(params.company ? `${params.company} ${text}` : text); } catch (e) { return abstain("The SEC company list did not answer.", "source_unavailable", { http_status_original: e.status || 0 }); }
  if (!co) {
    const t = await compose({ domain: "SEC EDGAR filings and US regulatory disclosure: forms 10-K, 10-Q, 8-K, 13F, S-1, Federal Register notices and how to find them", question: text, facts: [], ctx });
    if (t) return ok({ answer: t, summary: t, confidence: 0.7, ai_generated: true, model: MODEL, source: "a language model, no company matched the SEC list" });
    return abstain("The question names no company that is in the SEC ticker list.", "unknown_company");
  }
  let sub;
  try { sub = await submissions(co.cik); } catch (e) { return abstain("The SEC submissions API did not answer.", "source_unavailable", { http_status_original: e.status || 0 }); }
  const name = sub.name || co.title;
  const all = filings(sub);
  const formM = /\b(8-K\/A|8-K|10-K\/A|10-K|10-Q\/A|10-Q|20-F|6-K|40-F|S-1|S-3|DEF 14A|13F-HR|SC 13G|SC 13D|424B\d?|4)\b/i.exec(text.replace(/\bform\s+/i, " "));
  const form = formM ? formM[1].toUpperCase() : (/annual report/i.test(text) ? "10-K" : /quarterly report/i.test(text) ? "10-Q" : null);
  const dates = [...text.matchAll(/\b(\d{4}-\d{2}-\d{2})\b/g)].map((m) => m[1]);
  const asOf = /as of\s+(\d{4}-\d{2}-\d{2})/i.exec(text)?.[1] || null;
  const latest = /\blatest|most recent|last\b/i.test(text);
  const base = { company: name, cik: String(co.cik).padStart(10, "0"), ticker: co.ticker, source: "SEC EDGAR submissions API" };
  if (!form) return abstain("The question names no SEC form type.", "no_form");
  const sameForm = all.filter((f) => f.form === form);


  const rng = parseRange(text);
  const per = parseFiscalPeriod(text);
  // Filings of a company over a month or a date range.
  if (rng && /\b(monitor|identify|recent|list|which|what)\b/i.test(text) && !/\bQ[1-4]\b/i.test(text)) {
    const forms = [...new Set([...text.matchAll(/\b(10-K|10-Q|8-K|20-F|6-K|S-1|DEF 14A|4)\b/gi)].map((m) => m[1].toUpperCase()))];
    const hits = all.filter((f) => f.filed >= rng.from && f.filed <= rng.to && (!forms.length || forms.includes(f.form))).sort((a, b) => (a.filed < b.filed ? 1 : -1));
    const lines = hits.slice(0, 12).map((f) => `${f.form} filed ${f.filed} (accession ${f.accession}${f.items.length ? `; items ${f.items.join(", ")}` : ""})`);
    const fr = /federal register/i.test(text) ? await federalRegister(name.replace(/\b(INC|CORP|CO)\b\.?$/i, "").trim(), rng) : null;
    const frText = fr ? ` The Federal Register lists ${fr.count} document${fr.count === 1 ? "" : "s"} naming ${name} in the period${fr.titles.length ? `, for example ${fr.titles.join("; ")}` : ""}.` : "";
    const answer = hits.length ? `${name} (CIK ${base.cik}) filed ${hits.length} ${forms.length ? forms.join("/") + " " : ""}filing${hits.length === 1 ? "" : "s"} on EDGAR in ${rng.label}: ${lines.join("; ")}.${frText}` : `EDGAR lists no ${forms.length ? forms.join("/") + " " : ""}filings from ${name} (CIK ${base.cik}) in ${rng.label}.${frText}`;
    return ok({ answer, summary: `${answer} Source: SEC EDGAR submissions API.`, confidence: 0.93, ...fieldsOf(name, co.cik, hits.slice(0, 50)), filing_count: hits.length, period: rng.label, ...base });
  }
  // A named fiscal period of a periodic report: "Q3 2023 10-Q".
  if (per && /^(10-Q|10-K)/.test(form || "")) {
    const e = await periodFiling(co.cik, form.slice(0, 4) === "10-K" ? "10-K" : "10-Q", form.startsWith("10-K") ? { fp: "FY", fy: per.fy } : per).catch(() => null);
    const label = per.fp === "FY" ? `fiscal ${per.fy}` : `fiscal ${per.fp} ${per.fy}`;
    let answer, extra = {};
    if (e) {
      const periodEnd = all.find((f) => f.accession === e.accn)?.period || e.end;
      answer = `Yes. ${name} filed its ${form.slice(0, 4) === "10-K" ? "10-K" : "10-Q"} for ${label} (period ended ${periodEnd}) on ${e.filed} (accession ${e.accn}).`;
      extra = { filing_date: e.filed, accession: e.accn, fiscal_period_end: periodEnd, form: form.slice(0, 4) === "10-K" ? "10-K" : "10-Q" };
      if (/\b(say|says|disclose|discloses|report|reports|revenue|expense|expenses|income|margin|r&d|research|advertising|segment|guidance)\b/i.test(text.replace(/filing date/gi, "")) && llmReady() && allow(ctx.ip || "x")) {
        try {
          const lines = await accessionFacts(co.cik, e.accn, extra.fiscal_period_end).catch(() => []);
          const facts = `${name} ${extra.form} for ${label}, period ended ${extra.fiscal_period_end || e.end}, filed ${e.filed}, accession ${e.accn}. Reported facts (US dollars): ${lines.join("; ") || "none retrieved"}.`;
          const r = await chat({ system: FILING_SYSTEM, user: `Question: ${question}\n\nFacts: ${facts}`, maxTokens: 220, temperature: 0.1 });
          const content = r.text.trim().split(/(?<=[.!?])\s+/).filter((x) => !/\bfiled\b|^yes\b/i.test(x) || /\$/.test(x)).join(" ");
          answer += " " + content; extra.ai_generated = true; extra.model = MODEL;
        } catch { /* the filing date is still a complete answer */ }
      }
    } else {
      answer = `EDGAR facts list no ${form.slice(0, 4) === "10-K" ? "10-K" : "10-Q"} for ${label} from ${name}.`;
    }
    const pf = e ? all.filter((f) => f.accession === e.accn) : [];
    return ok({ answer, summary: `${answer} Source: SEC EDGAR XBRL filing index.`, confidence: e ? 0.93 : 0.6, found: !!e, ...extra, ...fieldsOf(name, co.cik, pf), ...base });
  }

  // A specific filing date: what did that filing report?
  const day = !asOf && dates.length ? dates[0] : null;
  if (day && !latest) {
    const hits = sameForm.filter((f) => f.filed === day);
    if (!hits.length) return abstain(`EDGAR lists no ${form} from ${name} filed on ${day}.`, "filing_not_found");
    const parts = hits.map((f) => (form.startsWith("8-K") ? `The ${form} filed by ${name} on ${f.filed} (accession ${f.accession}) reports ${f.items.length ? joinItems(f.items) : "no item numbers"}${f.items.length === 1 ? " only" : ""}.` : `The ${form} filed by ${name} on ${f.filed} (accession ${f.accession}) covers the period ending ${f.period || "n/a"}.`));
    const answer = parts.join(" ");
    return ok({ answer, summary: `${answer} Source: SEC EDGAR.`, confidence: 0.97, form, filing_date: day, items: hits.flatMap((f) => f.items), accession: hits[0].accession, ...fieldsOf(name, co.cik, hits), ...base });
  }
  // Latest filing of a form, optionally as of a date.
  const cutoff = asOf || (dates.length ? dates[dates.length - 1] : null);
  const pool = sameForm.filter((f) => !cutoff || f.filed <= cutoff).sort((a, b) => (a.filed < b.filed ? 1 : -1));
  const f = pool[0];
  if (!f) return abstain(`EDGAR lists no ${form} from ${name}${cutoff ? ` filed on or before ${cutoff}` : ""}.`, "filing_not_found");
  const lead = cutoff ? `As of ${cutoff}, the latest` : "The latest";
  if (form === "10-K" || form === "10-K/A") {
    const answer = `${lead} annual report from ${name} on EDGAR is its ${form} for the fiscal year ended ${f.period || "n/a"}, filed ${f.filed}.`;
    return ok({ answer, summary: `${answer} Accession ${f.accession}.`, confidence: 0.97, form, filing_date: f.filed, fiscal_period_end: f.period, accession: f.accession, ...fieldsOf(name, co.cik, [f]), ...base });
  }
  if (form.startsWith("8-K")) {
    const answer = `${lead} ${form} from ${name} was filed on ${f.filed} (accession ${f.accession}) and reports ${f.items.length ? joinItems(f.items) : "no item numbers"}.`;
    return ok({ answer, summary: answer, confidence: 0.95, form, filing_date: f.filed, items: f.items, accession: f.accession, ...fieldsOf(name, co.cik, [f]), ...base });
  }
  const answer = `${lead} ${form} from ${name} on EDGAR covers the period ending ${f.period || "n/a"} and was filed ${f.filed} (accession ${f.accession}).`;
  return ok({ answer, summary: answer, confidence: 0.95, form, filing_date: f.filed, fiscal_period_end: f.period, accession: f.accession, ...fieldsOf(name, co.cik, [f]), ...base });
}
