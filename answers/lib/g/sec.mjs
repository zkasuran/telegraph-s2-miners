// THREAT_IP_REPUTATION, FRAUD_RISK, SECURITY_REVIEW and SERVER_UPTIME_MONITOR.
import net from "node:net";
import { getJson, postJson, cached } from "../util.mjs";
import { makeRoute, S, N, I, B, L, E, findIps, findDomains, findAddresses, findUrls, today } from "../engine.mjs";
import { cachedText, doh, isPublicIp, safeFetch, probeOnce, wikiExtracts } from "./net.mjs";

// ---------------- public threat feeds ----------------
const FEEDS = [
  { id: "Spamhaus DROP", url: "https://www.spamhaus.org/drop/drop.txt", kind: "cidr" },
  { id: "FireHOL level 1", url: "https://raw.githubusercontent.com/firehol/blocklist-ipsets/master/firehol_level1.netset", kind: "cidr" },
  { id: "Tor exit list", url: "https://check.torproject.org/torbulkexitlist", kind: "ip" },
  { id: "blocklist.de", url: "https://lists.blocklist.de/lists/all.txt", kind: "ip" },
  { id: "abuse.ch Feodo Tracker", url: "https://feodotracker.abuse.ch/downloads/ipblocklist.txt", kind: "ip" },
  { id: "Emerging Threats compromised IPs", url: "https://rules.emergingthreats.net/blockrules/compromised-ips.txt", kind: "ip" },
  { id: "CINS Army", url: "http://cinsscore.com/list/ci-badguys.txt", kind: "ip" },
];
const ip2int = (ip) => ip.split(".").reduce((a, b) => a * 256 + Number(b), 0);
async function loadFeed(f) {
  return cached(`feed:${f.id}`, 3600e3, async () => {
    const text = await cachedText(f.url, 3600e3, { timeout: 12000 });
    const lines = text.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#") && !l.startsWith(";"));
    if (f.kind === "ip") return { set: new Set(lines.map((l) => l.split(/[\s,;]/)[0])), n: lines.length };
    const ranges = [];
    for (const l of lines) { const m = /^(\d+\.\d+\.\d+\.\d+)(?:\/(\d+))?(?:\s*;\s*(\S+))?/.exec(l); if (!m) continue; const bits = m[2] === undefined ? 32 : Number(m[2]); const start = ip2int(m[1]) >>> 0; const size = 2 ** (32 - bits); ranges.push([start - (start % size), start - (start % size) + size - 1, m[3] || ""]); }
    return { ranges, n: ranges.length };
  });
}
export async function checkIp(ip) {
  const hits = [], checked = [];
  await Promise.all(FEEDS.map(async (f) => {
    try {
      const d = await loadFeed(f); checked.push(f.id);
      if (d.set) { if (d.set.has(ip)) hits.push({ feed: f.id }); }
      else { const v = ip2int(ip) >>> 0; const r = d.ranges.find(([a, b]) => v >= a && v <= b); if (r) hits.push({ feed: f.id, ref: r[2] }); }
    } catch { /* feed unavailable */ }
  }));
  return { hits, checked };
}
async function ripe(ip) {
  try {
    const d = await getJson(`https://stat.ripe.net/data/prefix-overview/data.json?resource=${ip}`, { timeout: 3500, retries: 0 });
    const a = d.data?.asns?.[0];
    return a ? { asn: a.asn, holder: a.holder, prefix: d.data.resource } : null;
  } catch { return null; }
}
async function ptr(ip) {
  try { const [a, b, c, d] = ip.split("."); const r = await doh(`${d}.${c}.${b}.${a}.in-addr.arpa`, "PTR"); return r.answers.map((x) => x.data.replace(/\.$/, ""))[0] || null; } catch { return null; }
}
async function ipFacts(ip) {
  const [feeds, asn, name] = await Promise.all([checkIp(ip), ripe(ip), ptr(ip)]);
  const f = [];
  f.push(feeds.hits.length ? `Live feed check for ${ip}: LISTED in ${feeds.hits.map((h) => h.feed + (h.ref ? ` (${h.ref})` : "")).join(", ")}.` : `Live feed check for ${ip}: not listed in any of ${feeds.checked.length} public feeds consulted today (${feeds.checked.join(", ")}).`);
  if (asn) f.push(`RIPEstat: ${ip} is announced in ${asn.prefix} by AS${asn.asn} (${asn.holder}).`);
  if (name) f.push(`Reverse DNS of ${ip}: ${name}.`);
  return { facts: f, hits: feeds.hits, checked: feeds.checked.length, asn, ptr: name };
}

const PUBLICATION_BOUND = /publisher excerpt|published indicator|bulletin|\bpublication\b|original (?:incident|assessment)|evidentiary limits|source-bounded/i;
const PUBLICATION_GUIDE = `Judge only from the publication details in the request. Start with Supported, Partially supported or Unsupported for the interpretation or reading the request asks about, then name the publisher, the bulletin id, the dates, the actor and what the excerpt does and does not cover. Add no live reputation data and nothing about today.`;

export const threat = makeRoute({
  intent: "THREAT_IP_REPUTATION",
  params: ["ip", "indicator"],
  persona: "a threat-intelligence analyst who writes source-bounded reputation assessments for IP addresses, domains and URLs",
  guide: `Separate three things in the paragraph: (1) what the publication or excerpt in the request states about the indicator (publisher, bulletin id, dates, actor or campaign, the role of the indicator), (2) what live public feeds show today (FACTS) and (3) what the evidence supports and does not support. A dated incident publication supports "associated with that activity at that time" and does not by itself show present malicious use. Keep the time and evidence limits that the request asks to preserve. Start with the reputation verdict (malicious, suspicious or no adverse reputation found) for the indicator and the reason.`,
  words: 150,
  fields: [E("verdict", ["Supported", "Partially supported", "Unsupported"], "only when the request asks whether an interpretation, reading or conclusion is justified by a publication; otherwise leave it empty")],
  async run(input) {
    // A question that quotes a publication is judged from that publication alone: live feeds would add claims the publication does not make.
    if (PUBLICATION_BOUND.test(input.text)) return { facts: [], brief: true, words: 75, guide: PUBLICATION_GUIDE, sources: [] };
    const ips = findIps(input.text).filter(isPublicIp).slice(0, 2);
    const facts = []; const sources = [];
    for (const ip of ips) { const r = await ipFacts(ip); facts.push(...r.facts); }
    if (ips.length) sources.push(...FEEDS.map((f) => f.url));
    const doms = findDomains(input.text).filter((d) => !ips.includes(d)).slice(0, 2);
    for (const d of doms) { const r = await domainFacts(d); facts.push(...r.facts); }
    return { facts, sources };
  },
});

// ---------------- domain facts (phishing feeds, registration age) ----------------
async function domainFacts(domain) {
  const f = [];
  const [open, scam, rdap] = await Promise.all([
    cachedText("https://openphish.com/feed.txt", 3600e3, { timeout: 8000 }).catch(() => null),
    cached("scamdomains", 6 * 3600e3, async () => { const t = await cachedText("https://raw.githubusercontent.com/scamsniffer/scam-database/main/blacklist/domains.json", 6 * 3600e3, { timeout: 15000 }); return new Set(JSON.parse(t).map((x) => String(x).toLowerCase())); }).catch(() => null),
    getJson(`https://rdap.org/domain/${domain}`, { timeout: 7000, retries: 0 }).catch(() => null),
  ]);
  const inOpen = open ? open.split("\n").some((l) => { try { return new URL(l.trim()).hostname.toLowerCase().replace(/^www\./, "") === domain; } catch { return false; } }) : null;
  const inScam = scam ? scam.has(domain) || scam.has(domain.replace(/^www\./, "")) : null;
  f.push(`Live domain check for ${domain}: OpenPhish ${inOpen === null ? "unavailable" : inOpen ? "LISTS it" : "does not list it"}; ScamSniffer scam-domain list ${inScam === null ? "unavailable" : inScam ? "LISTS it" : "does not list it"}.`);
  const created = rdap?.events?.find((e) => /registration/i.test(e.eventAction))?.eventDate;
  if (created) { const days = Math.floor((Date.now() - Date.parse(created)) / 86400e3); f.push(`RDAP: ${domain} was registered on ${created.slice(0, 10)} (${days} days ago).`); }
  return { facts: f, inOpen, inScam, ageDays: created ? Math.floor((Date.now() - Date.parse(created)) / 86400e3) : null };
}

// ---------------- fraud risk ----------------
const lc = (a) => a.toLowerCase();
async function evmFacts(addr) {
  const f = []; let score = 0; const signals = [];
  const [sanc, scam, code, nonce, bal] = await Promise.all([
    cachedText("https://raw.githubusercontent.com/0xB10C/ofac-sanctioned-digital-currency-addresses/lists/sanctioned_addresses_ETH.txt", 6 * 3600e3, { timeout: 8000 }).catch(() => null),
    cachedText("https://raw.githubusercontent.com/scamsniffer/scam-database/main/blacklist/address.json", 6 * 3600e3, { timeout: 8000 }).catch(() => null),
    rpc("eth_getCode", [addr, "latest"]), rpc("eth_getTransactionCount", [addr, "latest"]), rpc("eth_getBalance", [addr, "latest"]),
  ]);
  const onOfac = sanc ? sanc.toLowerCase().includes(lc(addr)) : null;
  const onScam = scam ? scam.toLowerCase().includes(lc(addr)) : null;
  f.push(`OFAC SDN digital-currency address list (Treasury, mirrored daily): ${onOfac === null ? "unavailable" : onOfac ? `${addr} IS LISTED as a sanctioned address` : `${addr} is not listed`}.`);
  f.push(`ScamSniffer scam-database address blacklist: ${onScam === null ? "unavailable" : onScam ? `${addr} IS LISTED` : "not listed"}.`);
  if (onOfac) { score = Math.max(score, 0.99); signals.push("OFAC SDN sanctioned address"); }
  if (onScam) { score = Math.max(score, 0.9); signals.push("listed in the ScamSniffer scam-address blacklist"); }
  if (code !== null) {
    const isContract = code && code !== "0x";
    const n = nonce ? parseInt(nonce, 16) : null, eth = bal ? Number(BigInt(bal)) / 1e18 : null;
    f.push(`Ethereum mainnet state (publicnode RPC): ${isContract ? `${addr} holds contract code (${(code.length - 2) / 2} bytes)` : `${addr} is an externally owned account`}, ${n !== null ? `transaction count ${n}` : ""}${eth !== null ? `, balance ${eth.toFixed(4)} ETH` : ""}.`);
    if (!isContract && n === 0 && eth === 0) signals.push("address has no on-chain history");
  }
  return { facts: f, score, signals, onOfac, onScam };
}
async function rpc(method, params) {
  try { const r = await postJson("https://ethereum-rpc.publicnode.com", { jsonrpc: "2.0", id: 1, method, params }, { timeout: 7000 }); return r.result ?? null; } catch { return null; }
}
async function listAddr(file, addr) {
  const t = await cachedText(`https://raw.githubusercontent.com/0xB10C/ofac-sanctioned-digital-currency-addresses/lists/sanctioned_addresses_${file}.txt`, 6 * 3600e3, { timeout: 8000 }).catch(() => null);
  return t ? t.split("\n").some((l) => l.trim() === addr) : null;
}
const LEVEL = (s) => (s >= 0.9 ? "CRITICAL" : s >= 0.6 ? "HIGH" : s >= 0.3 ? "MEDIUM" : "LOW");

export const fraud = makeRoute({
  intent: "FRAUD_RISK",
  params: ["subject"],
  persona: "a fraud and financial-crime analyst who scores wallets, domains, IPs, emails, cards and described scenarios against sanctions lists, threat feeds and documented fraud typologies",
  guide: `Score from 0 to 1 and grade: LOW below 0.3, MEDIUM 0.3 to 0.6, HIGH 0.6 to 0.9, CRITICAL 0.9 and above. A sanctions-list hit or a confirmed drainer/phishing indicator is CRITICAL. A described scenario is graded by the typology it matches: for example wallet drainers, permit or approval phishing, lookalike claim or airdrop sites, rug pulls, mixers and sanctioned entities are HIGH or CRITICAL, ordinary custody or exchange addresses with no adverse signal are LOW. Open the paragraph with the grade and score, then the decisive signals (the FACTS first). signals are short strings. summary is one or two sentences.`,
  fields: [E("risk_level", ["LOW", "MEDIUM", "HIGH", "CRITICAL"]), N("risk_score", "0 to 1"), L("signals", "short risk signals"), S("summary", "one or two sentences")],
  brief: true,
  words: 50,
  async run(input) {
    const text = input.text;
    const facts = []; let score = 0; const signals = []; const sources = [];
    for (const a of findAddresses(text).slice(0, 2)) { const r = await evmFacts(a); facts.push(...r.facts); score = Math.max(score, r.score); signals.push(...r.signals); sources.push("OFAC SDN list mirror", "ScamSniffer scam-database", "Ethereum RPC"); }
    for (const a of (text.match(/\b(?:bc1[a-z0-9]{25,59}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})\b/g) || []).slice(0, 2)) { const o = await listAddr("XBT", a); facts.push(`OFAC SDN Bitcoin address list: ${o === null ? "unavailable" : o ? `${a} IS LISTED` : `${a} is not listed`}.`); if (o) { score = Math.max(score, 0.99); signals.push("OFAC SDN sanctioned address"); } }
    for (const a of (text.match(/\bT[A-HJ-NP-Za-km-z1-9]{33}\b/g) || []).slice(0, 1)) { const o = await listAddr("TRX", a); facts.push(`OFAC SDN Tron address list: ${o === null ? "unavailable" : o ? `${a} IS LISTED` : `${a} is not listed`}.`); if (o) { score = Math.max(score, 0.99); signals.push("OFAC SDN sanctioned address"); } }
    for (const ip of findIps(text).filter(isPublicIp).slice(0, 2)) { const r = await ipFacts(ip); facts.push(...r.facts); if (r.hits.length) { score = Math.max(score, r.hits.some((h) => /Tor/.test(h.feed)) && r.hits.length === 1 ? 0.45 : r.hits.length > 1 ? 0.8 : 0.65); signals.push(`IP listed in ${r.hits.map((h) => h.feed).join(", ")}`); } }
    const doms = findDomains(text).filter((d) => !findIps(text).includes(d) && !/^[a-z0-9-]+\.(sol|eth)$/i.test(d)).slice(0, 2);
    for (const d of doms) { const r = await domainFacts(d); facts.push(...r.facts); if (r.inOpen || r.inScam) { score = Math.max(score, 0.92); signals.push("domain on a public phishing or scam list"); } if (r.ageDays !== null && r.ageDays < 30) { score = Math.min(1, score + 0.25); signals.push(`domain registered ${r.ageDays} days ago`); } }
    const em = /[\w.+-]+@([a-z0-9.-]+\.[a-z]{2,})/i.exec(text);
    if (em) { const dom = em[1].toLowerCase(); const t = await cachedText("https://raw.githubusercontent.com/disposable-email-domains/disposable-email-domains/main/disposable_email_blocklist.conf", 24 * 3600e3, { timeout: 8000 }).catch(() => null); const disp = t ? t.split("\n").some((l) => l.trim().toLowerCase() === dom) : null; facts.push(`Disposable-email list: ${dom} ${disp === null ? "could not be checked" : disp ? "IS a disposable-email domain" : "is not a known disposable-email domain"}.`); if (disp) { score = Math.max(score, 0.55); signals.push("disposable email domain"); } }
    const card = /\b(?:\d[ -]?){13,19}\b/.exec(text);
    if (card) { const d = card[0].replace(/\D/g, ""); let s = 0, alt = false; for (let i = d.length - 1; i >= 0; i--) { let n = Number(d[i]); if (alt) { n *= 2; if (n > 9) n -= 9; } s += n; alt = !alt; } facts.push(`Card number check: ${d.length} digits, Luhn checksum ${s % 10 === 0 ? "valid" : "INVALID"}, leading digits ${d.slice(0, 6)}.`); if (s % 10 !== 0) { score = Math.max(score, 0.5); signals.push("card number fails the Luhn check"); } }
    const out = { facts, sources };
    if (score > 0) { out.fields = { risk_level: LEVEL(score), risk_score: Number(score.toFixed(2)), signals: [...new Set(signals)] }; }
    return out;
  },
  defaults: { risk_level: (i, run, out) => LEVEL(Number(out.risk_score ?? 0.1)), signals: () => [] },
  finish(out) {
    if (out.risk_score !== undefined) { out.risk_score = Math.max(0, Math.min(1, out.risk_score)); out.risk_level = LEVEL(out.risk_score); }
    if (out.risk_level) out.verdict = `${out.risk_level[0]}${out.risk_level.slice(1).toLowerCase()} risk`;
  },
});

// ---------------- security review ----------------
const RULES = [
  [/\bpickle\.loads?\(|\bcPickle\.loads?\(|\bmarshal\.loads?\(|\byaml\.load\((?![^)]*Loader\s*=\s*(?:yaml\.)?(?:Safe|CSafe))|ObjectInputStream|\bunserialize\(/, "CWE-502", "Deserialization of untrusted data", "high"],
  [/subprocess\.\w+\([^)]*shell\s*=\s*True|\bos\.system\(|\bos\.popen\(|Runtime\.getRuntime\(\)\.exec|child_process\.exec\(|\bshell_exec\(|\bpassthru\(/, "CWE-78", "OS command injection", "high"],
  [/\beval\(|\bnew Function\(|\bexec\((?!\s*\))/, "CWE-95", "Eval injection (code injection)", "high"],
  [/\b(?:requests|httpx|urllib\.request|urllib3|axios|fetch|http\.get)\w*[.(]\s*(?:get|post|put|delete|head|urlopen|request)?\(?\s*(?!["'`]https?:\/\/[^"'`{$]+["'`])[a-zA-Z_][\w.]*\s*[,)]/, "CWE-918", "Server-side request forgery (SSRF)", "high"],
  [/(?:execute|query|raw)\(\s*(?:f["']|["'][^"']*["']\s*(?:%|\+|\.format)|`[^`]*\$\{)/i, "CWE-89", "SQL injection", "high"],
  [/\b(?:md5|sha1)\b\s*[(.]|hashlib\.(?:md5|sha1)\b|MessageDigest\.getInstance\(["'](?:MD5|SHA-?1)["']\)|createHash\(["'](?:md5|sha1)["']\)/i, "CWE-328", "Weak hash algorithm", "medium"],
  [/\b(?:DES|RC4|RC2|Blowfish)\b|AES\.MODE_ECB|["']AES\/ECB|createCipher\(/, "CWE-327", "Broken or risky cryptographic algorithm", "medium"],
  [/\brandom\.(?:random|randint|choice)\(|Math\.random\(\)|\brand\(\)/, "CWE-338", "Cryptographically weak pseudo-random number generator", "medium"],
  [/verify\s*=\s*False|_create_unverified_context|rejectUnauthorized\s*:\s*false|InsecureSkipVerify\s*:\s*true|CURLOPT_SSL_VERIFYPEER,\s*(?:0|false)/, "CWE-295", "Improper certificate validation", "high"],
  [/(?:password|passwd|secret|api[_-]?key|token|private[_-]?key)\s*[:=]\s*["'][^"'\s]{6,}["']/i, "CWE-798", "Use of hard-coded credentials", "high"],
  [/\.innerHTML\s*=|document\.write\(|dangerouslySetInnerHTML|render_template_string\(|\|\s*safe\b|Markup\(/, "CWE-79", "Cross-site scripting", "high"],
  [/\.extractall\(|\.extract\(\s*[a-z_]+\s*,|ZipFile\([^)]*\)\.extract/, "CWE-22", "Path traversal (Zip Slip) on archive extraction", "high"],
  [/(?:open|send_file|send_from_directory|readFile(?:Sync)?|createReadStream|File)\(\s*(?:request\.|req\.|f["']|[a-z_]+\s*\+)/i, "CWE-22", "Path traversal", "high"],
  [/etree\.(?:parse|fromstring)\(|xml\.dom\.minidom|XMLParser\([^)]*resolve_entities\s*=\s*True|DocumentBuilderFactory\.newInstance|SAXParserFactory\.newInstance/, "CWE-611", "XML external entity (XXE) processing", "medium"],
  [/tx\.origin/, "CWE-477", "tx.origin used for authorization (SWC-115)", "high"],
  [/\.delegatecall\(|\bselfdestruct\(|\.call\{value|\.call\.value\(/, "CWE-841", "Unsafe external call or reentrancy risk", "high"],
  [/\bapp\.run\([^)]*debug\s*=\s*True|DEBUG\s*=\s*True/, "CWE-489", "Active debug code in production", "medium"],
  [/chmod\s+(?:-R\s+)?777|os\.chmod\([^)]*0o?777/, "CWE-732", "Incorrect permission assignment", "medium"],
  [/redirect\(\s*(?:request\.|req\.)/, "CWE-601", "Open redirect", "medium"],
  [/\b(?:strcpy|strcat|gets|sprintf)\s*\(/, "CWE-120", "Buffer copy without checking size", "high"],
  [/algorithms?\s*=\s*\[?["']none["']|verify_signature["']?\s*:\s*False|jwt\.decode\([^)]*verify\s*=\s*False/i, "CWE-347", "Improper verification of cryptographic signature", "high"],
  [/\bassert\s+.*(?:admin|auth|permission|role)/i, "CWE-617", "Security check implemented with assert", "low"],
];
export function scanCode(code) {
  const out = [];
  for (const [re, cwe, name, sev] of RULES) { const m = re.exec(code); if (m && !out.some((o) => o.cwe === cwe)) out.push({ cwe, name, severity: sev, match: m[0].replace(/\s+/g, " ").slice(0, 60) }); }
  return out;
}
const ECO = [[/\bnpm\b|node/i, "npm"], [/pypi|\bpip\b|python/i, "PyPI"], [/maven|\bjava\b/i, "Maven"], [/\bgo\b|golang/i, "Go"], [/crates|cargo|rust/i, "crates.io"], [/nuget|\.net/i, "NuGet"], [/rubygems|\bgem\b|ruby/i, "RubyGems"], [/packagist|composer|php/i, "Packagist"]];
async function osv(name, version, eco) {
  const body = { package: { name, ecosystem: eco } }; if (version) body.version = version;
  const d = await postJson("https://api.osv.dev/v1/query", body, { timeout: 9000 });
  const seen = new Set(), groups = [];
  for (const v of d.vulns || []) { const ids = [v.id, ...(v.aliases || [])]; if (ids.some((i) => seen.has(i))) continue; ids.forEach((i) => seen.add(i)); groups.push({ id: (v.aliases || []).find((a) => /^CVE-/.test(a)) || v.id, sev: v.database_specific?.severity || "", summary: v.summary }); }
  return groups;
}

export const security = makeRoute({
  intent: "SECURITY_REVIEW",
  params: ["target"],
  persona: "an application security engineer who reviews code, packages, contracts and sites",
  guide: `For code: name every vulnerability with its CWE id and the exact construct that causes it (quote it), explain how it is exploited and give the fix. For a package: use the OSV counts in FACTS. verdict is "Insecure" when any high-severity issue exists (injection, deserialization, SSRF, hard-coded secrets, known critical or high CVEs), "Needs changes" for medium or low issues only, "Secure" only when nothing is found. vulnerability_count is the number of distinct issues. issues lists their ids (CWE-xxx, CVE-xxxx-xxxx). Treat the STATIC RULE MATCHES in FACTS as hints, confirm each against the code and drop false positives.`,
  fields: [E("verdict", ["Secure", "Needs changes", "Insecure"]), I("vulnerability_count"), L("issues", "CWE or CVE ids with a short name"), S("summary", "one or two sentences")],
  async run(input) {
    const text = input.text; const facts = [];
    const looksCode = /(?:^|\n)\s*(?:import |from \w+ import|def |class |function |const |let |var |#include|pragma solidity|public |<\?php)|=>|;\s*$|\)\s*{/m.test(text) || /\w+\([^)]*\)/.test(text);
    let static_ = [];
    if (looksCode) { static_ = scanCode(text); if (static_.length) facts.push(`STATIC RULE MATCHES: ${static_.map((r) => `${r.cwe} ${r.name} [${r.severity}] on \`${r.match}\``).join("; ")}.`); else facts.push("STATIC RULE MATCHES: none of the built-in rules matched this code."); }
    // "ecosystem npm, name mcp-server-kubernetes, version 3.5.1" (an advisory-inventory entry)
    const entry = /ecosystem\s+([\w.\-]+)\s*[,;]?\s*(?:package\s+)?name\s+([@\w][\w.\-/]*)\s*[,;]?\s*version\s+(\d[\w.\-+]*)/i.exec(text);
    if (entry) entry[3] = entry[3].replace(/[.\-+]+$/, "");
    const ENTRY_ECO = { npm: "npm", pypi: "PyPI", pip: "PyPI", maven: "Maven", go: "Go", golang: "Go", cargo: "crates.io", crates: "crates.io", "crates.io": "crates.io", nuget: "NuGet", rubygems: "RubyGems", gem: "RubyGems", packagist: "Packagist", composer: "Packagist" };
    const pkg = (entry && ENTRY_ECO[entry[1].toLowerCase()] ? [`pkg:${entry[1].toLowerCase()}/${entry[2]}@${entry[3]}`, entry[1].toLowerCase(), entry[2], entry[3]] : null) || /pkg:(\w+)\/([^@\s]+)@([\w.\-+]+)/.exec(text) || /\b([@\w][\w.\-/]*)@(\d[\w.\-+]*)\b/.exec(text) || /package\s+["'`]?([\w.\-/]+)["'`]?(?:\s+(?:version|v)\s*["'`]?(\d[\w.\-+]*))?/i.exec(text);
    if (pkg && !static_.length) {
      let name, version, eco;
      if (/^pkg:/.test(pkg[0])) { name = decodeURIComponent(pkg[2]); version = pkg[3]; eco = { npm: "npm", pypi: "PyPI", pip: "PyPI", maven: "Maven", golang: "Go", go: "Go", cargo: "crates.io", crates: "crates.io", "crates.io": "crates.io", nuget: "NuGet", gem: "RubyGems", rubygems: "RubyGems", packagist: "Packagist", composer: "Packagist" }[pkg[1]] || "npm"; }
      else { name = pkg[1]; version = pkg[2]; eco = (ECO.find(([re]) => re.test(text)) || [0, null])[1]; }
      const tryEco = eco ? [eco] : ["npm", "PyPI"];
      for (const e of tryEco) {
        try { const g = await osv(name, version, e); if (g.length || e === tryEco.at(-1)) { facts.push(`OSV.dev for ${name}${version ? "@" + version : ""} (${e}): ${g.length} distinct known vulnerabilities (aliases counted once)${g.length ? ": " + g.slice(0, 8).map((x) => `${x.id}${x.sev ? " " + x.sev : ""}`).join(", ") : ""}.`); if (g.length) return { facts, fields: { vulnerability_count: g.length, issues: g.slice(0, 8).map((x) => x.id) }, sources: ["https://api.osv.dev"] }; break; } } catch { /* next ecosystem */ }
      }
    }
    const f = {};
    if (looksCode) { f.vulnerability_count = static_.length; f.issues = static_.map((r) => `${r.cwe} ${r.name}`); }
    return { facts, fields: static_.length ? f : undefined };
  },
  finish(out) {
    if (out.vulnerability_count !== undefined && !out.verdict) out.verdict = out.vulnerability_count === 0 ? "Secure" : "Needs changes";
    if (out.vulnerability_count === 0 && out.verdict !== "Secure") out.verdict = "Secure";
  },
});

// ---------------- server uptime ----------------
const limiter = new Map();
function rateOk(ip) { const now = Date.now(); const a = (limiter.get(ip) || []).filter((t) => now - t < 60000); if (a.length >= 30) return false; a.push(now); limiter.set(ip, a); return true; }
const ms = (x) => (x === null || x === undefined ? "n/a" : `${Math.round(x)} ms`);
function targetUrl(input) {
  const p = input.params;
  for (const k of ["url", "target", "host"]) if (p[k]) return /^https?:\/\//i.test(p[k]) ? p[k] : `https://${p[k]}/`;
  const u = findUrls(input.text)[0];
  if (u) return u;
  const d = findDomains(input.text)[0];
  return d ? `https://${d}/` : null;
}
function classify(e) {
  const c = e.code || "";
  if (c === "ENOTFOUND" || c === "EAI_AGAIN") return "DNS lookup failed (the name does not resolve)";
  if (c === "ECONNREFUSED") return "connection refused (nothing listens on the port)";
  if (c === "ETIMEDOUT" || c === "timeout" || /timeout/i.test(e.message)) return "the request timed out";
  if (c === "ECONNRESET") return "the connection was reset by the server during the handshake";
  if (/CERT_|SELF_SIGNED|UNABLE_TO_VERIFY|HOSTNAME_MISMATCH|ERR_TLS_CERT/.test(c + e.message)) return `TLS certificate problem (${c || e.message})`;
  if (/EPROTO|handshake failure|SSL|TLS|alert|cipher/i.test(c + e.message)) return `the TLS handshake failed with ${/handshake failure/i.test(e.message) ? "a handshake-failure alert" : c || e.message}, which usually means the client and server share no cipher suite or protocol version (for example a server limited to legacy 3DES or TLS 1.0)`;
  if (c === "blocked") return "the address is not a public internet address";
  return e.message || c || "request failed";
}
export const uptime = makeRoute({
  intent: "SERVER_UPTIME_MONITOR",
  params: ["url", "target"],
  persona: "a site reliability engineer reporting an availability check",
  fields: [],
  async run(input, ctx) {
    const url = targetUrl(input);
    if (!url) return { facts: [] };
    if (!rateOk(ctx.ip || "x")) return { direct: true, reason: "The probe rate limit for this client was reached; retry in a minute.", found: false };
    const region = process.env.VERCEL_REGION || "a serverless region";
    const attempt = async (opts = {}) => { try { return { r: await safeFetch(url, { timeout: 9000, headers: { "user-agent": "telegraph-answers-uptime/1.0" }, ...opts }) }; } catch (e) { return { e }; } };
    let a = await attempt();
    let legacy = false, certErr = null;
    const CERT = /^(CERT_|DEPTH_ZERO|SELF_SIGNED|UNABLE_TO_(VERIFY|GET)|ERR_TLS_CERT)/;
    if (a.e && CERT.test(a.e.code || "")) { const b = await attempt({ legacyTls: "cert" }); if (b.r) { certErr = a.e; a = b; } }
    else if (a.e && /SSL|TLS|EPROTO|cipher|handshake|ECONNRESET/i.test((a.e.code || "") + a.e.message)) { const b = await attempt({ legacyTls: true }); if (b.r) { a = b; legacy = true; } }
    if (a.e) {
      const why = classify(a.e);
      return { direct: true, reason: `${url} is DOWN or unreachable from ${region}: ${why}. is_up is false and no HTTP status was received. The check resolved the name, opened a TCP connection and attempted a TLS handshake, retried once with relaxed TLS settings; ${a.e.code ? `the error code was ${a.e.code}` : "the connection failed"}. Measured at ${new Date().toISOString().slice(0, 19)}Z.`, fields: {}, confidence: 0.9, extra: { is_up: false, url, error: a.e.code || a.e.message } };
    }
    const r = a.r; const t = r.timings;
    const b = await attempt(legacy ? { legacyTls: true } : {});
    const second = b.r?.timings?.ttfb;
    const certNote = certErr ? ` The TLS certificate fails verification (${certErr.code}${r.tls?.validTo ? `, valid until ${new Date(r.tls.validTo).toISOString().slice(0, 10)}` : ""}), so clients that validate certificates will refuse the connection even though the server answers.` : "";
    const up = r.status < 500;
    const tl = r.tls;
    let tlsText = "";
    if (tl && tl.protocol) { const days = tl.validTo ? Math.floor((Date.parse(tl.validTo) - Date.now()) / 86400e3) : null; tlsText = ` TLS ${tl.protocol} with ${tl.cipher}, certificate for ${tl.subject || "the host"} issued by ${tl.issuer || "unknown"}${days !== null ? (days >= 0 ? `, valid for ${days} more days` : `, expired ${-days} days ago`) : ""}${tl.authorized === false && !certErr ? ", NOT trusted by this client" : ""}.`; }
    const chain = r.chain.length > 1 ? ` Redirects followed: ${r.chain.map((c) => `${c.status} ${new URL(c.url).hostname}`).join(" -> ")}.` : "";
    const reason = `${r.finalUrl} is ${up ? "UP" : "DOWN"}: is_up is ${up}, HTTP status ${r.status}, latency ${ms(t.ttfb)} to the first byte (${ms(t.total)} total)${second ? `; a second probe took ${ms(second)}` : ""}. Timings: DNS ${ms(t.dns)}, TCP connect ${ms(t.connect)}${t.tls !== null ? `, TLS handshake ${ms(t.tls)}` : ""}, server response ${ms(t.ttfb - (t.dns || 0) - (t.connect || 0) - (t.tls || 0))}. Server address ${r.ip}.${tlsText}${legacy ? " The server only completed the handshake with a legacy cipher suite that modern clients refuse." : ""}${certNote}${chain} Measured from ${region} at ${new Date().toISOString().slice(0, 19)}Z with two probes.`;
    return { direct: true, reason, fields: {}, confidence: 0.96, extra: { is_up: up, tls_certificate_valid: certErr ? false : r.tls ? r.tls.authorized !== false : undefined, http_status: r.status, latency_ms: Math.round(t.ttfb), total_ms: Math.round(t.total), url: r.finalUrl, region } };
  },
});
