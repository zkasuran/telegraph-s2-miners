// REGULATORY_FILING_MONITOR_GENERAL: SEC EDGAR filings by company, form and date, from the EDGAR submissions API.
import { getJson, cached, readInput, ok, abstain } from "./util.mjs";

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

export async function handle(url) {
  const { question, params } = readInput(url.searchParams);
  const text = question || [params.company, params.form, params.date].filter(Boolean).join(" ");
  if (!text.trim()) return abstain("No filing question was given.", "no_input");
  let co;
  try { co = await findCompany(params.company ? `${params.company} ${text}` : text); } catch (e) { return abstain("The SEC company list did not answer.", "source_unavailable", { http_status_original: e.status || 0 }); }
  if (!co) return abstain("The question names no company that is in the SEC ticker list.", "unknown_company");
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

  // A specific filing date: what did that filing report?
  const day = !asOf && dates.length ? dates[0] : null;
  if (day && !latest) {
    const hits = sameForm.filter((f) => f.filed === day);
    if (!hits.length) return abstain(`EDGAR lists no ${form} from ${name} filed on ${day}.`, "filing_not_found");
    const parts = hits.map((f) => (form.startsWith("8-K") ? `The ${form} filed by ${name} on ${f.filed} (accession ${f.accession}) reports ${f.items.length ? joinItems(f.items) : "no item numbers"}${f.items.length === 1 ? " only" : ""}.` : `The ${form} filed by ${name} on ${f.filed} (accession ${f.accession}) covers the period ending ${f.period || "n/a"}.`));
    const answer = parts.join(" ");
    return ok({ answer, summary: `${answer} Source: SEC EDGAR.`, confidence: 0.97, form, filing_date: day, items: hits.flatMap((f) => f.items), accession: hits[0].accession, ...base });
  }
  // Latest filing of a form, optionally as of a date.
  const cutoff = asOf || (dates.length ? dates[dates.length - 1] : null);
  const pool = sameForm.filter((f) => !cutoff || f.filed <= cutoff).sort((a, b) => (a.filed < b.filed ? 1 : -1));
  const f = pool[0];
  if (!f) return abstain(`EDGAR lists no ${form} from ${name}${cutoff ? ` filed on or before ${cutoff}` : ""}.`, "filing_not_found");
  const lead = cutoff ? `As of ${cutoff}, the latest` : "The latest";
  if (form === "10-K" || form === "10-K/A") {
    const answer = `${lead} annual report from ${name} on EDGAR is its ${form} for the fiscal year ended ${f.period || "n/a"}, filed ${f.filed}.`;
    return ok({ answer, summary: `${answer} Accession ${f.accession}.`, confidence: 0.97, form, filing_date: f.filed, fiscal_period_end: f.period, accession: f.accession, ...base });
  }
  if (form.startsWith("8-K")) {
    const answer = `${lead} ${form} from ${name} was filed on ${f.filed} (accession ${f.accession}) and reports ${f.items.length ? joinItems(f.items) : "no item numbers"}.`;
    return ok({ answer, summary: answer, confidence: 0.95, form, filing_date: f.filed, items: f.items, accession: f.accession, ...base });
  }
  const answer = `${lead} ${form} from ${name} on EDGAR covers the period ending ${f.period || "n/a"} and was filed ${f.filed} (accession ${f.accession}).`;
  return ok({ answer, summary: answer, confidence: 0.95, form, filing_date: f.filed, fiscal_period_end: f.period, accession: f.accession, ...base });
}
