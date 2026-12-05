// MINING_HASHPRICE_VERIFY_GENERAL: Bitcoin hashprice from the figures in the question. When only a block height is given it reads the chain.
import { getJson, cached, readInput, ok, abstain, usd, fmtInt, fmtNum, sig } from "./util.mjs";
import { compose, composed } from "./compose.mjs";

const BLOCKS_PER_DAY = 144;
const HALVINGS = [["2012-11-28", 25], ["2016-07-09", 12.5], ["2020-05-11", 6.25], ["2024-04-20", 3.125], ["2028-04-17", 1.5625], ["2032-04-17", 0.78125]];

export function subsidyAtHeight(h) { return h < 0 ? 0 : 50 / Math.pow(2, Math.floor(h / 210000)); }
export function subsidyAtDate(iso) {
  let s = 50;
  for (const [d, v] of HALVINGS) if (iso >= d) s = v;
  return s;
}

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
export function parseDate(text) {
  let m = /\b(20\d{2}|19\d{2})-(\d{2})-(\d{2})\b/.exec(text);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/i.exec(text);
  if (m) return `${m[3]}-${String(MONTHS[m[1].toLowerCase()]).padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  m = /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?\s+(\d{4})\b/i.exec(text);
  if (m) return `${m[3]}-${String(MONTHS[m[2].toLowerCase()]).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return null;
}

const UNIT_EH = { zh: 1000, eh: 1, ph: 1e-3, th: 1e-6, gh: 1e-9 };
export function parseHashrates(text) {
  const out = [];
  const re = /([\d][\d,]*(?:\.\d+)?)\s*(zh|eh|ph|th|gh)\s*\/?\s*s\b/gi;
  let m;
  while ((m = re.exec(text))) {
    const value = Number(m[1].replace(/,/g, ""));
    if (!isFinite(value)) continue;
    out.push({ value, unit: m[2].toLowerCase(), eh: value * UNIT_EH[m[2].toLowerCase()], index: m.index, end: re.lastIndex });
  }
  return out;
}

export function parsePrice(text) {
  const cands = [];
  const re = /\$\s*([\d][\d,]*(?:\.\d+)?)\s*(k\b|thousand\b)?/gi;
  let m;
  while ((m = re.exec(text))) {
    let v = Number(m[1].replace(/,/g, ""));
    if (m[2]) v *= 1000;
    cands.push({ v, index: m.index });
  }
  const btc = /(?:btc|bitcoin)[^\d$\n]{0,24}?\$?\s*([\d][\d,]*(?:\.\d+)?)\s*(k\b)?/gi;
  while ((m = btc.exec(text))) {
    let v = Number(m[1].replace(/,/g, ""));
    if (m[2]) v *= 1000;
    if (v >= 100) cands.push({ v, index: m.index, near: true });
  }
  if (!cands.length) return null;
  const near = cands.find((c) => c.near);
  if (near) return near.v;
  const big = cands.filter((c) => c.v >= 1000);
  return (big[0] || cands[0]).v;
}

export function parseFees(text) {
  const m = /fees?[^.\n]{0,40}?([\d][\d,]*(?:\.\d+)?)\s*btc/i.exec(text) || /([\d][\d,]*(?:\.\d+)?)\s*btc\s+(?:in\s+)?(?:transaction\s+)?fees/i.exec(text);
  return m ? Number(m[1].replace(/,/g, "")) : 0;
}

export function parseHeight(text) {
  const m = /\bblock(?:\s+height)?\s*(?:#|number|no\.?)?\s*:?\s*([\d][\d,]{2,10})\b/i.exec(text) || /\bheight\s*(?:#|of)?\s*([\d][\d,]{2,10})\b/i.exec(text);
  if (!m) return null;
  const h = Number(m[1].replace(/,/g, ""));
  return h >= 0 && h < 1e8 ? h : null;
}

export function parseQuestion(text) {
  const rates = parseHashrates(text);
  let network = null, miner = null;
  for (const r of rates) {
    const around = text.slice(Math.max(0, r.index - 40), Math.min(text.length, r.end + 40)).toLowerCase();
    if (/\b(miner|rig|asic|machine|fleet|farm|rented|owns|operate|my)\b/.test(text.slice(r.end, r.end + 30).toLowerCase()) && !/network|total|hashrate of|global/.test(around)) { if (!miner) miner = r; continue; }
    if (!network && (r.unit === "eh" || r.unit === "zh" || /network|total|global|hashrate/.test(around))) network = r;
    else if (!miner && network) miner = r;
    else if (!network) network = r;
  }
  if (!network && rates.length) network = rates[0];
  if (miner === network) miner = null;
  return { date: parseDate(text), height: parseHeight(text), networkEh: network ? network.eh : null, minerEh: miner ? miner.eh : null, price: parsePrice(text), fees: parseFees(text), subsidyOnly: /subsidy[- ]only|subsidy alone|block subsidy|without fees|excluding fees|no fees/i.test(text), wantsDaily: /\b(earn|make|revenue|income|per day for|a day|daily)\b/i.test(text) && /\bminer|rig|asic|machine\b/i.test(text), wantsSats: /sats?|satoshi/i.test(text) };
}

export function compute({ subsidy, fees = 0, networkEh, price }) {
  const perDayBtc = (subsidy + fees) * BLOCKS_PER_DAY;
  const out = { subsidy_btc: subsidy, fees_btc: fees, btc_per_day: perDayBtc };
  out.hashprice_sats_per_ph_day = (perDayBtc * 1e8) / (networkEh * 1e3);
  if (price) {
    out.hashprice_usd_per_th_day = (perDayBtc * price) / (networkEh * 1e6);
    out.hashprice_usd_per_ph_day = out.hashprice_usd_per_th_day * 1000;
  }
  return out;
}

async function blockInfo(height) {
  const hash = await cached(`bh:${height}`, 3600e3, async () => {
    const res = await fetch(`https://mempool.space/api/block-height/${height}`, { headers: { "user-agent": "telegraph-answers/1.0" }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw Object.assign(new Error("block_not_found"), { status: res.status });
    return (await res.text()).trim();
  });
  const blk = await cached(`b:${hash}`, 3600e3, () => getJson(`https://mempool.space/api/v1/block/${hash}`, { timeout: 8000 }));
  return { hash, blk };
}
async function btcPriceAt(ts) {
  const d = await getJson(`https://coins.llama.fi/prices/historical/${ts}/coingecko:bitcoin`, { timeout: 8000 });
  return d?.coins?.["coingecko:bitcoin"]?.price ?? null;
}

function lines(c, kind, q) {
  const pr = c.hashprice_usd_per_th_day;
  const parts = [];
  if (kind === "daily") {
    const per = q.minerEh * 1e6; // TH/s
    const day = pr * per;
    return { answer: `About ${usd(day, 2)} per day (${fmtNum(per, per % 1 ? 2 : 0)} x ${usd(pr, 4)}/TH/s).`, day };
  }
  if (kind === "sats") return { answer: `About ${fmtInt(c.hashprice_sats_per_ph_day)} sats per PH/s per day${c.hashprice_usd_per_ph_day ? ` (about ${usd(c.hashprice_usd_per_ph_day, 2)} per PH/s per day)` : ""}.` };
  parts.push(`About ${usd(pr, 4)} per TH/s per day.`);
  return { answer: parts.join(" ") };
}

export async function handle(url, ctx = {}) {
  const { question, params } = readInput(url.searchParams);
  const text = question || "";
  const q = parseQuestion(text);
  if (params.block_height && !q.height) { const h = Number(String(params.block_height).replace(/[^\d]/g, "")); if (h >= 0) q.height = h; }
  if (params.hashrate_eh_s && !q.networkEh) q.networkEh = Number(params.hashrate_eh_s);
  if (params.btc_price_usd && !q.price) q.price = Number(params.btc_price_usd);
  if (params.date && !q.date) q.date = parseDate(String(params.date));

  let source = "figures given in the question";
  let { networkEh, price } = q;
  let height = q.height;
  let subsidy, feesBtc = q.fees || 0, implied = false, blockTime = null;

  if (height != null) subsidy = subsidyAtHeight(height);
  else if (q.date) subsidy = subsidyAtDate(q.date);
  else subsidy = subsidyAtDate(new Date().toISOString().slice(0, 10));

  const hasFigures = !!(q.networkEh && (q.price || q.height != null));
  if (!networkEh && q.height == null && !/\b(current|latest|now|today|right now)\b/i.test(text)) {
    // A conceptual hashprice question: give the model the live figures and the formula.
    const facts = ["Hashprice = block reward in BTC x 144 blocks per day x BTC price / network hashrate. In sats per PH/s per day it is block reward x 144 x 1e8 / hashrate in PH/s.", "Block subsidy is 3.125 BTC since the April 2024 halving, and it halves again near April 2028."];
    try {
      const tip = Number(await cached("tip", 60e3, async () => (await (await fetch("https://mempool.space/api/blocks/tip/height", { signal: AbortSignal.timeout(8000) })).text()).trim()));
      const { blk } = await blockInfo(tip);
      const eh = (blk.difficulty * 2 ** 32) / 600 / 1e18;
      let px = null; try { px = await btcPriceAt(blk.timestamp); } catch { /* the sats figures do not need a price */ }
      const sats = (3.125 * 144 * 1e8) / (eh * 1e3);
      facts.push(`Latest block ${tip}: difficulty-implied hashrate ${sig(eh, 4)} EH/s, subsidy-only hashprice ${fmtInt(sats)} sats per PH/s per day${px ? `, BTC price about ${usd(px, 0)}, so ${usd(sats * px / 1e8, 2)} per PH/s per day (${usd(sats * px / 1e11, 4)} per TH/s per day)` : ""}.`);
      const pct = /([\d.]+)\s*%/.exec(text);
      if (pct) { const d = Number(pct[1]) / 100; facts.push(`If hashrate falls by ${pct[1]}% with reward and price unchanged, hashprice rises by a factor of 1/(1-${d}) = ${sig(1 / (1 - d), 4)}, a change of ${sig((1 / (1 - d) - 1) * 100, 4)}%. If hashrate rises by ${pct[1]}%, hashprice falls by a factor of 1/(1+${d}) = ${sig(1 / (1 + d), 4)}, a change of ${sig((1 / (1 + d) - 1) * 100, 4)}%.`); }
    } catch { /* the formula alone still answers */ }
    const t = await compose({ domain: "Bitcoin mining economics, hashprice, difficulty and miner revenue", question: text, facts, ctx });
    if (t) return composed(t, { source: "hashprice formula, live chain figures and a language model" });
  }
  if (!networkEh) {
    // Only a block height (or nothing) was given: read the chain.
    try {
      if (height == null) height = Number(await cached("tip", 60e3, async () => (await (await fetch("https://mempool.space/api/blocks/tip/height", { signal: AbortSignal.timeout(8000) })).text()).trim()));
      const { hash, blk } = await blockInfo(height);
      networkEh = (blk.difficulty * 2 ** 32) / 600 / 1e18;
      implied = true; blockTime = blk.timestamp;
      subsidy = subsidyAtHeight(height);
      if (!q.subsidyOnly && !q.fees && blk.extras?.totalFees != null) feesBtc = blk.extras.totalFees / 1e8;
      if (!price) { try { price = await btcPriceAt(blk.timestamp); } catch { /* sats figure does not need the price */ } }
      source = `mempool.space block ${height} (${hash.slice(0, 12)}...) difficulty ${fmtNum(blk.difficulty, 0)}`;
    } catch (e) {
      return abstain("The question gives no hashrate and the chain read for the block height failed.", "chain_read_failed", { http_status_original: e.status || 0 });
    }
  }
  if (!networkEh || !(networkEh > 0)) return abstain("No network hashrate could be read from the question.", "no_hashrate");

  const c = compute({ subsidy, fees: feesBtc, networkEh, price });
  // The unit the question asks for. A unit named after "not" is excluded ("in satoshis, not BTC or dollars").
  const neg = /\bnot\b[^.?!]{0,30}\b(usd|dollars?|\$)\b/i.test(text);
  const askSats = /\b(in|as)\s+(sats|satoshis?)\b|\bsats?\s+per\b|\bsatoshis?\s+per\b|number in sat/i.test(text);
  const askUsd = !neg && /\b(in|as)\s+(usd|dollars?)\b|usd\s*\/\s*th|\$\s*\/\s*th|per th\/s per day/i.test(text);
  let kind = "usd_th";
  if (q.minerEh && price && q.wantsDaily) kind = "daily";
  else if (askSats || (neg && !askUsd)) kind = "sats";
  else if (askUsd) kind = "usd_th";
  else if (!price || (implied && !/usd|\$|dollar/i.test(text))) kind = "sats";
  if (kind === "sats" && !c.hashprice_sats_per_ph_day) return abstain("Hashprice needs a hashrate.", "no_hashrate");
  if (kind !== "sats" && !price) kind = "sats";
  let { answer, day } = lines(c, kind, q);
  if (!implied && price) answer = answer.replace(/\.$/, "") + `: ${sig(subsidy + feesBtc, 6)} BTC x ${BLOCKS_PER_DAY} blocks x ${usd(price, 0)} / ${sig(networkEh, 5)} EH/s.`;

  const basis = `${q.subsidyOnly || !feesBtc ? "subsidy-only" : "subsidy plus fees"} reward of ${sig(subsidy + feesBtc, 6)} BTC per block, ${BLOCKS_PER_DAY} blocks per day, network hashrate ${sig(networkEh, 5)} EH/s${implied ? " (implied by the block difficulty)" : ""}`;
  const detail = [
    price ? `${usd(c.hashprice_usd_per_th_day, 4)} per TH/s per day (${usd(c.hashprice_usd_per_ph_day, 2)} per PH/s per day) at BTC ${usd(price, 0)}` : null,
    `${fmtInt(c.hashprice_sats_per_ph_day)} sats per PH/s per day`,
  ].filter(Boolean).join("; ");
  return ok({
    answer,
    summary: `${answer} Hashprice = block reward x ${BLOCKS_PER_DAY} blocks per day x BTC price / network hashrate. Basis: ${basis}. ${detail}.`,
    confidence: implied ? 0.8 : 0.95,
    source,
    block_height: height ?? null,
    hashrate_eh_s: networkEh,
    hashprice_sats_per_ph_day: Math.round(c.hashprice_sats_per_ph_day * 1e6) / 1e6,
    hashprice_usd_per_ph_day: c.hashprice_usd_per_ph_day ?? null,
    hashprice_usd_per_th_day: c.hashprice_usd_per_th_day ?? null,
    daily_usd_for_miner: day ?? null,
    block_reward_btc: subsidy + feesBtc,
    btc_price_usd: price ?? null,
  });
}
