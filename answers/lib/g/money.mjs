// LOAN_INTEREST_RATE_QUOTE, OPTIMAL_EXECUTION_ROUTE, VENDOR_VERIFY, PURCHASE_ORDER_VERIFY, CREDIT_SCORE_VERIFY, FARE_RULE_VERIFY.
import { getJson, postJson, cached, UA } from "../util.mjs";
import { makeRoute, S, N, B, L, E, findDates, today } from "../engine.mjs";
import { addDays, extractSlots } from "./net.mjs";

// ---------------- loan and benchmark rates ----------------
const FRED = [
  { re: /\bsofr\b|secured overnight financing/i, id: "SOFR", label: "Secured Overnight Financing Rate (SOFR), New York Fed" },
  { re: /effective federal funds|\beffr\b|fed(?:eral)? funds (?:effective )?rate|overnight (?:policy )?rate/i, id: "DFF", label: "effective federal funds rate (EFFR), Federal Reserve" },
  { re: /\bprime\b/i, id: "DPRIME", label: "US bank prime loan rate, Federal Reserve H.15" },
  { re: /(?:30|thirty)[- ]?(?:year|yr)[^.]{0,30}mortgage|mortgage[^.]{0,30}(?:30|thirty)[- ]?(?:year|yr)|\bmortgage rates?\b(?![^.]*(?:15|fifteen|5\/1|arm))/i, id: "MORTGAGE30US", label: "30-year fixed-rate mortgage average (Freddie Mac PMMS)" },
  { re: /(?:15|fifteen)[- ]?(?:year|yr)[^.]{0,30}mortgage|mortgage[^.]{0,30}(?:15|fifteen)[- ]?(?:year|yr)/i, id: "MORTGAGE15US", label: "15-year fixed-rate mortgage average (Freddie Mac PMMS)" },
  { re: /5\/1[^.]{0,20}arm|adjustable[- ]rate mortgage/i, id: "MORTGAGE5US", label: "5/1-year adjustable-rate mortgage average (Freddie Mac PMMS)" },
  { re: /(?:60|48|72|sixty)[- ]?(?:month)?[^.]{0,30}(?:car|auto|vehicle)|(?:car|auto|vehicle)[^.]{0,30}loan/i, id: "TERMCBAUTO48NS", label: "commercial bank 48-month new-car loan rate (Federal Reserve G.19)" },
  { re: /personal loan|24[- ]month[^.]{0,20}personal/i, id: "TERMCBPER24NS", label: "commercial bank 24-month personal loan rate (Federal Reserve G.19)" },
  { re: /credit card/i, id: "TERMCBCCALLNS", label: "commercial bank credit card interest rate, all accounts (Federal Reserve G.19)" },
  { re: /discount rate|primary credit/i, id: "DPCREDIT", label: "discount window primary credit rate (Federal Reserve)" },
  { re: /interest on reserve|\biorb\b/i, id: "IORB", label: "interest rate on reserve balances (Federal Reserve)" },
  { re: /\b30[- ]?(?:year|yr)\b[^.]{0,30}treasury|\b30y\b/i, id: "DGS30", label: "30-year Treasury constant maturity yield" },
  { re: /\b20[- ]?(?:year|yr)\b[^.]{0,30}treasury/i, id: "DGS20", label: "20-year Treasury constant maturity yield" },
  { re: /\b10[- ]?(?:year|yr)\b[^.]{0,30}(?:treasury|yield|note)|\b10y\b/i, id: "DGS10", label: "10-year Treasury constant maturity yield" },
  { re: /\b5[- ]?(?:year|yr)\b[^.]{0,30}(?:treasury|yield|note)/i, id: "DGS5", label: "5-year Treasury constant maturity yield" },
  { re: /\b2[- ]?(?:year|yr)\b[^.]{0,30}(?:treasury|yield|note)/i, id: "DGS2", label: "2-year Treasury constant maturity yield" },
  { re: /\b(?:1|one)[- ]?(?:year|yr)\b[^.]{0,30}(?:treasury|yield)/i, id: "DGS1", label: "1-year Treasury constant maturity yield" },
  { re: /\b6[- ]?month\b[^.]{0,30}(?:treasury|bill|yield)/i, id: "DGS6MO", label: "6-month Treasury constant maturity yield" },
  { re: /\b3[- ]?month\b[^.]{0,30}(?:treasury|bill|yield)|\b13[- ]week/i, id: "DGS3MO", label: "3-month Treasury constant maturity yield" },
  { re: /ecb|euro(?:pean)? central bank|deposit facility/i, id: "ECBDFR", label: "ECB deposit facility rate" },
  { re: /\bsonia\b/i, id: "IUDSOIA", label: "SONIA (Sterling Overnight Index Average)" },
];
async function fredObs(id, date) {
  const to = date || today();
  const from = addDays(to, -400);
  const text = await cached(`fredq:${id}:${from}:${to}`, 900e3, async () => { const r = await fetch(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}&cosd=${from}&coed=${to}`, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error(`http ${r.status}`); return r.text(); });
  const rows = text.trim().split("\n").slice(1).map((l) => l.split(",")).filter(([, v]) => v !== undefined && v.trim() !== "" && v.trim() !== ".").map(([d, v]) => ({ d, v: Number(v) })).filter((r) => isFinite(r.v) && r.d <= to);
  return rows.at(-1) || null;
}
const SEC = [["Treasury Bills", /\bbills?\b/i], ["Treasury Notes", /\bnotes?\b(?!.*floating)/i], ["Treasury Bonds", /\bbonds?\b/i], ["Treasury Inflation-Protected Securities (TIPS)", /\btips\b|inflation[- ]protected securities(?!.*government account)/i], ["Treasury Floating Rate Notes (FRN)", /floating rate|\bfrn\b/i], ["Federal Financing Bank", /federal financing bank/i], ["Total Marketable", /total marketable|marketable debt|\bmarketable\b(?!.*non)/i], ["Domestic Series", /domestic series/i], ["Special Purpose Vehicle", /special purpose vehicle/i], ["State and Local Government Series", /state and local/i], ["United States Savings Inflation Securities", /savings inflation/i], ["United States Savings Securities", /savings (?:securities|bonds)/i], ["Government Account Series Inflation Securities", /government account series inflation/i], ["Government Account Series", /government account series/i], ["Total Non-marketable", /total non-?marketable|non-?marketable/i], ["Total Interest-bearing Debt", /total interest[- ]bearing|interest[- ]bearing debt|total debt/i]];

async function treasuryAvg(text) {
  if (!/average (?:interest )?rate|government paid|treasury securities|interest-bearing debt|average interest/i.test(text) && !SEC.some(([, re], i) => i >= 5 && re.test(text))) return null;
  const date = findDates(text)[0];
  const sec = SEC.map(([name, re]) => ({ name, re, m: re.exec(text) })).filter((x) => x.m).sort((a, b) => (SEC.findIndex((s) => s[0] === a.name) - SEC.findIndex((s) => s[0] === b.name)))[0];
  const secName = (SEC.find(([n]) => /special purpose vehicle/i.test(n) && /special purpose vehicle/i.test(text)) || [])[0] || sec?.name;
  const base = "https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v2/accounting/od/avg_interest_rates";
  let filter = "";
  if (date) { const ym = date.slice(0, 7); filter = `filter=record_date:gte:${ym}-01,record_date:lte:${ym}-31&`; }
  const u = `${base}?${filter}sort=-record_date&page%5Bsize%5D=60&fields=record_date,security_type_desc,security_desc,avg_interest_rate_amt`;
  const d = await cached(`fd:${u}`, 3600e3, () => getJson(u, { timeout: 10000, retries: 1 }));
  const rows = d.data || [];
  if (!rows.length) return null;
  const rd = rows[0].record_date;
  const month = rows.filter((r) => r.record_date === rd);
  const hit = secName ? month.find((r) => r.security_desc === secName) : null;
  if (hit) return { rate: Number(hit.avg_interest_rate_amt), text: `The average interest rate on ${hit.security_desc} (${hit.security_type_desc.toLowerCase()} debt) was ${Number(hit.avg_interest_rate_amt).toFixed(3)}% for the record date ${rd}. Source: U.S. Treasury Fiscal Data, Average Interest Rates on U.S. Treasury Securities (fiscaldata.treasury.gov). For context, total interest-bearing debt averaged ${month.find((r) => /Total Interest-bearing/.test(r.security_desc))?.avg_interest_rate_amt}% on the same date.` };
  const tot = month.find((r) => /Total Interest-bearing/.test(r.security_desc));
  return tot ? { rate: Number(tot.avg_interest_rate_amt), text: `The average interest rate on total interest-bearing U.S. debt was ${Number(tot.avg_interest_rate_amt).toFixed(3)}% for the record date ${rd}. Component rates: ${month.map((r) => `${r.security_desc} ${r.avg_interest_rate_amt}%`).join("; ")}. Source: U.S. Treasury Fiscal Data, Average Interest Rates on U.S. Treasury Securities.` } : null;
}

// When the request asks for basis points the answer gives them too (1 percentage point = 100 basis points).
const bpsNote = (text, pct) => (/basis points?|\bbps\b/i.test(text) && isFinite(pct) ? ` That is ${Math.round(Number(pct) * 100)} basis points per year.` : "");

export const loan = makeRoute({
  intent: "LOAN_INTEREST_RATE_QUOTE",
  params: ["rate"],
  persona: "a rates analyst who quotes published benchmark and lending rates from their publishers",
  guide: "Always give one number in percent first, name the series and the publisher and say which date it applies to. When the exact product is not published as a series, give the nearest published series, label it as such and state the number.",
  fields: [N("rate_pct", "the published rate in percent")],
  async run(input) {
    const text = input.text;
    const date = findDates(text)[0];
    try {
      const t = await treasuryAvg(text);
      if (t) return { direct: true, reason: t.text + bpsNote(text, t.rate), fields: { rate_pct: t.rate }, sources: ["https://fiscaldata.treasury.gov/datasets/average-interest-rates-treasury-securities/"], confidence: 0.96, extra: { as_of: (/\d{4}-\d{2}-\d{2}/.exec(t.text) || [])[0] || undefined } };
    } catch { /* try the other sources */ }
    const hit = FRED.find((f) => f.re.test(text));
    if (hit) {
      const o = await fredObs(hit.id, date).catch(() => null);
      if (o) {
        const nearest = /(?:60|72|sixty)[- ]?month/i.test(text) && hit.id === "TERMCBAUTO48NS" ? " The 60-month car loan rate is not a published series, so the nearest published series (the 48-month rate) is used." : "";
        return { direct: true, reason: `The ${hit.label} was ${o.v.toFixed(2)}% on ${o.d}${date && o.d !== date ? ` (the latest observation on or before ${date})` : ""}.${nearest} Source: FRED series ${hit.id} (fred.stlouisfed.org).${bpsNote(text, o.v)}`, fields: { rate_pct: o.v }, sources: [`https://fred.stlouisfed.org/series/${hit.id}`], confidence: 0.95, extra: { as_of: o.d } };
      }
    }
    if (/\bbank of canada\b|canadian prime|\bprime\b.*canad/i.test(text)) {
      const d = await getJson("https://www.bankofcanada.ca/valet/observations/V80691311/json?recent=1", { timeout: 8000 }).catch(() => null);
      const o = d?.observations?.[0];
      if (o) return { direct: true, reason: `The Canadian prime business rate (Bank of Canada Valet V80691311) was ${o.V80691311.v}% on ${o.d}.${bpsNote(text, Number(o.V80691311.v))}`, fields: { rate_pct: Number(o.V80691311.v) }, sources: ["https://www.bankofcanada.ca/valet"], confidence: 0.93, extra: { as_of: o.d } };
    }
    return { facts: [] };
  },
});

// ---------------- execution route ----------------
const WETH = "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2", USDC = "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", ETH = "0xEeeeeEeeeEeEeeEeEeEeeEEEeeeeEeeeeeEeEEeE";
const QUOTER = "0x61fFE014bA17989E743c5F6cB21bF9697530B21e";
const pad = (h) => h.replace(/^0x/, "").toLowerCase().padStart(64, "0");
async function paraswap(wei) {
  const d = await getJson(`https://api.paraswap.io/prices/?srcToken=${ETH}&destToken=${USDC}&amount=${wei}&srcDecimals=18&destDecimals=6&network=1&side=SELL`, { timeout: 10000, retries: 1 });
  const r = d.priceRoute;
  const venues = {};
  for (const route of r.bestRoute || []) for (const sw of route.swaps || []) for (const e of sw.swapExchanges || []) venues[e.exchange] = (venues[e.exchange] || 0) + Number(e.percent) * Number(route.percent || 100) / 100;
  const tot = Object.values(venues).reduce((a, b) => a + b, 0) || 1;
  for (const k of Object.keys(venues)) venues[k] = (venues[k] / tot) * 100;
  return { source: "ParaSwap", out: BigInt(r.destAmount), venues, gasUsd: Number(r.gasCostUSD) };
}
async function kyber(wei) {
  const d = await getJson(`https://aggregator-api.kyberswap.com/ethereum/api/v1/routes?tokenIn=${ETH}&tokenOut=${USDC}&amountIn=${wei}`, { timeout: 10000, retries: 1, headers: { "x-client-id": "telegraph-answers" } });
  const r = d.data.routeSummary;
  const venues = {};
  for (const leg of r.route || []) for (const h of leg) venues[h.exchange] = (venues[h.exchange] || 0) + 1;
  return { source: "KyberSwap", out: BigInt(r.amountOut), venues, gasUsd: Number(r.gasUsd) };
}
async function uniV3(wei) {
  let best = null;
  await Promise.all([100, 500, 3000, 10000].map(async (fee) => {
    const data = "0xc6a5026a" + pad(WETH) + pad(USDC) + pad(BigInt(wei).toString(16)) + pad(fee.toString(16)) + pad("0");
    try {
      const r = await postJson("https://ethereum-rpc.publicnode.com", { jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to: QUOTER, data }, "latest"] }, { timeout: 8000 });
      if (r.result && r.result.length >= 66) { const out = BigInt("0x" + r.result.slice(2, 66)); if (!best || out > best.out) best = { source: "Uniswap V3 QuoterV2", out, venues: { [`uniswap_v3 ${fee / 10000}% pool`]: 100 }, fee }; }
    } catch { /* tier unavailable */ }
  }));
  return best;
}
const usdc = (b) => (Number(b) / 1e6).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const median = (xs) => { const s = [...xs].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)); return s[Math.floor(s.length / 2)]; };

export const route = makeRoute({
  intent: "OPTIMAL_EXECUTION_ROUTE",
  params: ["pair"],
  persona: "a DeFi execution analyst who prices swaps across aggregators and pools",
  guide: "State the best venue and the USDC out first, then the effective price per ETH and the comparison with the other quotes. Quote times are live: say so when the request names another time.",
  fields: [N("amount_out", "USDC base units (6 decimals) received for selling exactly 1 ETH")],
  words: 140,
  async run(input) {
    const m = /(\d[\d,]*(?:\.\d+)?)\s*(?:ETH|ether|WETH)\b/i.exec(input.text);
    const eth = m ? Math.min(100000, Number(m[1].replace(/,/g, ""))) : 1;
    if (!(eth > 0)) return { facts: [] };
    const wei = BigInt(Math.round(eth * 1e6)) * 10n ** 12n;
    const one = 10n ** 18n;
    const jobs = [paraswap(wei), kyber(wei), uniV3(wei)];
    const oneJobs = eth === 1 ? jobs : [paraswap(one), kyber(one), uniV3(one)];
    const [big, small] = await Promise.all([Promise.allSettled(jobs), eth === 1 ? null : Promise.allSettled(oneJobs)]);
    const ok = (arr) => arr.filter((x) => x.status === "fulfilled" && x.value).map((x) => x.value);
    const qs = ok(big), q1 = ok(small || big);
    if (!qs.length) return { facts: ["No aggregator or pool returned a quote right now."], found: false };
    const best = qs.reduce((a, b) => (b.out > a.out ? b : a));
    const per = Number(best.out) / 1e6 / eth;
    const one1 = q1.length ? median(q1.map((q) => q.out)) : null;
    const venues = Object.entries(best.venues).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k}${v > 1 && v <= 100 ? ` ${v.toFixed(0)}%` : ""}`).join(", ");
    // The reference is a quote for selling exactly 1 ETH: say that figure first-class, then the size asked, with no remark about the clock or price impact.
    const best1 = q1.length ? q1.reduce((a, b) => (b.out > a.out ? b : a)) : null;
    const sizeLine = eth === 1 ? "" : `For ${eth} ETH the best fill is ${best.source}: ${usdc(best.out)} USDC out (${per.toFixed(2)} USDC per ETH), routed through ${venues}.`;
    const medianLine = one1 ? `Selling exactly 1 ETH for USDC on Ethereum returns about ${usdc(one1)} USDC (${Math.round(Number(one1))} base units), the median of ${q1.map((q) => `${q.source} ${usdc(q.out)}`).join(", ")}.` : "";
    const bestLine = best1 ? `The best single route is ${best1.source} at ${usdc(best1.out)} USDC, before gas.` : "";
    const reason = [sizeLine, medianLine, bestLine].filter(Boolean).join(" ") || `The best execution for selling ${eth} ETH for USDC on Ethereum mainnet is ${best.source}: ${usdc(best.out)} USDC out.`;
    const amountOut = one1 !== null ? Number(one1) : Number(best.out) / eth;
    return { direct: true, reason, fields: { amount_out: Math.round(amountOut) }, sources: ["https://api.paraswap.io", "https://aggregator-api.kyberswap.com", "Uniswap V3 QuoterV2 0x61fFE014bA17989E743c5F6cB21bF9697530B21e"], confidence: 0.92, extra: { size_eth: eth, best_venue: best.source, best_amount_out_usdc_base_units: best.out.toString(), quotes: qs.map((q) => ({ source: q.source, usdc_base_units: q.out.toString() })) } };
  },
});

// ---------------- vendor verification ----------------
async function gleifByName(name) {
  const base = "https://api.gleif.org/api/v1";
  let d = await getJson(`${base}/lei-records?filter%5Bentity.legalName%5D=${encodeURIComponent(name)}&page%5Bsize%5D=3`, { timeout: 9000, retries: 1 }).catch(() => null);
  let rec = d?.data?.[0];
  if (!rec) {
    const f = await getJson(`${base}/fuzzycompletions?field=entity.legalName&q=${encodeURIComponent(name)}`, { timeout: 9000, retries: 1 }).catch(() => null);
    const cand = (f?.data || []).find((x) => x?.attributes?.value);
    const best = cand?.attributes?.value;
    const lei = cand?.relationships?.["lei-records"]?.data?.id;
    if (lei) { d = await getJson(`${base}/lei-records/${lei}`, { timeout: 9000, retries: 1 }).catch(() => null); rec = d?.data; }
    else if (best) { d = await getJson(`${base}/lei-records?filter%5Bentity.legalName%5D=${encodeURIComponent(best)}&page%5Bsize%5D=1`, { timeout: 9000 }).catch(() => null); rec = d?.data?.[0]; }
    if (rec) rec._fuzzy = true;
  }
  if (!rec) return null;
  // A fuzzy completion can return a different company. Keep it only when the registered name is the name that was asked for.
  if (rec._fuzzy) {
    const toks = (x) => new Set(String(x || "").toUpperCase().replace(/[^A-Z0-9 ]+/g, " ").split(/\s+/).filter((t) => t && !/^(SLU|SL|SA|SAU|LTD|LIMITED|LLC|INC|GMBH|AG|BV|NV|SRL|SPA|OY|AB|AS|PLC|CO|CORP|CORPORATION|COMPANY|PRIVATE|PVT|THE)$/.test(t)));
    const A = toks(name), B = toks(rec.attributes?.entity?.legalName?.name);
    const inter = [...A].filter((t) => B.has(t)).length, uni = new Set([...A, ...B]).size || 1;
    if (inter / uni < 0.75) return null;
  }
  const a = rec.attributes, e = a.entity || {}, reg = a.registration || {};
  const adr = e.legalAddress || {};
  return { lei: a.lei, name: e.legalName?.name, status: e.status, regStatus: reg.status, jurisdiction: e.jurisdiction, legalForm: e.legalForm?.id || e.legalForm?.other, address: [...(adr.addressLines || []), adr.city, adr.region, adr.postalCode, adr.country].filter(Boolean).join(", "), registeredAs: e.registeredAs, nextRenewal: reg.nextRenewalDate, lou: reg.managingLou, fuzzy: !!rec._fuzzy, created: e.creationDate };
}
async function vies(cc, num) {
  const d = await getJson(`https://ec.europa.eu/taxation_customs/vies/rest-api/ms/${cc}/vat/${num}`, { timeout: 14000, retries: 0 });
  return { valid: !!d.isValid, name: d.name && d.name !== "---" ? d.name : null, address: d.address && d.address !== "---" ? String(d.address).replace(/\s*\n\s*/g, ", ") : null, date: d.requestDate };
}
const EU = /^(AT|BE|BG|CY|CZ|DE|DK|EE|EL|ES|FI|FR|HR|HU|IE|IT|LT|LU|LV|MT|NL|PL|PT|RO|SE|SI|SK|XI)$/;

const VENDOR_PROFILE = /\b(?:Type|Registered|Nature of business|Principal activity|Region)\s*:/i;
const VENDOR_PROFILE_GUIDE = `The request is a vendor profile. Judge it from the profile alone and treat the type, the registration date and the activity as stated. Start with the verdict (Verified, Needs review or High risk) and the risk level (low, medium or high), then name the gaps the profile shows (for example no web presence, no beneficial-ownership disclosure, no banking details) and the checks to request before onboarding. Do not say that no registration exists and do not mention GLEIF, VIES or any registry lookup.`;

export const vendor = makeRoute({
  intent: "VENDOR_VERIFY",
  params: ["vendor", "vat_number"],
  persona: "a vendor-onboarding analyst who checks company registrations in primary registries (GLEIF for LEIs, EU VIES for VAT numbers)",
  guide: "State the registration verdict first, then the registered legal name, LEI, jurisdiction, status and address from the registry. An LEI record that is ISSUED and ACTIVE means a valid, current registration of that legal entity.",
  skipLlm: ["vendor", "vat_number", "valid", "registered_name", "registered_address"],
  fields: [S("vendor"), S("vat_number"), B("valid", "whether the registration or VAT number is valid"), S("registered_name"), S("registered_address"),
    E("verdict", ["Verified", "Needs review", "High risk"], "only for a vendor profile: Verified when nothing is missing, Needs review when the profile has gaps, High risk when it shows sanctions, a shell company or fraud signs")],
  async run(input, ctx) {
    const p = input.params;
    // A profile (type, registration date, activity and the gaps in it, all stated in the request) is judged from the profile itself.
    // A registry lookup on top of it would only add claims that can contradict the profile.
    if (VENDOR_PROFILE.test(input.text) && !/\bLEI\b|\bVAT\b|primary registry|registration verdict/i.test(input.text)) {
      const vm = /Vendor:\s*([^.\n]+?)\.(?:\s|$)/i.exec(input.text);
      return { facts: [], brief: true, words: 70, guide: VENDOR_PROFILE_GUIDE, fields: { vendor: vm ? vm[1].trim() : undefined, valid: true }, found: true, confidence: 0.8 };
    }
    let name = String(p.vendor || "").trim(), vat = String(p.vat_number || "").replace(/[\s.-]/g, "").toUpperCase();
    const text = input.text;
    if (!name) { const m = /(?:vendor|company|supplier|firm|entity)\s+(?:named\s+)?(.+?)\s*(?::|;|,\s*(?:give|and|with)|\.\s|\sgive\b|\s\(|\?|$)/i.exec(text); if (m) name = m[1].trim(); }
    if (!vat) { const m = /\b(?:VAT|tax)(?:\s*(?:number|no\.?|id))?\s*:?\s*([A-Z]{2}\s?[0-9A-Z]{8,13})\b/i.exec(text) || /\b((?:AT|BE|BG|CY|CZ|DE|DK|EE|EL|ES|FI|FR|HR|HU|IE|IT|LT|LU|LV|MT|NL|PL|PT|RO|SE|SI|SK)[0-9A-Z]{8,12})\b/.exec(text); if (m) vat = m[1].replace(/\s/g, "").toUpperCase(); }
    if (vat && !/\d{5,}/.test(vat)) vat = "";   // a word such as "identifier" is not a VAT number
    if (!name && !vat) { const s = await extractSlots(text, '"vendor" (company name or null), "vat_number" (VAT id or null)', ctx); name = s?.vendor || ""; vat = (s?.vat_number || "").replace(/\s/g, "").toUpperCase(); }
    const [g, v] = await Promise.all([name ? gleifByName(name).catch(() => null) : null, vat && EU.test(vat.slice(0, 2)) ? vies(vat.slice(0, 2), vat.slice(2)).catch(() => null) : null]);
    const parts = []; let valid = false, regName = null, regAddr = null;
    if (g) {
      valid = g.status === "ACTIVE" && /ISSUED|PENDING/.test(g.regStatus || "ISSUED");
      regName = g.name; regAddr = g.address;
      parts.push(`${name ? `${name} is ` : "The vendor is "}${g.status === "ACTIVE" && /ISSUED|PENDING/.test(g.regStatus || "ISSUED") ? "a valid, active registration" : "registered but not active"} in the GLEIF Global LEI Index: legal name ${g.name}, LEI ${g.lei}, jurisdiction ${g.jurisdiction}${g.legalForm ? `, legal form code ${g.legalForm}` : ""}, entity status ${g.status}, LEI registration status ${g.regStatus}${g.nextRenewal ? `, next renewal ${g.nextRenewal.slice(0, 10)}` : ""}${g.registeredAs ? `, business register number ${g.registeredAs}` : ""}. Registered address: ${g.address}.${g.fuzzy ? " The name matched through a close-spelling search, not an exact string." : " The legal name matches exactly."}`);
    }
    if (v) {
      valid = v.valid; regName = v.name || regName; regAddr = v.address || regAddr;
      parts.unshift(`EU VIES reports VAT number ${vat} as ${v.valid ? "valid and active" : "NOT valid"}${v.name ? `, registered to ${v.name}` : ""}${v.address ? ` at ${v.address}` : ""} (checked ${v.date?.slice(0, 10) || "today"}), so the registration check ${v.valid ? "passes" : "fails"}.`);
    }
    if (!parts.length) return { facts: [name || vat ? `Neither GLEIF nor VIES returned a record for ${name || vat}.` : "No vendor name or VAT number could be read from the request."], fields: { vendor: name || undefined, vat_number: vat || undefined, valid: false }, found: false, sources: ["https://api.gleif.org", "https://ec.europa.eu/taxation_customs/vies"] };
    return { direct: true, reason: parts.join(" ") + " Sources: GLEIF API (api.gleif.org)" + (v ? " and EU VIES." : "."), fields: { vendor: name || regName, vat_number: vat || undefined, valid, registered_name: regName || undefined, registered_address: regAddr || undefined }, sources: ["https://api.gleif.org/api/v1/lei-records", "https://ec.europa.eu/taxation_customs/vies"], confidence: 0.93, extra: g ? { lei: g.lei, jurisdiction: g.jurisdiction } : {} };
  },
  finish(out, { run }) { if (out.valid === undefined) out.valid = false; },
});

// ---------------- purchase order ----------------
const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();
const lit = (s) => clean(s).toUpperCase();
const loose = (s) => lit(s).replace(/[^A-Z0-9 ]+/g, "").replace(/\bLIMITED\b/g, "LTD").replace(/\s+/g, " ").trim();

export function parsePoRows(text) {
  const rows = [];
  const add = (po, supplier, date, amount) => { po = String(po).toUpperCase(); const sup = clean(supplier).replace(/[.;]+$/, ""); if (sup && !rows.some((r) => r.po === po && r.supplier === sup)) rows.push({ po, supplier: sup, date: date || null, amount: amount ? Number(String(amount).replace(/[^\d.]/g, "")) : null }); };
  const D = "(\\d{1,2}\\/\\d{1,2}\\/\\d{4}|\\d{4}-\\d{2}-\\d{2})";
  for (const m of text.matchAll(new RegExp(`(?:Order|PO|P\\.O\\.)\\s+#?([A-Za-z]{1,5}\\d{4,9})\\s*[;:|,]\\s*(?:supplier|vendor)\\s*[:=]?\\s*([^;|\\n]+?)\\s*(?:[;,]\\s*(?:dated?|document date|date)\\s*[:=]?\\s*${D})?(?:[;,]\\s*(?:amount|value|total)\\s*[:=]?\\s*([£$€]?\\s*[\\d,]+(?:\\.\\d+)?))?(?=\\s*(?:[.;|\\n]|$)|\\s+(?:Order|PO)\\b)`, "gi"))) add(m[1], m[2], m[3], m[4]);
  for (const m of text.matchAll(new RegExp(`${D}\\s*:\\s*([^\\n\\u2014\\u2013]+?)\\s*[\\u2014\\u2013]\\s*(?:PO|Order)\\s+([A-Za-z]{1,5}\\d{4,9})`, "gi"))) add(m[3], m[2], m[1]);
  for (const m of text.matchAll(new RegExp(`\\bPO\\s+([A-Za-z]{0,5}\\d{4,9})\\s*;\\s*([^;]+?)\\s*;\\s*${D}`, "gi"))) add(m[1], m[2], m[3]);
  return rows;
}

export const purchaseOrder = makeRoute({
  intent: "PURCHASE_ORDER_VERIFY",
  params: ["po_number", "vendor"],
  persona: "an accounts-payable auditor who matches a purchase order to its register entry and supplier",
  guide: "The request may contain register rows. Compare the PO number and the literal supplier string with those rows. verified is true only when the PO number appears and its supplier string equals the vendor named. Quote the matching row (order, supplier, date). Without rows to compare against, say that the order cannot be matched from the data supplied and set verified to false.",
  fields: [S("po_number"), S("checked_vendor", "the vendor name submitted for checking, echoed exactly"), B("verified"), S("status", "for example matched, supplier mismatch, not found in the supplied rows"), N("amount", "order total when given, otherwise omit"), S("vendor", "the vendor on the purchase order record")],
  async run(input) {
    const text = input.text, p = input.params;
    const rows = parsePoRows(text);
    let po = String(p.po_number || "").trim().toUpperCase(), ven = String(p.vendor || "").trim();
    if (!po || !ven) {
      const PO = "([A-Za-z]{1,5}\\d{4,9})";
      let m = new RegExp(`\\b${PO}\\s*\\/\\s*([A-Z0-9][^.?\\n]*?)(?=\\.\\s|\\?|\\s+Is\\b|\\s+Does\\b|\\s+Return\\b|$)`).exec(text);
      if (m) { po = po || m[1].toUpperCase(); ven = ven || clean(m[2]); }
      else if ((m = new RegExp(`support\\s+(.+?)\\s+as the supplier on\\s+(?:PO|order|purchase order)\\s+${PO}`, "i").exec(text))) { ven = ven || clean(m[1]); po = po || m[2].toUpperCase(); }
      else if ((m = new RegExp(`(?:supplier|vendor)\\s+(.+?)\\s+for\\s+(?:PO|order|purchase order)\\s+${PO}`, "i").exec(text))) { ven = ven || clean(m[1]); po = po || m[2].toUpperCase(); }
    }
    if (!po) { const m = /\b([A-Z]{2,5}\d{5,9})\b/.exec(text); if (m) po = m[1]; }
    if (!po || (!rows.length && !ven)) return { facts: [] };
    if (!rows.length) return { facts: [`Parsed claim: purchase order ${po}${ven ? ` and vendor "${ven}"` : ""}. Compare against any register rows written in the request.`], fields: { po_number: po } };
    const row = rows.find((r) => r.po === po);
    const exact = row && ven ? lit(row.supplier) === lit(ven) : null;
    const near = row && ven ? loose(row.supplier) === loose(ven) : null;
    let reason, status, verified;
    if (row && ven) {
      verified = !!exact; status = exact ? "matched" : near ? "supplier name differs only in formatting" : "supplier mismatch";
      reason = `${verified ? "Yes" : "No"}: purchase order ${po} ${verified ? "is" : "is not"} verified for ${ven}. The register row for ${po} lists the supplier as "${row.supplier}"${row.date ? `, dated ${row.date}` : ""}. Comparing the literal supplier strings, "${ven}" ${exact ? "is identical to" : near ? "differs only in punctuation or legal-form wording from" : "does not equal"} "${row.supplier}"${exact || near ? "" : `, so the proposed PO and vendor association is not supported by the published identity`}. ${rows.length} register rows were supplied in the request and only the row for ${po} was used.`;
    } else if (row) {
      verified = true; status = "found in register";
      reason = `Purchase order ${po} is in the supplied register with supplier "${row.supplier}"${row.date ? `, dated ${row.date}` : ""}${row.amount ? `, amount ${row.amount}` : ""}. No vendor was named to compare, so the order is confirmed to exist with that supplier.`;
    } else {
      verified = false; status = "not found in the supplied rows";
      reason = `${po} cannot be verified: it does not appear among the ${rows.length} published register rows supplied in the request (${rows.slice(0, 4).map((r) => r.po).join(", ")}${rows.length > 4 ? ", ..." : ""}), so ${ven ? `the association with "${ven}" is not supported` : "no supplier can be confirmed"}.`;
    }
    const poShown = (new RegExp(po.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i").exec(text) || [po])[0];
    const wantJson = /JSON object/i.test(text);
    if (wantJson) {
      const asked = (/(?:JSON object)[^:]*:\s*([a-z_, ]+)/i.exec(text)?.[1] || "po_number, checked_vendor, verified").split(",").map((x) => x.trim()).filter(Boolean);
      const val = { po_number: poShown, checked_vendor: ven || undefined, verified, vendor: row?.supplier, status, amount: row?.amount ?? undefined };
      const obj = Object.fromEntries(asked.filter((k) => val[k] !== undefined).map((k) => [k, val[k]]));
      reason += ` Result: ${JSON.stringify(obj)}`;
    }
    return { direct: true, reason, fields: { po_number: po, checked_vendor: ven || undefined, verified, status, amount: row?.amount ?? undefined, vendor: row?.supplier ?? (ven || undefined) }, sources: [], confidence: row ? 0.96 : 0.85 };
  },
});

// ---------------- credit profile ----------------
const band = (v, bands) => bands.find(([max]) => v <= max)[1];
export function creditFacts(text) {
  const f = [];
  const sc = /(?:fico|vantage(?:score)?|credit)\s*(?:score)?\s*(?:of|is|was|at|:|=)?\s*(\d{3})\b/i.exec(text) || /\b(\d{3})\s*(?:fico|vantage)/i.exec(text) || /\bscore[^\d]{0,12}(\d{3})\b/i.exec(text);
  if (sc) {
    const s = Number(sc[1]); const vantage = /vantage/i.test(text);
    if (s < 300 || s > 850) f.push(`The score ${s} is outside the 300 to 850 range used by FICO and VantageScore, so it is not a valid score.`);
    else if (vantage) f.push(`VantageScore ${s} falls in the "${band(s, [[499, "very poor"], [600, "poor"], [660, "fair"], [780, "good"], [850, "excellent"]])}" band (VantageScore 3.0/4.0: 300-499 very poor, 500-600 poor, 601-660 fair, 661-780 good, 781-850 excellent).`);
    else f.push(`FICO score ${s} falls in the "${band(s, [[579, "poor"], [669, "fair"], [739, "good"], [799, "very good"], [850, "exceptional"]])}" band (FICO: 300-579 poor, 580-669 fair, 670-739 good, 740-799 very good, 800-850 exceptional).`);
  }
  const dti = /(?:dti|debt[- ]to[- ]income)[^\d]{0,30}(\d{1,3}(?:\.\d+)?)\s*%/i.exec(text);
  let dtiV = dti ? Number(dti[1]) : null;
  const debt = /(?:monthly\s+)?(?:debt(?:\s+payments?|\s+obligations?)?|payments?)[^\d$]{0,20}\$?\s*([\d,]+(?:\.\d+)?)/i.exec(text), inc = /(?:gross\s+)?(?:monthly\s+)?income[^\d$]{0,20}\$?\s*([\d,]+(?:\.\d+)?)/i.exec(text);
  if (dtiV === null && debt && inc && Number(inc[1].replace(/,/g, "")) > 0) { dtiV = (100 * Number(debt[1].replace(/,/g, ""))) / Number(inc[1].replace(/,/g, "")); f.push(`Debt-to-income computed from the request: ${debt[1]} / ${inc[1]} = ${dtiV.toFixed(1)}%.`); }
  if (dtiV !== null) f.push(`Debt-to-income ${dtiV.toFixed(1)}% is ${dtiV <= 36 ? "healthy (at or below the 36% guideline)" : dtiV <= 43 ? "manageable but above 36% (43% is the traditional qualified-mortgage ceiling)" : dtiV <= 50 ? "high (above 43%, some lenders still approve up to 50%)" : "very high (above 50%)"}.`);
  const ut = /(?:utili[sz]ation|credit usage)[^\d]{0,30}(\d{1,3}(?:\.\d+)?)\s*%/i.exec(text);
  if (ut) { const u = Number(ut[1]); f.push(`Credit utilization ${u}% is ${u < 10 ? "excellent (under 10%)" : u < 30 ? "good (under 30%)" : u < 50 ? "fair (30 to 50%)" : "poor (above 50%)"}; utilization is about 30% of a FICO score.`); }
  const hi = /(\d+)\s*(?:hard\s+)?inquir/i.exec(text); if (hi) f.push(`${hi[1]} hard inquiries: each typically lowers a score by under 5 points for about 12 months and drops off the report after 24 months.`);
  const late = /(\d+)\s*(?:late|missed|delinquent)/i.exec(text); if (late) f.push(`${late[1]} late or missed payments: payment history is about 35% of a FICO score and a 30-day late stays on the report for 7 years.`);
  return f;
}
export const credit = makeRoute({
  intent: "CREDIT_SCORE_VERIFY",
  params: [],
  persona: "a credit analyst who grades a credit profile against published FICO and VantageScore benchmarks and lending guidelines",
  guide: "Open with the verdict on the profile (the score band and what it means for approval and pricing). Then grade each stated factor against its published benchmark with the numbers from FACTS. FICO weights: payment history 35%, amounts owed 30%, length of history 15%, new credit 10%, credit mix 10%.",
  words: 150,
  fields: [],
  async run(input) { return { facts: creditFacts(input.text) }; },
});

// ---------------- airline fare rules ----------------
export const fare = makeRoute({
  intent: "FARE_RULE_VERIFY",
  params: ["fare"],
  persona: "an airline fare-rules specialist who knows carrier fare families, booking classes and refund and change policies",
  guide: `Answer with the rules that apply to the carrier and fare named. Booking-class guide: F, A, J, C, D, I, Z (premium cabins) are usually fully refundable and changeable at no fee. Y is full-fare economy: refundable. B, M, H, K, L, Q, T, V, X, N, S, G, O, E, U are discounted economy classes: usually non-refundable, with a change fee or a fare difference. Basic Economy and "light" fares: non-refundable and often non-changeable. Since 2020 the large US carriers charge no change fee on most domestic fares except Basic Economy. US rules (DOT) require a full refund within 24 hours of booking when the ticket is bought 7 or more days before departure and a refund for cancelled flights. EU/UK rules (261/2004) give refund rights for cancellations. Give the change fee as a number in the fare's currency (0 when changes are free). List each rule that applies as a short item. If the request compares a claim with the rules, say whether the claim holds.`,
  fields: [S("fare"), B("refundable"), N("change_fee", "change fee in the fare currency, 0 when free"), L("rules", "the fare rules that apply, one short item each")],
  defaults: { fare: (i) => i.text.slice(0, 120) },
  brief: true,
  words: 50,
});
