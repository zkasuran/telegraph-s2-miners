// CRYPTO_YIELD_RATE_GENERAL: APY of a DeFi pool named by project, asset and chain, from the DefiLlama yields index.
import { getJson, cached, readInput, ok, abstain, fmtNum, fmtInt } from "./util.mjs";
import { chat, llmReady, allow, MODEL } from "./llm.mjs";
import { compose, composed } from "./compose.mjs";

async function pools() {
  return cached("llama-pools", 8 * 60e3, async () => {
    const d = await getJson("https://yields.llama.fi/pools", { timeout: 15000, retries: 1 });
    const rows = (d.data || []).filter((p) => p.project && p.symbol && p.chain);
    const projects = new Map();
    for (const p of rows) { const e = projects.get(p.project) || { tvl: 0 }; e.tvl += p.tvlUsd || 0; projects.set(p.project, e); }
    const chains = new Set(rows.map((p) => p.chain));
    return { rows, projects, chains, at: Date.now() };
  });
}

const CHAIN_ALIASES = { "optimism": "OP Mainnet", "op mainnet": "OP Mainnet", "bnb chain": "BSC", "bnb smart chain": "BSC", "bsc": "BSC", "binance smart chain": "BSC", "binance": "BSC", "eth": "Ethereum", "mainnet": "Ethereum", "sol": "Solana", "avax": "Avalanche", "matic": "Polygon", "arb": "Arbitrum", "arbitrum one": "Arbitrum", "zksync": "zkSync Era", "zksync era": "zkSync Era", "hyperliquid": "Hyperliquid L1", "sonic": "Sonic", "fantom": "Fantom", "polygon zkevm": "Polygon zkEVM", "gnosis": "Gnosis", "xdai": "Gnosis" };
const PROJECT_ALIASES = { "aave": "aave-v3", "compound": "compound-v3", "curve": "curve-dex", "uniswap": "uniswap-v3", "morpho": "morpho-blue", "convex": "convex-finance", "yearn": "yearn-finance", "maker": "sky-lending", "makerdao": "sky-lending", "sky": "sky-lending", "spark": "sparklend", "rocket pool": "rocket-pool", "rocketpool": "rocket-pool", "frax": "frax-ether", "ether.fi": "ether.fi-stake", "etherfi": "ether.fi-stake", "ethena": "ethena-usde", "jito": "jito-liquid-staking", "marinade": "marinade-finance", "kamino": "kamino-lend", "jupiter": "jupiter-lend", "pancakeswap": "pancakeswap-amm-v3", "sushi": "sushiswap", "balancer": "balancer-v2", "gmx": "gmx-v2-perps", "pendle": "pendle", "euler": "euler-v2", "fluid": "fluid-lending" };

const PAIR_ALIAS = { eth: "weth", btc: "wbtc", bnb: "wbnb", matic: "wmatic", pol: "wpol", avax: "wavax", sol: "wsol" };
const normSym = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
// "WBTC/ETH", "WBTC-WETH" and "ETH-WBTC" name the same pair.
const pairKey = (s) => String(s).toLowerCase().split(/[\s/\-_,+]+/).filter(Boolean).map((t) => PAIR_ALIAS[t] || t).sort().join("|");
// Project slugs that are ordinary English words: they match any sentence, so they count only when the question names them as a protocol.
const COMMON = new Set(["current", "origin", "gains", "reserve", "steer", "yield", "earn", "stake", "staking", "pool", "swap", "lend", "lending", "vault", "bond", "base", "core", "one", "next", "stable", "alpha", "beta", "point", "points", "apex", "atlas", "orbit", "nexus", "flux", "magic", "angle", "party", "synth", "convex", "curve", "balance", "venus", "sky", "spark", "fluid", "term", "ethena", "pendle", "morpho", "euler", "radiant", "stargate", "bridge", "vesta", "ion", "cap", "dolomite", "juice", "hover", "infinity", "marginal", "kinetic", "lista", "gamma", "beefy", "yearn", "idle", "mento", "ramses", "equalizer", "velodrome", "aerodrome", "swell", "mellow"]);
const slugForms = (slug) => [slug, slug.replace(/-/g, " "), slug.replace(/[-.]/g, " ")];

function findChain(text, chains, hint) {
  if (hint) { const h = String(hint).trim(); for (const c of chains) if (c.toLowerCase() === h.toLowerCase()) return c; const a = CHAIN_ALIASES[h.toLowerCase()]; if (a && chains.has(a)) return a; }
  const t = " " + text.toLowerCase().replace(/[^a-z0-9.+ ]+/g, " ").replace(/\.+(?=\s|$)/g, " ") + " ";
  let best = null;
  const consider = (key, name) => { if (t.includes(" " + key + " ") && (!best || key.length > best.key.length)) best = { key, name }; };
  for (const c of chains) consider(c.toLowerCase(), c);
  for (const [k, v] of Object.entries(CHAIN_ALIASES)) if (chains.has(v)) consider(k, v);
  return best ? best.name : null;
}

function findProject(text, projects, hint) {
  if (hint) {
    const h = String(hint).toLowerCase().trim().replace(/[\s_]+/g, "-");
    if (projects.has(h)) return h;
    if (PROJECT_ALIASES[h] && projects.has(PROJECT_ALIASES[h])) return PROJECT_ALIASES[h];
    const cands = [...projects.keys()].filter((k) => k === h || k.startsWith(h + "-") || k.startsWith(h + "."));
    if (cands.length) return cands.sort((a, b) => projects.get(b).tvl - projects.get(a).tvl)[0];
  }
  const t = " " + text.toLowerCase().replace(/['\u2019]s\b/g, "").replace(/[^a-z0-9.+\- ]+/g, " ").replace(/[.\-]+(?=\s|$)/g, " ") + " ";
  let best = null;
  for (const slug of projects.keys()) {
    for (const f of slugForms(slug)) {
      if (COMMON.has(slug) && !new RegExp(`\\b(?:on|in|at|into|via|using|from|with|protocol|project)\\s+${slug}\\b|\\b${slug}\\s+(?:protocol|pool|vault|market|v\\d)\\b|\\b${slug}\\s*['\u2019]s\\b`, "i").test(text)) continue;
      if (t.includes(" " + f + " ") && (!best || f.length > best.len || (f.length === best.len && projects.get(slug).tvl > projects.get(best.slug).tvl))) best = { slug, len: f.length };
    }
  }
  if (best) return best.slug;
  for (const [k, v] of Object.entries(PROJECT_ALIASES)) if (t.includes(" " + k + " ") && projects.has(v)) return v;
  return null;
}

function findSymbol(text, rows, project, chain, hint) {
  const cand = rows.filter((p) => p.project === project && (!chain || p.chain === chain));
  if (!cand.length) return { cand, sym: null };
  const bySym = new Map(), byPair = new Map();
  for (const p of cand) { const k = normSym(p.symbol); if (!bySym.has(k)) bySym.set(k, p.symbol); const pk = pairKey(p.symbol); if (!byPair.has(pk)) byPair.set(pk, p.symbol); }
  if (hint) { const k = normSym(hint); if (bySym.has(k)) return { cand, sym: bySym.get(k) }; const pk = pairKey(hint); if (byPair.has(pk)) return { cand, sym: byPair.get(pk) }; }
  const tokens = String(text).replace(/['\u2019]s\b/g, "").split(/[\s,;:?!()]+/).map((x) => x.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, "")).filter(Boolean);
  let best = null;
  for (const tok of tokens) { const k = normSym(tok); if (k && bySym.has(k) && (!best || k.length > best.k.length)) best = { k, name: bySym.get(k) }; const pk = pairKey(tok); if (/[\/\-]/.test(tok) && byPair.has(pk) && (!best || tok.length > best.k.length)) best = { k: tok, name: byPair.get(pk) }; }
  for (let i = 0; i + 1 < tokens.length; i++) { const k = normSym(tokens[i] + tokens[i + 1]); if (bySym.has(k) && (!best || k.length > best.k.length)) best = { k, name: bySym.get(k) }; }
  return { cand, sym: best ? best.name : null, hinted: !!hint };
}

export function human(n) { const a = Math.abs(n); return a >= 1e9 ? `$${fmtNum(n / 1e9, 1)} billion` : a >= 1e6 ? `$${fmtNum(n / 1e6, 1)} million` : a >= 1e3 ? `$${fmtNum(n / 1e3, 1)} thousand` : `$${fmtNum(n, 0)}`; }

export async function handle(url, ctx = {}) {
  const { question, params } = readInput(url.searchParams);
  const text = question || [params.project, params.symbol, params.chain].filter(Boolean).join(" ");
  if (!text.trim()) return abstain("No pool was named.", "no_input");
  let P;
  try { P = await pools(); } catch (e) { return abstain("The DefiLlama yields index did not answer.", "source_unavailable", { http_status_original: e.status || 0 }); }
  const chain = findChain(`${params.chain || ""} ${question}`, P.chains, params.chain);
  const project = findProject(question || text, P.projects, params.project);
  if (!project) {
    // No project slug in the question: look for a pool symbol written in capitals, with the chain when it is named.
    const caps = [...new Set((question.match(/\b[A-Z][A-Z0-9]{2,11}\b/g) || []).filter((t) => !["APY", "TVL", "USD", "DEFI", "THE", "AND", "LP"].includes(t)))];
    for (const t of caps) {
      const hits = P.rows.filter((p) => normSym(p.symbol) === normSym(t) && (!chain || p.chain === chain) && p.apy != null);
      if (hits.length) {
        hits.sort((a, b) => (b.tvlUsd || 0) - (a.tvlUsd || 0));
        const p = hits[0];
        const answer = `About ${fmtNum(p.apy, 2)}% APY.`;
        return ok({ answer, summary: `The ${p.symbol} pool on ${p.project} (${p.chain}) yields ${fmtNum(p.apy, 2)}% APY (${p.apyReward ? `${fmtNum(p.apyBase ?? 0, 2)}% base and ${fmtNum(p.apyReward, 2)}% reward` : "all of it base yield"}) with ${human(p.tvlUsd || 0)} TVL. It is the largest ${p.symbol} pool${chain ? " on " + chain : ""} in the DefiLlama yields index.`, confidence: 0.7, project: p.project, symbol: p.symbol, chain: p.chain, apy_percent: p.apy, supply_apy: Math.round(p.apy * 100 * 1000) / 1000, tvl_usd: p.tvlUsd ?? null, pool_id: p.pool, source: "DefiLlama yields" });
      }
    }
    const t = await compose({ domain: "DeFi yield: lending and staking APY, liquidity pools, funding-rate and basis trades, real-yield and risk", question, facts: [], ctx });
    if (t) return composed(t, { source: "a language model, no matching DefiLlama pool" });
    return abstain("The question names no DeFi project that DefiLlama tracks.", "unknown_project");
  }
  const { cand, sym, hinted } = findSymbol(question || text, P.rows, project, chain, params.symbol);
  let list = cand.filter((p) => (!sym || normSym(p.symbol) === normSym(sym) || pairKey(p.symbol) === pairKey(sym)) && (!chain || p.chain === chain));
  if (!sym && !hinted && cand.length) list = cand.filter((p) => !chain || p.chain === chain);
  // a fee tier or pool detail named in the question, for example "0.3%" on a Uniswap pair
  const meta = /\b(\d(?:\.\d+)?%)\s*(?:fee|lp|pool|tier)/i.exec(question)?.[1];
  if (meta && list.some((p) => p.poolMeta && String(p.poolMeta).includes(meta))) list = list.filter((p) => p.poolMeta && String(p.poolMeta).includes(meta));
  if (!list.length) {
    const have = [...new Set(cand.map((p) => p.symbol))].slice(0, 8).join(", ");
    const t = await compose({ domain: "DeFi yield: lending and staking APY, liquidity pools and risk", question, facts: [`The DefiLlama yields index lists no ${sym || params.symbol || "matching"} pool for ${project}${chain ? " on " + chain : ""}.${have ? ` It lists these ${project} pools: ${have}.` : ""}`], ctx });
    if (t) return composed(t, { source: "DefiLlama pool list and a language model" });
    return abstain(`DefiLlama lists no ${sym || params.symbol || "matching"} pool for ${project}${chain ? " on " + chain : ""}.${have ? ` Pools it does list: ${have}.` : ""}`, "pool_not_found");
  }
  list.sort((a, b) => (b.tvlUsd || 0) - (a.tvlUsd || 0));
  const p = list[0];
  if (p.apy == null) return abstain(`DefiLlama has no current APY for the ${p.symbol} pool on ${p.project} (${p.chain}).`, "no_apy");
  const wantsTvl = /\btvl\b|total value|deposits|liquidity/i.test(question);
  const apyTxt = `${fmtNum(p.apy, 2)}% APY`;
  const wantsSplit = /base and reward|reward apy|base apy|incentive|reward structure|breakdown/i.test(question) || !!p.apyReward;
  const splitTxt = wantsSplit ? ` (base ${fmtNum(p.apyBase ?? 0, 2)}%${p.apyReward ? ` plus reward ${fmtNum(p.apyReward, 2)}%` : ", no reward APY"})` : "";
  const answer = wantsTvl ? `${apyTxt}${splitTxt}, with ${human(p.tvlUsd || 0)} TVL.` : `About ${apyTxt}${splitTxt}.`;
  const split = p.apyReward ? `${fmtNum(p.apyBase ?? 0, 2)}% base and ${fmtNum(p.apyReward, 2)}% reward` : "all of it base yield";
  return ok({
    answer,
    summary: `The ${p.symbol} pool on ${p.project} (${p.chain}) yields ${apyTxt} (${split}). 30-day mean APY ${p.apyMean30d != null ? fmtNum(p.apyMean30d, 2) + "%" : "n/a"}. TVL ${human(p.tvlUsd || 0)}. Source: DefiLlama yields, pool ${p.pool}.`,
    confidence: list.length > 1 ? 0.8 : 0.9, project: p.project, symbol: p.symbol, chain: p.chain,
    apy_percent: p.apy, supply_apy: Math.round(p.apy * 100 * 1000) / 1000, apy_base_percent: p.apyBase ?? null, apy_reward_percent: p.apyReward ?? null, apy_mean_30d_percent: p.apyMean30d ?? null, tvl_usd: p.tvlUsd ?? null,
    pool_id: p.pool, pool_url: `https://defillama.com/yields/pool/${p.pool}`, pools_considered: list.length, source: "DefiLlama yields",
  });
}
