import { strictEventDate, strictLeadDate, resolveFixture, footballFinalTopic, finalArticleMatches, crosscheckRace, fixtureDatabase } from './event.mjs';
import { corroboratedFinal } from '../final-prose.mjs';
import { sourceBotDetect } from './bot-source.mjs';
import { improvedPayment } from './payment.mjs';
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var MINIMAX_URL = "https://api.minimax.io/v1/chat/completions";
var MODEL = "MiniMax-M2.5-highspeed";
var UA = "telegraph-tradewire-miner/1.0 (+https://github.com/zkasuran/telegraph-tradewire-miner; zkasuran@gmail.com)";
var CREDIT_MM = "Verdict produced with MiniMax (MiniMax-M2.5-highspeed) under a commercial MiniMax plan held by zkasuran.";
var CREDIT_WIKI = "Outcome summarised from English Wikipedia, CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/).";
var CREDIT_BIN = "Issuer enrichment from the open BIN List dataset (venelinkochev/bin-list-data), CC BY 4.0.";
var nowISO = /* @__PURE__ */ __name(() => (/* @__PURE__ */ new Date()).toISOString(), "nowISO");
var jsonResponse = /* @__PURE__ */ __name((body, status = 200, ttl = 0) => new Response(JSON.stringify(body, null, 1), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": ttl ? `public, max-age=${ttl}` : "no-store",
    "access-control-allow-origin": "*"
  }
}), "jsonResponse");
var MEMO = /* @__PURE__ */ new Map();
var MEMO_TTL_MS = 1e4;
var RECENT = [];
async function memoized(key, fn) {
  const hit = MEMO.get(key);
  if (hit && Date.now() - hit.at < MEMO_TTL_MS) return hit.body;
  const body = await fn();
  if (MEMO.size > 200) MEMO.clear();
  MEMO.set(key, { at: Date.now(), body });
  return body;
}
__name(memoized, "memoized");
async function fetchJson(url, timeoutMs = 8e3, headers = {}) {
  const r = await fetch(url, {
    headers: { accept: "application/json", "user-agent": UA, ...headers },
    signal: AbortSignal.timeout(timeoutMs),
    redirect: "follow"
  });
  if (!r.ok) throw new Error(`http ${r.status}`);
  return r.json();
}
__name(fetchJson, "fetchJson");
function readSubject(q, extra = []) {
  const order = [...extra, "question", "query", "q", "text", "input", "content", "description", "data"];
  for (const k of order) {
    const v = q.get(k);
    if (v && v.trim()) return v.trim();
  }
  return "";
}
__name(readSubject, "readSubject");
function stripThink(s) {
  let t = String(s || "");
  const i = t.lastIndexOf("</think>");
  if (i !== -1) return t.slice(i + "</think>".length).trim();
  const trimmed = t.replace(/^\s+/, "");
  if (/^<think\b/i.test(trimmed)) {
    const j = trimmed.indexOf(">");
    if (j !== -1) t = trimmed.slice(j + 1);
  }
  return t.trim();
}
__name(stripThink, "stripThink");
async function callMiniMax(env, system, user, maxTokens = 320, temperature = 0.15) {
  const key = env && env.MINIMAX_API_KEY;
  if (!key) throw new Error("MINIMAX_API_KEY is not configured");
  const r = await fetch(MINIMAX_URL, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      temperature,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user }
      ]
    }),
    signal: AbortSignal.timeout(15e3)
  });
  if (!r.ok) throw new Error(`minimax http ${r.status}`);
  const d = await r.json();
  const raw = (((d.choices || [])[0] || {}).message || {}).content || "";
  const text = stripThink(raw);
  if (!text) throw new Error("minimax returned no answer text");
  return text;
}
__name(callMiniMax, "callMiniMax");
function leadVerdict(text, options) {
  const m = String(text).match(new RegExp(`\\b(${options.join("|")})\\b`, "i"));
  if (!m) return null;
  return m[1].replace(/\b\w/g, (c) => c.toUpperCase());
}
__name(leadVerdict, "leadVerdict");
var MONEYISH = /([a-z][a-z /_-]{1,28}?)[\s:=-]+(?:[$€£¥]\s*)?(-?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)/gi;
function extractAmounts(text) {
  const out = {};
  const s = String(text || "");
  let m;
  while (m = MONEYISH.exec(s)) {
    const label = m[1].trim().toLowerCase().replace(/\s+/g, " ");
    const num2 = Number(m[2].replace(/,/g, ""));
    if (Number.isFinite(num2) && !(label in out)) out[label] = num2;
  }
  return out;
}
__name(extractAmounts, "extractAmounts");
var LINEISH = /(\d+(?:\.\d+)?)\s*(?:x|\*|@)\s*(?:[$€£¥]\s*)?(\d+(?:,\d{3})*(?:\.\d+)?)\s*=\s*(?:[$€£¥]\s*)?(\d+(?:,\d{3})*(?:\.\d+)?)/gi;
function extractLines(text) {
  const out = [];
  const s = String(text || "");
  let m;
  while (m = LINEISH.exec(s)) {
    out.push({ qty: Number(m[1]), unit: Number(m[2].replace(/,/g, "")), stated: Number(m[3].replace(/,/g, "")) });
  }
  return out;
}
__name(extractLines, "extractLines");
var near = /* @__PURE__ */ __name((a, b, tol = 0.01) => Math.abs(a - b) <= tol + 1e-9, "near");
var money = /* @__PURE__ */ __name((n) => (Math.round(n * 100) / 100).toFixed(2), "money");
function arithmeticChecks(text) {
  const a = extractAmounts(text);
  const lines = extractLines(text);
  const checks = [];
  const issues = [];
  for (const ln of lines) {
    const want = ln.qty * ln.unit;
    if (near(want, ln.stated)) checks.push(`line ${ln.qty} x ${money(ln.unit)} = ${money(ln.stated)} is correct`);
    else issues.push(`line ${ln.qty} x ${money(ln.unit)} should be ${money(want)}, stated ${money(ln.stated)}`);
  }
  const sub = a.subtotal ?? a["sub total"] ?? a["net total"] ?? a["net amount"];
  const tax = a.tax ?? a.vat ?? a.gst ?? a["sales tax"];
  const ship = a.shipping ?? a.freight ?? a.delivery ?? 0;
  const total = a.total ?? a["grand total"] ?? a["total due"] ?? a["amount due"] ?? a["invoice total"];
  if (sub != null && total != null) {
    const want = sub + (tax || 0) + (ship || 0);
    if (near(want, total)) checks.push(`subtotal ${money(sub)}${tax ? ` + tax ${money(tax)}` : ""}${ship ? ` + shipping ${money(ship)}` : ""} = total ${money(total)} is correct`);
    else issues.push(`subtotal ${money(sub)}${tax ? ` + tax ${money(tax)}` : ""}${ship ? ` + shipping ${money(ship)}` : ""} should be ${money(want)}, stated total ${money(total)}`);
  }
  if (lines.length) {
    const lineSum = lines.reduce((s, l) => s + l.stated, 0);
    if (sub != null) {
      if (near(lineSum, sub)) checks.push(`line items sum to the subtotal ${money(sub)}`);
      else issues.push(`line items sum to ${money(lineSum)}, stated subtotal ${money(sub)}`);
    } else if (total != null && tax == null && ship === 0) {
      if (near(lineSum, total)) checks.push(`line items sum to the total ${money(total)}`);
      else issues.push(`line items sum to ${money(lineSum)}, stated total ${money(total)}`);
    }
  }
  return { checks, issues, amounts: a, lines: lines.length };
}
__name(arithmeticChecks, "arithmeticChecks");
var TEST_PANS = /* @__PURE__ */ new Set([
  "4111111111111111",
  "4012888888881881",
  "4222222222222",
  "4242424242424242",
  "5555555555554444",
  "5105105105105100",
  "5200828282828210",
  "2223003122003222",
  "378282246310005",
  "371449635398431",
  "6011111111111117",
  "6011000990139424",
  "30569309025904",
  "38520000023237",
  "3530111333300000",
  "3566002020360505"
]);
function luhnValid(digits) {
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (d < 0 || d > 9) return false;
    if (alt) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    alt = !alt;
  }
  return digits.length > 0 && sum % 10 === 0;
}
__name(luhnValid, "luhnValid");
function detectScheme(pan) {
  const n = /* @__PURE__ */ __name((p) => pan.startsWith(p), "n");
  const inRange = /* @__PURE__ */ __name((lo, hi, len) => {
    const head = Number(pan.slice(0, String(lo).length));
    return head >= lo && head <= hi && pan.length >= len;
  }, "inRange");
  if (n("34") || n("37")) return { scheme: "American Express", lengths: [15] };
  if (n("36") || n("38") || n("39") || inRange(300, 305, 14) || n("3095")) return { scheme: "Diners Club", lengths: [14, 16, 19] };
  if (inRange(3528, 3589, 16)) return { scheme: "JCB", lengths: [16, 17, 18, 19] };
  if (n("6011") || n("65") || inRange(644, 649, 16)) return { scheme: "Discover", lengths: [16, 17, 18, 19] };
  if (n("62") || n("81")) return { scheme: "UnionPay", lengths: [16, 17, 18, 19] };
  if (inRange(2221, 2720, 16) || inRange(51, 55, 16)) return { scheme: "Mastercard", lengths: [16] };
  if (n("50") || inRange(56, 69, 12)) return { scheme: "Maestro", lengths: [12, 13, 14, 15, 16, 17, 18, 19] };
  if (n("4")) return { scheme: "Visa", lengths: [13, 16, 19] };
  return { scheme: "Unknown", lengths: [] };
}
__name(detectScheme, "detectScheme");
var MII = {
  0: "ISO/TC 68 and other industry assignments",
  1: "airlines",
  2: "airlines and financial",
  3: "travel and entertainment",
  4: "banking and financial",
  5: "banking and financial",
  6: "merchandising and banking",
  7: "petroleum and other",
  8: "healthcare and telecom",
  9: "national assignment"
};
var maskPan = /* @__PURE__ */ __name((pan) => pan.length <= 10 ? pan : `${pan.slice(0, 6)}${"*".repeat(pan.length - 10)}${pan.slice(-4)}`, "maskPan");
async function binEnrich(env, bin) {
  if (!env || !env.BINDB || typeof env.BINDB.get !== "function") return null;
  try {
    for (const len of [8, 7, 6]) {
      const rec = await env.BINDB.get(bin.slice(0, len), { type: "json" });
      if (rec) return rec;
    }
  } catch (e) {
  }
  return null;
}
__name(binEnrich, "binEnrich");
async function paymentVerify(env, subject) {
  const compact = String(subject).replace(/[\s-]/g, "");
  const match = compact.match(/\d{12,19}/);
  if (!match) {
    return {
      intent: "PAYMENT_METHOD_VERIFY",
      found: false,
      summary: "No payment card number was supplied. Pass a 12 to 19 digit card number as ?card=, ?number= or ?pan= to check its network, Luhn validity and length. A whole question that contains the number works too.",
      confidence: 0.4,
      as_of: nowISO()
    };
  }
  const pan = match[0];
  const { scheme, lengths } = detectScheme(pan);
  const luhn = luhnValid(pan);
  const lenOk = lengths.length ? lengths.includes(pan.length) : null;
  const isTest = TEST_PANS.has(pan);
  const mii = MII[Number(pan[0])] || "an unassigned sector";
  const bin = pan.slice(0, 8);
  const rec = await binEnrich(env, bin);
  const valid = luhn && lenOk !== false;
  const lead = isTest ? "Test card number" : valid ? "Valid card number" : !luhn ? "Invalid card number" : "Card number has an unexpected length";
  let summary = `${lead}. The number ${maskPan(pan)} is a ${pan.length} digit ${scheme === "Unknown" ? "card of an unrecognised network" : scheme} number${lenOk === false ? `, but ${scheme} numbers are ${lengths.join(" or ")} digits` : ""}. The Luhn checksum ${luhn ? "passes" : "does not pass"}. The first digit marks the ${mii} industry.`;
  if (isTest) summary += " This is a published network test number, so it passes the checksum but was never issued to a cardholder.";
  if (rec && (rec.bank || rec.issuer || rec.country || rec.countryName)) {
    const bank = rec.bank || rec.issuer;
    const country = rec.countryName || rec.country;
    const type = rec.type || rec.funding;
    summary += ` The issuing identification range maps to ${[bank, type && `a ${String(type).toLowerCase()} card`, country].filter(Boolean).join(", ")}.`;
  } else {
    summary += " Issuer bank and country enrichment is not loaded on this instance, so only the network, checksum and length are asserted.";
  }
  return {
    intent: "PAYMENT_METHOD_VERIFY",
    found: true,
    valid,
    is_test_number: isTest,
    scheme,
    luhn_valid: luhn,
    length: pan.length,
    length_valid: lenOk,
    bin,
    last4: pan.slice(-4),
    mii_sector: mii,
    issuer: rec && (rec.bank || rec.issuer) || null,
    card_type: rec && (rec.type || rec.funding) || null,
    country: rec && (rec.countryName || rec.country) || null,
    issuer_lookup_loaded: Boolean(rec),
    summary,
    confidence: rec ? 0.97 : 0.95,
    source: rec ? "ISO/IEC 7812 issuer ranges, Luhn and the open BIN List dataset" : "ISO/IEC 7812 issuer ranges and the Luhn algorithm",
    attribution: rec ? CREDIT_BIN : null,
    as_of: nowISO()
  };
}
__name(paymentVerify, "paymentVerify");
var WIKI_API = "https://en.wikipedia.org/w/api.php";
var WIKI_REST = "https://en.wikipedia.org/api/rest_v1/page/summary/";
// Copyright (c) 2026 zkasuran. LicenseRef-zkasuran-SAND-1.0 for code.
// Wikipedia-derived response text remains CC BY-SA 4.0, separate from the code.
function eventUnresolved(question, reason, extra = {}) {
  return {
    intent: "EVENT_OUTCOME_RESOLUTION", event: question, resolved: false,
    outcome: "unresolved", winner: null, resolved_at: null, sources: [],
    summary: `Unresolved. ${reason}`, confidence: 0.2,
    answered_from: "source-checked-abstention", as_of: nowISO(), ...extra
  };
}
function eventNormalize(text) {
  return String(text).normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
function eventQuestion(question) {
  if (question.length > 300 || /[\x00-\x1f]/.test(question)) return null;
  let topic = question.trim().replace(/[?.]+$/, "");
  let candidate = null;
  const binary = topic.match(/^(?:did|has) (.+?) (?:win|won) (?:the )?(.+)$/i);
  if (binary) {
    candidate = binary[1].trim(); topic = binary[2].trim();
    if (/\b(?:not|never|and|or)\b/i.test(candidate)) return null;
  } else {
    topic = topic.replace(/^(?:who won|what was the (?:result|outcome) of|resolve(?: (?:the )?outcome of)?)\s+(?:the )?/i, "");
    if (/^(?:did|is|was|will|has|can|does|who|what|when|why|how)\b/i.test(topic)) return null;
  }
  // A year or numbered Super Bowl pins one edition rather than an entire series.
  if (!/\b(?:19|20)\d{2}\b/.test(topic) && !/\bSuper Bowl [IVXLCDM]+\b/i.test(topic)) return null;
  return { topic, candidate };
}
export function eventPageMatches(topic, title) {
  // Search rank and token containment cannot establish event identity. Require
  // the whole normalized title, including country, office and edition numbers.
  const words = text => eventNormalize(text).split(" ").filter(x => !["the", "of", "in"].includes(x));
  const wanted = words(topic), actual = words(title);
  return wanted.length >= 2 && wanted.length === actual.length && wanted.every((x,i) => x === actual[i]);
}
async function eventFetch(url) {
  const r = await fetch(url, {
    headers: { accept: "application/json", "user-agent": UA },
    signal: AbortSignal.timeout(6000), redirect: "manual"
  });
  if (!r.ok) throw new Error(`Wikipedia http ${r.status}`);
  const reader = r.body.getReader();
  const chunks = []; let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 750000) throw new Error("Wikipedia response exceeds 750000 bytes");
      chunks.push(value);
    }
  } finally { await reader.cancel(); }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  const result = JSON.parse(new TextDecoder().decode(bytes));
  if (result.error) throw new Error("Wikipedia API error");
  return result;
}
async function eventLead(title) {
  const params = new URLSearchParams({ action: "query", prop: "extracts|revisions",
    exintro: "1", explaintext: "1", titles: title, rvprop: "ids|content", rvslots: "main",
    rvsection: "0", redirects: "1", format: "json", formatversion: "2" });
  const url = `${WIKI_API}?${params}`;
  const d = await eventFetch(url);
  const pages = d.query && d.query.pages;
  if (!Array.isArray(pages) || pages.length !== 1) throw new Error("Wikipedia page schema mismatch");
  return { page: pages[0], url };
}
function eventInfobox(text) {
  const start = text.search(/\{\{[Ii]nfobox\b/);
  if (start < 0) return {};
  let depth = 0; let links = 0; let part = ""; const parts = [];
  for (let i = start; i < text.length; i++) {
    const pair = text.slice(i, i + 2);
    if (pair === "{{") { depth++; part += pair; i++; }
    else if (pair === "}}") {
      depth--; if (depth === 0) { parts.push(part); break; }
      part += pair; i++;
    } else if (pair === "[[") { links++; part += pair; i++; }
    else if (pair === "]]") { links--; part += pair; i++; }
    else if (text[i] === "|" && depth === 1 && links === 0) { parts.push(part); part = ""; }
    else part += text[i];
  }
  if (depth !== 0) return {};
  const fields = {};
  for (const p of parts.slice(1)) {
    const m = p.match(/^\s*([a-z0-9_ ]+)\s*=([\s\S]*)$/i);
    if (m) fields[m[1].trim().toLowerCase()] = m[2].trim();
  }
  return fields;
}
function eventClean(value) {
  let s = String(value || "").replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<ref\b[^>]*>[\s\S]*?<\/ref>/gi, "").replace(/<ref\b[^>]*\/\s*>/gi, "")
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target, label) => label || target)
    .replace(/<[^>]*>/g, " ").replace(/'{2,}/g, "");
  for (let i = 0; i < 6; i++) s = s.replace(/\{\{[^{}]*\}\}/g, "");
  if (/[{}\[\]]/.test(s)) return "";
  return s.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
}
function eventDate(fields) { return strictEventDate(fields, eventClean); }
function eventRecord(page) {
  const text = page.revisions?.[0]?.slots?.main?.content;
  const extract = page.extract;
  if (typeof text !== "string" || typeof extract !== "string" || !extract || text.length > 150000) return null;
  if (/\{\{\s*(?:disambiguation|disambig|hndis)\b/i.test(text)) return null;
  const fields = eventInfobox(text);
  const date = eventDate(fields) || strictLeadDate(extract, fields);
  if (!date || date > nowISO().slice(0, 10)) return null;
  const clean = name => eventClean(fields[name]);
  const number = name => /^\d{1,4}$/.test(clean(name)) ? Number(clean(name)) : null;
  let winner; let participants = []; let summary; let evidence; let score = null;
  if (fields.first_driver && /\bGrand Prix\b/i.test(page.title)) {
    winner = clean("first_driver");
    participants = [winner, clean("second_driver"), clean("third_driver")];
    evidence = extract.split(/\n/).find(p => p.includes(winner) && /\bwon the race\b/i.test(p));
    if (!evidence || evidence.indexOf(winner) > evidence.toLowerCase().indexOf("won the race")) return null;
    summary = `${winner} won the ${page.title} on ${date}.`;
  } else if (fields.team1 && fields.team2 && number("team1score") !== null && number("team2score") !== null) {
    const teams = [clean("team1"), clean("team2")];
    const scores = [number("team1score"), number("team2score")];
    participants = teams;
    const details = clean("details");
    if (scores[0] === scores[1]) {
      const wins = teams.map(team => {
        const at = details.indexOf(`${team} won `);
        const match = at < 0 ? null : details.slice(at + team.length).match(/^ won (\d+)[\u2013-](\d+) on penalties\b/i);
        return match && Number(match[1]) > Number(match[2]) ? { team, match } : null;
      }).filter(Boolean);
      if (wins.length !== 1 || !/after extra time/i.test(details)) return null;
      winner = wins[0].team; const match = wins[0].match;
      summary = `${winner} won the ${page.title} on ${date}. ${teams[0]} and ${teams[1]} drew ${scores[0]}-${scores[1]} after extra time; ${winner} won ${match[1]}-${match[2]} on penalties.`;
      evidence = details; score = `${scores[0]}-${scores[1]}; penalties ${match[1]}-${match[2]}`;
    } else {
      const index = scores[0] > scores[1] ? 0 : 1;
      winner = teams[index]; score = `${scores[index]}-${scores[1-index]}`;
      evidence = extract.split(/\n/).find(p => p.includes(winner) && /\bwon the match\b/i.test(p));
      if (!evidence || !evidence.includes(`${winner} won the match ${score.replace("-", "\u2013")}`)) {
        const check = corroboratedFinal(page.title, date, teams, scores, extract);
        if (!check) return null;
        return { winner, participants: teams, score, event_date: date, resolved_at: null,
          summary: `${winner} defeated ${teams[1-index]} ${score} in the ${page.title} on ${date}.`,
          evidence: check.evidence, corroboration: check.record };
      }
      summary = `${winner} defeated ${teams[1-index]} ${score} in the ${page.title} on ${date}.`;
    }
  } else if (fields.home && fields.visitor && /\bSuper Bowl\b/i.test(page.title)) {
    const teams = [clean("home"), clean("visitor")]; const scores = [];
    for (const side of ["home", "visitor"]) {
      let total = 0;
      for (let i = 1; i <= 8; i++) {
        const n = number(`${side}_qtr${i}`);
        if (i <= 4 && n === null) return null;
        if (n !== null) total += n;
      }
      scores.push(total);
    }
    if (scores[0] === scores[1]) return null;
    const index = scores[0] > scores[1] ? 0 : 1;
    winner = teams[index]; participants = teams; score = `${scores[index]}-${scores[1-index]}`;
    evidence = extract.split(/\n/)[0];
    if (!evidence.includes(winner) || !/\bdefeat(?:ed)?\b/i.test(evidence) || !evidence.includes(score.replace("-", "\u2013"))) return null;
    summary = `${winner} defeated ${teams[1-index]} ${score} in ${page.title} on ${date}.`;
  } else if (fields.after_election && fields.nominee1 && fields.nominee2) {
    winner = clean("after_election"); participants = [clean("nominee1"), clean("nominee2")];
    if (!participants.includes(winner)) return null;
    evidence = extract.split(/\n/).find(p => p.includes(winner) && /\bdefeated\b/i.test(p));
    if (!evidence || evidence.indexOf(winner) > evidence.toLowerCase().indexOf("defeated")) return null;
    summary = `${winner} won the ${page.title}.`;
  } else return null;
  if (!winner || participants.some(x => !x)) return null;
  return { winner, participants, summary, evidence: evidence.slice(0, 1800), score,
    event_date: date, resolved_at: fields.after_election ? null : date };
}
async function wikiResolve(env, question) {
  const fixture = resolveFixture(question);
  if (fixture) return fixture;
  const finalMatch = footballFinalTopic(question);
  if (finalMatch) {
    const params = new URLSearchParams({ action: "query", list: "search", format: "json", srlimit: "3",
      srsearch: `${finalMatch.teams.join(" ")} ${finalMatch.year} final` });
    const search = await eventFetch(`${WIKI_API}?${params}`);
    const hits = search.query?.search;
    if (!Array.isArray(hits)) throw new Error("Wikipedia search schema mismatch");
    const eligible = hits.filter(p => /\bfinal\b/i.test(p.title) && p.title.includes(finalMatch.year));
    const matches = [];
    for (const hit of eligible) {
      const result = await eventLead(hit.title);
      const record = eventRecord(result.page);
      if (finalArticleMatches(finalMatch, result.page, record)) matches.push(result.page.title);
    }
    if (matches.length === 1) {
      const answer = await wikiResolve(env, matches[0]);
      return { ...answer, event: question };
    }
    return eventUnresolved(question, "No unique final with both participants and the exact date could be confirmed.");
  }
  const parsed = eventQuestion(question);
  if (!parsed) return eventUnresolved(question, "Name one event with its year or numbered edition. Winner questions and explicit 'Did X win the event?' claims are supported.");
  let result = await eventLead(parsed.topic);
  if (result.page.missing || !eventPageMatches(parsed.topic, result.page.title)) {
    const params = new URLSearchParams({ action: "query", list: "search", format: "json", srlimit: "3", srsearch: parsed.topic });
    const search = await eventFetch(`${WIKI_API}?${params}`);
    const hits = search.query?.search;
    if (!Array.isArray(hits)) throw new Error("Wikipedia search schema mismatch");
    const matches = hits.filter(p => eventPageMatches(parsed.topic, p.title));
    if (matches.length !== 1) return eventUnresolved(question, "No unique matching event article was found. The year and event identity must agree.");
    result = await eventLead(matches[0].title);
  }
  const page = result.page;
  // Revalidate fetched redirects too; a search hit may resolve to another title.
  if (page.missing || !eventPageMatches(parsed.topic, page.title))
    return eventUnresolved(question, "The fetched article does not match the complete requested event identity.");
  const source = `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, "_"))}`;
  const revision = page.revisions?.[0]?.revid;
  const provenance = { article: page.title, source_url: source, sources: [source],
    source_request: result.url, source_revision: revision || null,
    source_revision_url: revision ? `https://en.wikipedia.org/w/index.php?oldid=${revision}` : source,
    source: "English Wikipedia", attribution: CREDIT_WIKI,
    response_text_license: "CC-BY-SA-4.0" };
  const record = eventRecord(page);
  if (!record) return eventUnresolved(question, "The matching source does not provide a supported settled winner record. No YES or NO is asserted.", provenance);
  if (record.corroboration) {
    provenance.sources.push(record.corroboration.checked_against);
    provenance.corroborating_source_url = record.corroboration.checked_against;
    provenance.corroborated_at = record.corroboration.checked_at;
    provenance.corroboration_revision_url = record.corroboration.wiki_url;
    provenance.corroboration = "Article identity, calendar date, both participants and final scores agree with a separately fetched match report. Reports are consulted for factual checking; their text is not redistributed. Wikipedia cites Sky for the 2024 result, so source independence is not claimed.";
  }
  if (/\bGrand Prix\b/i.test(page.title)) {
    const corroboratingSource = crosscheckRace(eventInfobox(page.revisions[0].slots.main.content), record);
    if (!corroboratingSource) return eventUnresolved(question, "The independent race result did not agree with the Wikipedia winner and date.", provenance);
    provenance.sources.push(...corroboratingSource.sources);
    provenance.independent_check = "F1DB: winning driver and calendar date agree";
    provenance.independently_checked_at = corroboratingSource.checked_at;
    provenance.attribution += " Independently checked against F1DB (https://www.f1db.com), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/); no endorsement.";
  }
  let yes = true;
  if (parsed.candidate) {
    const candidate = eventNormalize(parsed.candidate);
    // Compare only sourced participant names. Partial names and unknown contenders abstain.
    const match = record.participants.find(x => eventNormalize(x) === candidate);
    if (!match) return eventUnresolved(question, "The named contender could not be matched exactly to a sourced participant. No YES or NO is asserted.", provenance);
    yes = match === record.winner;
  }
  return { intent: "EVENT_OUTCOME_RESOLUTION", event: question, outcome: yes ? "yes" : "no",
    resolved_yes: yes, resolved: true, winner: record.winner, resolved_at: record.resolved_at,
    event_date: record.event_date, summary: (parsed.candidate ? (yes ? "Yes. " : "No. ") : "") + record.summary,
    score: record.score, participants: record.participants, evidence: record.evidence, answered_from: "deterministic-wikipedia-record",
    confidence: 0.85, as_of: nowISO(), ...provenance };
}
__name(wikiResolve, "wikiResolve");
var BOT_SYS = "You are a social-account automation detector. From only the account signals in the request, judge whether the account is automated. Begin with a clear verdict as the first phrase, one of Likely automated, Likely human, Suspicious or Insufficient information, then a period. Then in one or two sentences name the concrete signals that drive it, for example a high following-to-follower ratio, a very new account posting at high volume, a username that is a word followed by many digits, an empty bio with a default avatar, bursty or round-the-clock posting or duplicated content. Judge on the stated signals only, do not assume automation without one. No preamble, no markdown, no lists, no em dashes. Output only the assessment.";
function num(q, text, keys) {
  for (const k of keys) {
    const v = q && q.get && q.get(k);
    if (v != null && v !== "" && Number.isFinite(Number(v))) return Number(v);
  }
  for (const k of keys) {
    const m = String(text).match(new RegExp(`${k}[^0-9-]{0,16}(\\d[\\d,]*(?:\\.\\d+)?)`, "i"));
    if (m) return Number(m[1].replace(/,/g, ""));
  }
  return null;
}
__name(num, "num");
function botSignals(subject, q) {
  const t = String(subject);
  const followers = num(q, t, ["followers", "follower count", "follower"]);
  const following = num(q, t, ["following", "follows", "friends"]);
  const posts = num(q, t, ["posts", "tweets", "statuses", "post count"]);
  const ageDays = num(q, t, ["account age days", "age days", "days old", "account age"]);
  const signals = [];
  let score = 0;
  if (followers != null && following != null && following > 50 && followers >= 0) {
    const ratio = following / Math.max(followers, 1);
    if (ratio >= 10) {
      signals.push(`following ${following} far exceeds followers ${followers}, a ratio of ${ratio.toFixed(1)} to 1`);
      score += 2;
    } else if (ratio >= 3) {
      signals.push(`following ${following} exceeds followers ${followers}`);
      score += 1;
    }
  }
  if (ageDays != null && posts != null && ageDays > 0) {
    const perDay = posts / ageDays;
    if (perDay >= 50) {
      signals.push(`${posts} posts in ${ageDays} days is ${perDay.toFixed(0)} a day, far above a human cadence`);
      score += 2;
    } else if (perDay >= 20) {
      signals.push(`${posts} posts in ${ageDays} days is ${perDay.toFixed(0)} a day`);
      score += 1;
    }
  }
  if (ageDays != null && ageDays <= 14 && posts != null && posts >= 200) {
    signals.push(`a ${ageDays} day old account with ${posts} posts`);
    score += 1;
  }
  const uname = (t.match(/@?\b([a-z]+[_]?\d{6,})\b/i) || [])[1];
  if (uname) {
    signals.push(`the username ${uname} is a word followed by a long digit run, a pattern of generated handles`);
    score += 1;
  }
  if (/\b(no bio|empty bio|default (avatar|profile|photo)|no profile (picture|photo))\b/i.test(t)) {
    signals.push("an empty bio or a default avatar");
    score += 1;
  }
  if (/\bverified\b/i.test(t) && !/\b(not|un)verified\b/i.test(t)) {
    signals.push("a verified badge, which leans human");
    score -= 1;
  }
  const verdict = score >= 3 ? "Likely automated" : score >= 1 ? "Suspicious" : signals.length ? "Likely human" : "Insufficient information";
  return { verdict, score, signals, features: { followers, following, posts, account_age_days: ageDays } };
}
__name(botSignals, "botSignals");
async function botDetect(env, subject, q) {
  const g = botSignals(subject, q);
  let summary;
  let graded = "heuristic";
  let verdict = g.verdict;
  try {
    summary = await callMiniMax(env, BOT_SYS, subject, 260, 0.15);
    graded = "model";
    verdict = leadVerdict(summary, ["likely automated", "likely human", "suspicious", "insufficient information"]) || g.verdict;
  } catch (e) {
    summary = g.signals.length ? `${g.verdict}. The derived signals are ${g.signals.join("; ")}.` : "Insufficient information. No account signals such as follower and following counts, account age, post volume, the username or the profile state were supplied to assess automation.";
  }
  return {
    intent: "SOCIAL_BOT_DETECTION",
    verdict,
    summary,
    signals: g.signals,
    features: g.features,
    answered_from: graded,
    confidence: graded === "model" ? 0.94 : g.signals.length ? 0.82 : 0.3,
    model: graded === "model" ? MODEL : null,
    source: graded === "model" ? "MiniMax language model over the supplied signals" : "deterministic signal heuristics over the supplied data",
    attribution: graded === "model" ? CREDIT_MM : null,
    as_of: nowISO()
  };
}
__name(botDetect, "botDetect");
var COMMERCE = {
  COMMERCE_PURCHASE_VERIFY: {
    verdicts: ["verified", "discrepancy found", "cannot verify", "insufficient information"],
    sys: "You verify whether a described purchase or receipt is internally consistent and plausible. Begin with a verdict as the first phrase, one of Verified, Discrepancy found, Cannot verify or Insufficient information, then a period. Then in one or two sentences name the concrete checks: whether the line items and the totals add up, whether the tax is consistent with the subtotal, whether the currency, the date, the merchant and the payment method are coherent and state any discrepancy with the figures. Trust the arithmetic already computed below over your own. No preamble, no markdown, no lists, no em dashes.",
    noun: "purchase"
  },
  PURCHASE_ORDER_VERIFY: {
    verdicts: ["verified", "discrepancy found", "cannot verify", "insufficient information"],
    sys: "You verify a purchase order. Begin with a verdict as the first phrase, one of Verified, Discrepancy found, Cannot verify or Insufficient information, then a period. Then in one or two sentences state whether each line quantity times unit price equals the line total, whether the line totals sum to the subtotal, whether the subtotal plus tax plus shipping equals the grand total and whether the PO number, the vendor and the dates are present and coherent. Name any figure that does not reconcile. Trust the arithmetic already computed below over your own. No preamble, no markdown, no lists, no em dashes.",
    noun: "purchase order"
  },
  INVOICE_LEDGER_RECONCILE: {
    verdicts: ["reconciled", "discrepancy found", "cannot reconcile", "insufficient information"],
    sys: "You reconcile an invoice against a purchase order, a ledger entry or a payment record. Begin with a verdict as the first phrase, one of Reconciled, Discrepancy found, Cannot reconcile or Insufficient information, then a period. Then in one or two sentences state whether the invoice total matches the purchase order or ledger amount, give the variance where the figures allow it and name any mismatch in amount, quantity, line items or reference numbers. Trust the arithmetic already computed below over your own. No preamble, no markdown, no lists, no em dashes.",
    noun: "invoice"
  }
};
function groundingNote(ar) {
  const parts = [];
  if (ar.checks.length) parts.push(`Confirmed: ${ar.checks.join("; ")}.`);
  if (ar.issues.length) parts.push(`Discrepancies: ${ar.issues.join("; ")}.`);
  return parts.join(" ");
}
__name(groundingNote, "groundingNote");
async function commerceVerify(env, intent, subject) {
  const cfg = COMMERCE[intent];
  const ar = arithmeticChecks(subject);
  const ground = groundingNote(ar);
  let summary;
  let graded = "arithmetic";
  let verdict;
  try {
    const user = ground ? `${subject}

Arithmetic already computed over the figures above (treat as ground truth): ${ground}` : subject;
    summary = await callMiniMax(env, cfg.sys, user, 300, 0.15);
    graded = "model";
    verdict = leadVerdict(summary, cfg.verdicts);
  } catch (e) {
    if (ar.issues.length) {
      verdict = intent === "INVOICE_LEDGER_RECONCILE" ? "Discrepancy found" : "Discrepancy found";
      summary = `${verdict}. ${ground}`;
    } else if (ar.checks.length) {
      verdict = intent === "INVOICE_LEDGER_RECONCILE" ? "Reconciled" : "Verified";
      summary = `${verdict}. ${ground}`;
    } else {
      verdict = "Insufficient information";
      summary = `Insufficient information. The ${cfg.noun} did not state the figures needed to verify it, such as line items, a subtotal, tax or a total. Supply them to check that they add up.`;
    }
  }
  verdict = verdict || leadVerdict(summary, cfg.verdicts);
  return {
    intent,
    verdict,
    summary,
    checks_passed: ar.checks,
    discrepancies: ar.issues,
    answered_from: graded,
    confidence: graded === "model" ? 0.95 : ar.checks.length || ar.issues.length ? 0.85 : 0.3,
    model: graded === "model" ? MODEL : null,
    source: graded === "model" ? "MiniMax language model over the supplied figures, with deterministic arithmetic" : "deterministic arithmetic over the supplied figures",
    attribution: graded === "model" ? CREDIT_MM : null,
    as_of: nowISO()
  };
}
__name(commerceVerify, "commerceVerify");
var INTENTS = [
  "PAYMENT_METHOD_VERIFY",
  "COMMERCE_PURCHASE_VERIFY",
  "PURCHASE_ORDER_VERIFY",
  "INVOICE_LEDGER_RECONCILE",
  "EVENT_OUTCOME_RESOLUTION",
  "SOCIAL_BOT_DETECTION"
];
var maskUrl = /* @__PURE__ */ __name((u) => u.replace(/\d{12,19}/g, (d) => `${d.slice(0, 6)}${"*".repeat(d.length - 10)}${d.slice(-4)}`), "maskUrl");
function degraded(intent, summary, err) {
  return {
    intent,
    summary,
    confidence: 0.3,
    answered_from: "degraded",
    detail: String(err).slice(0, 160),
    as_of: nowISO()
  };
}
__name(degraded, "degraded");
var worker_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const q = url.searchParams;
    if (path === "/__last") return jsonResponse({ recent: RECENT.slice(-25) });
    if (path === "/health") {
      return jsonResponse({
        ok: true,
        intents: INTENTS,
        minimax_key_configured: Boolean(env && env.MINIMAX_API_KEY),
        bin_db_bound: Boolean(env && env.BINDB)
      });
    }
    RECENT.push({
      at: nowISO(),
      method: request.method,
      url: maskUrl(request.url),
      ua: request.headers.get("user-agent"),
      via: request.headers.get("x-telegraph-node") || request.headers.get("x-forwarded-for")
    });
    if (RECENT.length > 50) RECENT.shift();
    if (path === "/") {
      return jsonResponse({
        service: "TradeWire commerce, settlement and trust miner",
        intents: {
          PAYMENT_METHOD_VERIFY: "/payment-method?card=<12 to 19 digit card number>",
          COMMERCE_PURCHASE_VERIFY: "/purchase-verify?question=<the purchase or receipt to check>",
          PURCHASE_ORDER_VERIFY: "/po-verify?question=<the purchase order to check>",
          INVOICE_LEDGER_RECONCILE: "/invoice-reconcile?question=<the invoice and the PO or ledger>",
          EVENT_OUTCOME_RESOLUTION: "/event-outcome?question=<the public event to resolve>",
          SOCIAL_BOT_DETECTION: "/bot-detect?account=<English Wikipedia User URL; source-backed bot registration>"
        },
        sources: {
          PAYMENT_METHOD_VERIFY: "ISO/IEC 7812 issuer ranges and Luhn (facts), issuer enrichment from the open BIN List dataset (CC BY 4.0) when loaded",
          EVENT_OUTCOME_RESOLUTION: "English Wikipedia (CC BY-SA 4.0)",
          judgements: "deterministic checks over the supplied figures, with a MiniMax verdict"
        }
      });
    }
    try {
      if (path === "/payment-method" || path.startsWith("/payment-method/")) {
        const subject = readSubject(q, ["card", "number", "pan", "bin", "card_number"]);
        return jsonResponse(await improvedPayment(env, subject, paymentVerify), 200, 10);
      }
      if (path === "/event-outcome/database") return jsonResponse(fixtureDatabase(), 200, 86400);
      if (path === "/event-outcome" || path.startsWith("/event-outcome/")) {
        const subject = readSubject(q, ["event"]);
        if (!subject) return jsonResponse(eventUnresolved(subject, "No event was named. Pass ?event= or ?question=."));
        const key = `ev-v3:${subject}`;
        const hit = MEMO.get(key);
        let body = hit && Date.now() - hit.at < MEMO_TTL_MS ? hit.body : null;
        if (!body) {
          try { body = await wikiResolve(env, subject); }
          catch (err) { body = eventUnresolved(subject, "The public source could not be read or validated at this time.", { detail: String(err).slice(0, 160) }); }
          if (body.resolved) {
            if (MEMO.size > 200) MEMO.clear();
            MEMO.set(key, { at: Date.now(), body });
          }
        }
        return jsonResponse(body, 200, body.resolved ? 10 : 0);
      }
      if (path === "/bot-detect" || path.startsWith("/bot-detect/")) {
        const subject = readSubject(q, ["account", "username", "handle", "profile"]);
        const answer = await sourceBotDetect(subject);
        return jsonResponse(answer, 200, answer.verdict === "bot" ? 10 : 0);
      }
      const commerceRoute = { "/purchase-verify": "COMMERCE_PURCHASE_VERIFY", "/po-verify": "PURCHASE_ORDER_VERIFY", "/invoice-reconcile": "INVOICE_LEDGER_RECONCILE" };
      const hit = Object.keys(commerceRoute).find((p) => path === p || path.startsWith(p + "/"));
      if (hit) {
        const intent = commerceRoute[hit];
        const subject = readSubject(q);
        if (!subject) return jsonResponse(degraded(intent, "No document was supplied. Pass the purchase, purchase order or invoice and its figures as ?question= to verify it.", "no input"), 200, 10);
        return jsonResponse(await memoized(`${intent}:${subject.slice(0, 400)}`, () => commerceVerify(env, intent, subject)), 200, 10);
      }
    } catch (err) {
      const guess = path.includes("payment") ? "PAYMENT_METHOD_VERIFY" : path.includes("event") ? "EVENT_OUTCOME_RESOLUTION" : path.includes("bot") ? "SOCIAL_BOT_DETECTION" : path.includes("invoice") ? "INVOICE_LEDGER_RECONCILE" : path.includes("po-") ? "PURCHASE_ORDER_VERIFY" : "COMMERCE_PURCHASE_VERIFY";
      return jsonResponse(degraded(guess, "The answer for this request could not be produced at this time. The upstream source or the model could not be reached.", err), 200, 10);
    }
    return jsonResponse({ error: "not found", usage: "/payment-method, /purchase-verify, /po-verify, /invoice-reconcile, /event-outcome or /bot-detect" }, 404);
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map
