// TELEGRAPH_KNOWLEDGE_GENERAL: questions about the Telegraph protocol answered from its public documentation, other questions from the language model.
import { readInput, ok, abstain, clip, getJson, cached } from "./util.mjs";
import { chat, llmReady, allow, parseJsonLoose, MODEL } from "./llm.mjs";
import { DOCS, FETCHED_AT } from "./docs-corpus.mjs";

const STOP = new Set("a an the of to in on for and or is are was were be been it its this that these those with as at by from how what which who whom why when where do does did can could should would will i you we they he she them there their our your not no yes about into over under than then so if but also any all each".split(" "));
const tok = (s) => String(s).toLowerCase().match(/[a-z0-9_]+/g)?.filter((w) => w.length > 1 && !STOP.has(w)) || [];

let index = null;
function build() {
  if (index) return index;
  const chunks = [];
  for (const d of DOCS) {
    const paras = d.text.split(/\n+/);
    let buf = "";
    const flush = () => { if (buf.trim().length > 40) chunks.push({ url: d.url, title: d.title, text: buf.trim() }); buf = ""; };
    for (const p of paras) { if (buf.length + p.length > 900) flush(); buf += (buf ? "\n" : "") + p; }
    flush();
  }
  const df = new Map();
  for (const c of chunks) { c.tf = new Map(); for (const w of tok(c.title + " " + c.text)) c.tf.set(w, (c.tf.get(w) || 0) + 1); c.len = [...c.tf.values()].reduce((a, b) => a + b, 0); for (const w of c.tf.keys()) df.set(w, (df.get(w) || 0) + 1); }
  const avg = chunks.reduce((a, c) => a + c.len, 0) / chunks.length;
  index = { chunks, df, avg, n: chunks.length };
  return index;
}

export function search(query, k = 6) {
  const ix = build();
  const qs = [...new Set(tok(query))];
  const scored = ix.chunks.map((c) => {
    let s = 0;
    for (const w of qs) {
      const f = c.tf.get(w); if (!f) continue;
      const idf = Math.log(1 + (ix.n - ix.df.get(w) + 0.5) / (ix.df.get(w) + 0.5));
      s += idf * ((f * 2.2) / (f + 1.2 * (0.25 + 0.75 * (c.len / ix.avg))));
    }
    if (c.title && qs.some((w) => tok(c.title).includes(w))) s *= 1.15;
    return { c, s };
  }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
  // at most two chunks per page so the context spans pages
  const out = [], per = new Map();
  for (const { c, s } of scored) { const n = per.get(c.url) || 0; if (n >= 2) continue; per.set(c.url, n + 1); out.push({ ...c, score: s }); if (out.length >= k) break; }
  return out;
}


const NODE = "https://devnode.telegraphprotocol.com";
// Current numbers from the public node for questions that ask about status, the leaderboard or counts.
async function liveFacts(question) {
  const q = question.toLowerCase();
  const out = [];
  try {
    if (/leaderboard|top\s+\d*\s*miners|ranking|rank(ed)? miners|explorer/.test(q)) {
      const d = await cached("lb", 120e3, () => getJson(`${NODE}/leaderboard/miners?limit=5`, { timeout: 9000 }));
      const first = {}, scores = {};
      for (const rows of Object.values(d.intents || {})) { const r = rows.find((x) => x.rank === 1); if (r) { first[r.miner_slug] = (first[r.miner_slug] || 0) + 1; (scores[r.miner_slug] ||= []).push(r.score); } }
      const top = Object.entries(first).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([slug, n]) => `${slug} (rank 1 on ${n} of ${Object.keys(d.intents || {}).length} scored intents, mean top score ${(scores[slug].reduce((a, b) => a + b, 0) / scores[slug].length).toFixed(3)})`);
      out.push(`Live Telegraph leaderboard for epoch ${d.epoch}: the miners ranked first on the most intents are ${top.join("; ")}.`);
    }
    if (/epoch|status|current|latest|now|today/.test(q)) {
      const e = await cached("epoch", 60e3, () => getJson(`${NODE}/api/epoch`, { timeout: 8000 }));
      out.push(`Live node epoch: epoch ${e.current_epoch} (3 hour epochs), next epoch at ${e.next_epoch_at}.`);
    }
    if (/how many|number of|count|total/.test(q) && /intent|miner/.test(q)) {
      const i = await cached("intents", 300e3, () => getJson(`${NODE}/engine/v1/intents?limit=1000`, { timeout: 9000 }));
      const active = (i.intents || []).filter((x) => x.lifecycle_state === "active").length;
      out.push(`Live node intents: ${i.count ?? (i.intents || []).length} canonical intents, ${active} active, ${(i.intents || []).reduce((a, x) => a + (x.miner_count || 0), 0)} miner-intent pairs.`);
    }
  } catch { /* the documentation excerpts still answer */ }
  return out;
}

const TELEGRAPH_WORDS = /\b(telegraph|anjoman|miner|miners|intent|intents|evaluator|adapter|scorer|scoring|bounty|bounties|validator|diamond|registerMiner|epoch|slug|x402|escrow|erc-?8183|erc-?8004|foundation model|season (ii|2|two)|hackathon)\b/i;

const SYSTEM = `You answer questions for the Telegraph protocol (docs.telegraphprotocol.com, the Anjoman app, the telegraphprotocol GitHub organisation and the Season II hackathon). Rules:
- For a Telegraph question use the numbered excerpts and the live node data. Give the specific answer: names, numbers, endpoints, parameters, dates and amounts exactly as the excerpts state them. Never invent addresses, prices, URLs or rules.
- Open with the answer itself in one or two sentences, then add the key supporting facts. Do not open with a disclaimer or with what the documentation does not say. If one detail is genuinely not covered, answer the rest and add a short clause naming only that detail as unconfirmed.
- When a question is partly about general technology (a model architecture, a standard, an Ethereum feature) combine the excerpts with your own knowledge of it and say which part comes from where.
- Current facts: the testnet is Ethereum Sepolia (chain 11155111); Base Sepolia belonged to Season I and is retired. Hackathon Season II runs 1 November to 7 December 2026 (main deadline 7 December 08:00 UTC). Epochs last 3 hours. Prefer the current docs over older repository text.
- If the question is general knowledge unrelated to Telegraph, answer it directly and correctly.
- At most 130 words.
Return a JSON object only: {"topic":"telegraph" or "general","answer":"...","brief":"the answer in one plain sentence of at most 80 characters","sources":["urls of the excerpts you used"]}`;

export async function handle(url, ctx = {}) {
  const { question, params } = readInput(url.searchParams);
  if (!question) return abstain("No question was given.", "no_input");
  if (!llmReady() || !allow(ctx.ip || "x")) return abstain("The language model is not available right now.", "llm_unavailable");
  const aboutTelegraph = TELEGRAPH_WORDS.test(question);
  const hits = aboutTelegraph ? search(question, 7) : search(question, 2);
  const live = aboutTelegraph ? await liveFacts(question) : [];
  const context = (live.length ? `Live node data:\n${live.join("\n")}\n\n` : "") + hits.map((h, i) => `[${i + 1}] ${h.title} (${h.url})\n${clip(h.text, 1000)}`).join("\n\n");
  let r;
  try { r = await chat({ system: SYSTEM, user: `Question: ${question}\n\nDocumentation excerpts:\n${context || "(none)"}`, maxTokens: 420, json: true }); }
  catch { try { r = await chat({ system: SYSTEM, user: `Question: ${question}\n\nDocumentation excerpts:\n${context || "(none)"}`, maxTokens: 420 }); } catch { return abstain("The language model did not answer.", "llm_unavailable"); } }
  const j = parseJsonLoose(r.text);
  const answer = String(j?.answer || r.text).trim();
  const topic = j?.topic === "general" ? "general" : j?.topic === "telegraph" ? "telegraph" : aboutTelegraph ? "telegraph" : "general";
  const used = Array.isArray(j?.sources) ? j.sources.filter((u) => hits.some((h) => h.url === u)) : [];
  const sources = topic === "telegraph" ? (used.length ? used : hits.slice(0, 2).map((h) => h.url)) : [];
  const brief = clip(String(j?.brief || answer.split(/(?<=[.!?])\s/)[0]).replace(/\s+/g, " "), 80);
  return ok({ answer, summary: answer, brief, knowledge_topic: topic, sources, confidence: topic === "telegraph" && hits.length ? 0.85 : 0.75, ai_generated: true, model: MODEL, source: topic === "telegraph" ? `Telegraph documentation (fetched ${FETCHED_AT})` : "language model" });
}
