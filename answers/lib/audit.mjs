// SMART_CONTRACT_AUDIT_GENERAL: security review of Solidity code, a pinned source file or a verified contract address.
// The source is fetched first so the language model quotes code that exists.
import { getJson, readInput, ok, abstain, clip, UA } from "./util.mjs";
import { chat, llmReady, allow, MODEL } from "./llm.mjs";

async function fetchText(url, max = 400000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 9000);
  try {
    const res = await fetch(url, { headers: { "user-agent": UA }, signal: ctl.signal });
    if (!res.ok) throw Object.assign(new Error(`http ${res.status}`), { status: res.status });
    const text = await res.text();
    return text.slice(0, max);
  } finally { clearTimeout(t); }
}

// Text of `function name(...) {...}` including its signature, with brace matching.
export function extractFunction(src, name) {
  const re = new RegExp(`function\\s+${name}\\s*\\(`);
  const m = re.exec(src);
  if (!m) return null;
  let i = src.indexOf("{", m.index);
  if (i < 0) return null;
  let depth = 0, j = i;
  for (; j < src.length; j++) { if (src[j] === "{") depth++; else if (src[j] === "}") { depth--; if (!depth) break; } }
  return { text: src.slice(m.index, j + 1), signature: src.slice(m.index, i) };
}
export function extractModifier(src, name) {
  const m = new RegExp(`modifier\\s+${name}\\b`).exec(src);
  if (!m) return null;
  const i = src.indexOf("{", m.index);
  let depth = 0, j = i;
  for (; j < src.length; j++) { if (src[j] === "{") depth++; else if (src[j] === "}") { depth--; if (!depth) break; } }
  return src.slice(m.index, j + 1);
}

async function pinnedSource(question) {
  const url = /(https:\/\/raw\.githubusercontent\.com\/[^\s"')]+\.sol)/.exec(question)?.[1];
  if (!url) return null;
  const fn = /(?:::|function\s+|operation\s+)\s*([A-Za-z_]\w*)\s*(?:\(|\b)/.exec(question.replace(/https?:\/\/\S+/g, " "))?.[1];
  const target = /Target:\s*(\S+?)::(\w+)/.exec(question);
  const name = target ? target[2] : fn;
  let src;
  try { src = await fetchText(url); } catch { return { url, error: true }; }
  let parts = [];
  if (name) {
    const f = extractFunction(src, name);
    if (f) {
      parts.push(f.text);
      const mods = [...new Set([...f.signature.matchAll(/\b([A-Za-z_]\w*)\b/g)].map((x) => x[1]))];
      for (const m of mods) { const def = extractModifier(src, m); if (def) parts.push(def); }
    }
  }
  const header = src.slice(0, 1500);
  return { url, name, excerpt: parts.length ? parts.join("\n\n") : clip(src, 9000), header, found: parts.length > 0 };
}

async function onchainSource(question) {
  const addr = /\b(0x[a-fA-F0-9]{40})\b/.exec(question)?.[1];
  if (!addr) return null;
  const chain = /\bbase\b/i.test(question) ? "base" : /\boptimism\b/i.test(question) ? "optimism" : /\barbitrum\b/i.test(question) ? "arbitrum" : /\bpolygon\b/i.test(question) ? "polygon" : "eth";
  try {
    const d = await getJson(`https://${chain}.blockscout.com/api/v2/smart-contracts/${addr}`, { timeout: 9000, retries: 1 });
    const src = d.source_code || (d.additional_sources || []).map((s) => s.source_code).join("\n") || "";
    const flags = [];
    if (/selfdestruct|suicide\(/.test(src)) flags.push("contains selfdestruct");
    if (/delegatecall/.test(src)) flags.push("uses delegatecall");
    if (/function\s+mint\w*\(/i.test(src)) flags.push("has a mint function");
    if (/onlyOwner|Ownable/.test(src)) flags.push("has owner-restricted functions");
    if (/upgradeTo|_implementation|Proxy/.test(src)) flags.push("is or behaves like an upgradeable proxy");
    if (/tx\.origin/.test(src)) flags.push("uses tx.origin");
    const impl = d.implementations?.[0]?.address_hash || d.implementations?.[0]?.address || null;
    return { addr, chain, name: d.name, verified: !!d.is_verified, compiler: d.compiler_version, optimization: d.optimization_enabled, proxy: d.proxy_type || (impl ? "proxy" : null), impl, flags, excerpt: clip(src, 7000), license: d.license_type };
  } catch (e) { return { addr, chain, error: true, status: e.status }; }
}

const SYSTEM = `You are a senior smart contract security auditor. Rules:
- Use the provided source excerpt or contract facts when present and quote only code that appears in them, character for character.
- Give a direct finding: the vulnerability class with its SWC id where one applies (for example reentrancy SWC-107 or tx.origin authorization SWC-115), the exact function or line, the impact and the fix.
- Separate vulnerabilities (exploitable by an unprivileged caller) from trust assumptions (privileged roles such as owners, wards or governance). Rate a trust assumption LOW or MEDIUM unless the privileged key is unprotected.
- If the code is safe for the question asked, say so and name the guard that makes it safe. Never invent a vulnerability.
- If the question asks for a JSON object or specific keys, answer with that JSON only.
- Otherwise answer in at most 150 words and end with a risk rating of LOW, MEDIUM, HIGH or CRITICAL when a rating fits.`;

export async function handle(url, ctx = {}) {
  const { question, params } = readInput(url.searchParams);
  const text = question || params.address || params.code || "";
  if (!text.trim()) return abstain("No contract, code or question was given.", "no_input");
  if (!llmReady() || !allow(ctx.ip || "x")) return abstain("The language model is not available right now.", "llm_unavailable");
  let context = "", used = [];
  const pin = await pinnedSource(text);
  if (pin && !pin.error) { context += `Pinned source ${pin.url}${pin.name ? ` (function ${pin.name})` : ""}:\n${pin.excerpt}\n`; used.push(pin.url); }
  else if (pin?.error) context += `The pinned source ${pin.url} could not be fetched.\n`;
  if (!pin) {
    const oc = await onchainSource(text);
    if (oc && !oc.error) { context += `Contract ${oc.addr} on ${oc.chain}: name ${oc.name || "unknown"}, ${oc.verified ? "source verified" : "source not verified"}, compiler ${oc.compiler || "n/a"}, ${oc.proxy ? `proxy (${oc.proxy}${oc.impl ? ", implementation " + oc.impl : ""})` : "not a proxy"}. Code signals: ${oc.flags.join("; ") || "none found by pattern search"}.\nSource excerpt:\n${oc.excerpt}\n`; used.push(`https://${oc.chain}.blockscout.com/address/${oc.addr}`); }
    else if (oc?.error) context += `The contract ${oc.addr} has no verified source on ${oc.chain}.blockscout.com.\n`;
  }
  let r;
  try { r = await chat({ system: SYSTEM, user: `${text}\n\n${context ? "Context:\n" + context : ""}`, maxTokens: 750, temperature: 0.1, timeout: 28000 }); }
  catch { return abstain("The language model did not answer.", "llm_unavailable"); }
  const answer = r.text.trim();
  const risk = /\bRisk:\s*(LOW|MEDIUM|HIGH|CRITICAL)\b/i.exec(answer)?.[1]?.toUpperCase() || /\b(CRITICAL|HIGH|MEDIUM|LOW)\b/.exec(answer)?.[1] || null;
  return ok({ answer, summary: answer, confidence: used.length ? 0.85 : 0.7, risk_level: risk, sources: used, ai_generated: true, model: MODEL, source: used.length ? "fetched source and a language model" : "language model" });
}
