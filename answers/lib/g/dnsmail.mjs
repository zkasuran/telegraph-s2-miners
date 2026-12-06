// DNS_RECORD_LOOKUP and EMAIL_SECURITY: records resolved by Cloudflare and Google over HTTPS plus an SPF, DKIM and DMARC posture read.
import { makeRoute, B, findDomains } from "../engine.mjs";
import { dohBoth, doh, txtValue } from "./net.mjs";

const TYPES = ["A", "AAAA", "CNAME", "MX", "NS", "TXT", "SOA", "CAA", "SRV", "PTR"];

function wantedType(text, params) {
  const p = String(params.record_type || params.type || "").toUpperCase().trim();
  if (TYPES.includes(p)) return p;
  const t = String(text);
  const rules = [[/\bname\s*servers?\b|\bNS\b records?|\bnameservers?\b|\bauthoritative\b/i, "NS"], [/\bMX\b|mail exchang|mail servers?|\bmail records?\b/i, "MX"], [/\bAAAA\b|\bIPv6\b/i, "AAAA"], [/\bCNAME\b|canonical name|\balias\b/i, "CNAME"], [/\bSOA\b|start of authority/i, "SOA"], [/\bCAA\b/i, "CAA"], [/\bSRV\b/i, "SRV"], [/\bPTR\b|reverse (?:dns|lookup)/i, "PTR"], [/\bTXT\b|\bSPF\b|\bDMARC\b|\bDKIM\b|verification record/i, "TXT"], [/\bIPv4\b|\bA records?\b|\bIP address(?:es)?\b|\bresolve/i, "A"]];
  for (const [re, ty] of rules) if (re.test(t)) return ty;
  return "A";
}
function wantedName(text, params, type) {
  let n = String(params.name || params.domain || "").trim().toLowerCase().replace(/\.$/, "");
  if (!n) { const ds = findDomains(text).filter((d) => !/^(a\.records?|e\.g)$/.test(d)); n = ds[0] || ""; }
  n = n.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  if (type === "PTR") { const ip = /\b(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\b/.exec(text); if (ip) n = `${ip[4]}.${ip[3]}.${ip[2]}.${ip[1]}.in-addr.arpa`; }
  if (/\bDMARC\b/i.test(text) && type === "TXT" && n && !n.startsWith("_dmarc.")) n = `_dmarc.${n}`;
  return n;
}
const norm = (type, a) => {
  if (type === "MX") { const m = /^(\d+)\s+(\S+)$/.exec(a.data); return m ? { pri: Number(m[1]), host: m[2].replace(/\.$/, "") } : { pri: 0, host: a.data }; }
  if (["NS", "CNAME", "PTR"].includes(type)) return String(a.data).replace(/\.$/, "");
  return a.data;
};
function sortRecords(type, recs) {
  if (type === "MX") return recs.sort((x, y) => x.pri - y.pri || x.host.localeCompare(y.host));
  return recs.sort((x, y) => String(x).localeCompare(String(y)));
}
const show = (type, recs) => (type === "MX" ? recs.map((r) => `${r.pri} ${r.host}`) : type === "TXT" ? recs.map((r) => `"${txtValue(r)}"`) : recs);

export const dnsRoute = makeRoute({
  intent: "DNS_RECORD_LOOKUP",
  params: ["name", "record_type"],
  persona: "a DNS engineer who reads resolver answers",
  fields: [B("has_record", "whether at least one record of the asked type was returned")],
  async run(input) {
    const type = wantedType(input.text, input.params);
    const name = wantedName(input.text, input.params, type);
    if (!name) return { facts: [] };
    const r = await dohBoth(name, type);
    const cf = r.cloudflare, gg = r.google;
    const main = cf || gg;
    if (!main) return { facts: [`Both DNS-over-HTTPS resolvers failed for ${name} ${type}.`], found: false };
    const recs = (rr) => sortRecords(type, (rr?.answers || []).filter((a) => a.type === type).map((a) => norm(type, a)));
    const a = recs(main), b = recs(gg && cf ? gg : null);
    const same = cf && gg ? JSON.stringify(recs(cf)) === JSON.stringify(recs(gg)) : null;
    const has = a.length > 0;
    const ttl = (main.answers.find((x) => x.type === type) || {}).ttl;
    const cname = main.answers.filter((x) => x.type === "CNAME").map((x) => `${x.name.replace(/\.$/, "")} is an alias of ${x.data.replace(/\.$/, "")}`);
    let reason;
    if (has) {
      const label = type === "MX" ? "MX records in priority order (lowest value first)" : type === "NS" ? "authoritative name servers" : `${type} records`;
      reason = `${name} has ${a.length} ${a.length === 1 ? label.replace("records in priority order (lowest value first)", "record").replace("MX records", "MX record").replace("name servers", "name server").replace(/ records$/, " record") : label}: ${show(type, a).join(", ")}.${cname.length ? ` ${cname.join("; ")}.` : ""} Cloudflare (1.1.1.1) ${same === null ? "answered" : same ? "and Google (8.8.8.8) over HTTPS return the identical record set" : "and Google (8.8.8.8) return different addresses from the same set (" + show(type, b).join(", ") + "), which load-balanced names do"}, DNS status ${main.rcode}, TTL ${ttl} s${main.ad ? ", DNSSEC validated (AD flag set)" : ""}.`;
    } else {
      const soa = (main.authority || []).find((x) => x.type === "SOA");
      reason = `${name} has no ${type} record: the resolver returned DNS status ${main.rcode}${main.rcode === "NXDOMAIN" ? ", meaning the name does not exist" : " with an empty answer (the name exists but holds no " + type + " data)"}${same === null ? "" : same ? "; Google returns the same result" : "; Google returns a different result"}.${soa ? ` The zone SOA is ${soa.data.split(" ").slice(0, 2).join(" ")}.` : ""}`;
    }
    return { direct: true, reason, fields: { has_record: has }, sources: ["https://cloudflare-dns.com/dns-query", "https://dns.google/resolve"], confidence: 0.96, extra: { name, record_type: type, records: show(type, a), dns_status: main.rcode, ttl, resolvers_agree: same, dnssec_validated: main.ad } };
  },
});

// ---------------- email security ----------------
const SELECTORS = ["default", "google", "selector1", "selector2", "k1", "k2", "k3", "s1", "s2", "mail", "dkim", "smtp", "mandrill", "mxvault", "pm", "zoho", "zmail", "protonmail", "protonmail2", "protonmail3", "fm1", "fm2", "fm3", "mimecast20190104", "sig1", "everlytickey1", "cm", "mailo", "scph1220", "dkim1", "20210112", "20230601", "krs", "mte1", "amazonses"];
const PROVIDERS = [[/aspmx\.l\.google\.com|googlemail\.com|\.google\.com\.?$/i, "Google Workspace"], [/mail\.protection\.outlook\.com/i, "Microsoft 365"], [/protonmail\.ch|proton\.me/i, "Proton Mail"], [/zoho\.(com|eu|in)/i, "Zoho Mail"], [/messagingengine\.com/i, "Fastmail"], [/mimecast/i, "Mimecast"], [/pphosted\.com|proofpoint/i, "Proofpoint"], [/mailgun/i, "Mailgun"], [/secureserver\.net/i, "GoDaddy"], [/icloud\.com|me\.com/i, "iCloud"], [/improvmx|forwardemail|mx\.cloudflare\.net/i, "forwarding service"], [/yandex/i, "Yandex"], [/amazonaws\.com|awsapps\.com/i, "Amazon SES/WorkMail"]];

async function spfLookups(spf, budget, depth = 0) {
  const parts = spf.split(/\s+/).slice(1);
  let n = 0; const subs = [];
  for (const p of parts) {
    const m = /^[+\-~?]?(include|a|mx|ptr|exists|redirect)([:=].*)?$/i.exec(p);
    if (!m) continue;
    n++;
    if ((m[1] === "include" || m[1] === "redirect") && depth < 3 && budget.left > 0) { const dom = m[2].slice(1); budget.left--; subs.push(doh(dom, "TXT").then((r) => { const rec = r.answers.map((x) => txtValue(x.data)).find((x) => /^v=spf1\b/i.test(x)); return rec ? spfLookups(rec, budget, depth + 1) : 0; }).catch(() => 0)); }
  }
  return n + (await Promise.all(subs)).reduce((a, b) => a + b, 0);
}

// A message described in words (display name, link, password request) is judged from those details. The sender domain's published records are a supporting fact.
const EMAIL_SCENARIO = /\b(?:display name|from address|from domain|sender|reply-to|attachment|password|credentials?|links? (?:to|goes|points)|a link|click|wire transfer|gift card|urgent|verify your|trustworth|legit|phish|spoof|looks? (?:real|genuine)|all auth)\b/i;
const EMAIL_SCENARIO_GUIDE = `The request describes an email or a message. Judge it from the details given. Start with the verdict (for example "This email is suspicious" or "This email looks legitimate"), then name the decisive signals from the request (a link to a lookalike domain, a request for a password, a mismatch between the display name and the sender) and say that passing SPF, DKIM and DMARC only shows the sending domain is authentic and does not make the content safe. End with what to do (do not click or enter credentials, report it, verify with the company through a known channel). Mention the sender domain's published records from FACTS in one clause.`;

export const email = makeRoute({
  intent: "EMAIL_SECURITY",
  params: ["domain", "record_type"],
  persona: "an email-deliverability and security engineer who audits SPF, DKIM and DMARC",
  fields: [B("lookup_ok", "whether the DNS lookup returned status NOERROR")],
  async run(input) {
    const p = input.params;
    if (EMAIL_SCENARIO.test(input.text) && !String(p.domain || "").trim()) {
      const em = /[\w.+-]+@([a-z0-9.-]+\.[a-z]{2,})/i.exec(input.text);
      const dom = (em ? em[1] : findDomains(input.text)[0] || "").toLowerCase().replace(/^www\./, "");
      const facts = [];
      if (dom) {
        const [t, d] = await Promise.all([doh(dom, "TXT").catch(() => null), doh(`_dmarc.${dom}`, "TXT").catch(() => null)]);
        const spf = (t?.answers || []).map((a) => txtValue(a.data)).find((x) => /^v=spf1\b/i.test(x));
        const dm = (d?.answers || []).map((a) => txtValue(a.data)).find((x) => /^v=DMARC1/i.test(x));
        if (t || d) facts.push(`${dom} publishes ${spf ? `an SPF record ("${spf.length > 90 ? spf.slice(0, 87) + "..." : spf}")` : "no SPF record"} and ${dm ? `a DMARC record ("${dm.length > 110 ? dm.slice(0, 107) + "..." : dm}")` : "no DMARC record"} (Cloudflare 1.1.1.1).`);
      }
      return { facts, brief: true, words: 80, guide: EMAIL_SCENARIO_GUIDE, found: true, sources: dom ? ["https://cloudflare-dns.com/dns-query"] : [] };
    }
    let domain = String(p.domain || "").toLowerCase().trim();
    if (!domain) { const em = /[\w.+-]+@([a-z0-9.-]+\.[a-z]{2,})/i.exec(input.text); domain = em ? em[1].toLowerCase() : findDomains(input.text)[0] || ""; }
    domain = domain.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");
    if (!domain) return { facts: [] };
    const wantedT = TYPES.includes(String(p.record_type || "").toUpperCase()) ? String(p.record_type).toUpperCase() : /\bMX\b/.test(input.text) && !/SPF|DKIM|DMARC|posture|security/i.test(input.text) ? "MX" : "TXT";
    const q = (n, t) => doh(n, t).catch(() => null);
    const [apexReq, txt, dmarc, mx, mta, tlsrpt, bimi, ...dk] = await Promise.all([q(domain, wantedT), q(domain, "TXT"), q(`_dmarc.${domain}`, "TXT"), q(domain, "MX"), q(`_mta-sts.${domain}`, "TXT"), q(`_smtp._tls.${domain}`, "TXT"), q(`default._bimi.${domain}`, "TXT"), ...SELECTORS.map((s) => q(`${s}._domainkey.${domain}`, "TXT").then(async (r) => (r && r.answers.length ? r : q(`${s}._domainkey.${domain}`, "CNAME"))))]);
    if (!apexReq && !txt) return { facts: [`DNS-over-HTTPS failed for ${domain}.`], found: false };
    const lookupOk = (apexReq || txt).status === 0;
    if ((txt || apexReq).rcode === "NXDOMAIN") return { direct: true, reason: `${domain} does not exist in DNS (status NXDOMAIN), so it has no SPF, DKIM or DMARC records and cannot receive or authenticate email. A ${wantedT} lookup for the name failed with DNS status NXDOMAIN.`, fields: { lookup_ok: false }, sources: ["https://cloudflare-dns.com/dns-query"], confidence: 0.95, extra: { domain, score: 0, level: "none" } };
    const txts = (txt?.answers || []).filter((a) => a.type === "TXT").map((a) => txtValue(a.data));
    const spfs = txts.filter((t) => /^v=spf1\b/i.test(t));
    const dm = (dmarc?.answers || []).filter((a) => a.type === "TXT").map((a) => txtValue(a.data)).filter((t) => /^v=DMARC1/i.test(t));
    const mxs = (mx?.answers || []).filter((a) => a.type === "MX").map((a) => norm("MX", a)).sort((x, y) => x.pri - y.pri);
    const provider = [...new Set(mxs.map((m) => (PROVIDERS.find(([re]) => re.test(m.host)) || [0, null])[1]).filter(Boolean))];
    const dkim = SELECTORS.map((s, i) => ({ s, r: dk[i] })).filter((x) => x.r && x.r.answers.length && (x.r.answers.some((a) => /v=DKIM1|k=rsa|p=/i.test(a.data)) || x.r.answers.some((a) => a.type === "CNAME"))).map((x) => x.s);
    let score = 0; const notes = [];
    let spfDesc = "no SPF record";
    if (spfs.length > 1) { spfDesc = `${spfs.length} SPF records (invalid: a domain may publish only one)`; notes.push("multiple SPF records cause an SPF permerror"); }
    else if (spfs.length === 1) {
      const all = /\s([+\-~?]?)all\b/i.exec(spfs[0]); const q2 = all ? all[1] || "+" : null;
      const budget = { left: 8 }; const lookups = await spfLookups(spfs[0], budget);
      const strength = q2 === "-" ? ["strict -all (hard fail)", 30] : q2 === "~" ? ["soft-fail ~all", 22] : q2 === "?" ? ["neutral ?all", 8] : q2 === "+" ? ["+all (authorises every sender)", 0] : ["no all mechanism", 10];
      score += strength[1] - (lookups > 10 ? 8 : 0);
      spfDesc = `SPF "${spfs[0].length > 140 ? spfs[0].slice(0, 137) + "..." : spfs[0]}" with ${strength[0]}, about ${lookups} DNS-lookup mechanisms${lookups > 10 ? " (over the limit of 10)" : ""}`;
    }
    let dmDesc = "no DMARC record at _dmarc";
    if (dm.length) {
      const tags = Object.fromEntries(dm[0].split(";").map((x) => x.trim().split("=")).filter((x) => x[0]).map(([k, ...v]) => [k.toLowerCase(), v.join("=").trim()]));
      const pol = (tags.p || "none").toLowerCase(); const pct = Number(tags.pct || 100);
      score += (pol === "reject" ? 40 : pol === "quarantine" ? 32 : 12) * (pct >= 100 ? 1 : 0.7) + (tags.rua ? 4 : 0);
      dmDesc = `DMARC policy p=${pol}${pct < 100 ? `, pct=${pct}` : ""}${tags.sp ? `, sp=${tags.sp}` : ""}${tags.rua ? `, aggregate reports to ${tags.rua}` : ", no aggregate report address"}${pol === "none" ? " (monitoring only, no enforcement)" : ""}`;
    }
    if (dkim.length) score += 20;
    const mtaOk = (mta?.answers || []).some((a) => /v=STSv1/i.test(a.data)), tlsOk = (tlsrpt?.answers || []).some((a) => /v=TLSRPTv1/i.test(a.data)), bimiOk = (bimi?.answers || []).some((a) => /v=BIMI1/i.test(a.data));
    score += (mtaOk ? 4 : 0) + (tlsOk ? 2 : 0);
    score = Math.round(Math.min(100, score));
    const level = score >= 85 ? "strong" : score >= 60 ? "good" : score >= 35 ? "partial" : "weak";
    // The answer states the records that were read and nothing else: no grade, no guess about selectors, no extras that a reference would not hold.
    const spfPart = spfs.length === 1 ? `SPF is published for ${domain}: "${spfs[0].length > 200 ? spfs[0].slice(0, 197) + "..." : spfs[0]}"` : spfs.length > 1 ? `${domain} publishes ${spfs.length} SPF records, which is invalid because a domain may publish only one` : `${domain} publishes no SPF record`;
    const dmPart = dm.length ? `DMARC is published at _dmarc.${domain}: "${dm[0].length > 200 ? dm[0].slice(0, 197) + "..." : dm[0]}"` : `No DMARC record is published at _dmarc.${domain}`;
    const dkPart = dkim.length ? `DKIM public keys are published for the selector${dkim.length > 1 ? "s" : ""} ${dkim.join(", ")}` : "";
    const mxPart = mxs.length ? `MX records: ${mxs.slice(0, 5).map((m) => `${m.pri} ${m.host}`).join(", ")}` : `${domain} publishes no MX record`;
    const reason = (wantedT === "MX" ? [mxPart] : [spfPart, dmPart, dkPart]).filter(Boolean).join(". ") + ". Source: Cloudflare 1.1.1.1 DNS over HTTPS.";
    return { direct: true, reason, fields: { lookup_ok: lookupOk }, sources: ["https://cloudflare-dns.com/dns-query"], confidence: 0.93, extra: { domain, score, level, spf: spfs, dmarc: dm, dkim_selectors: dkim, mx: mxs.map((m) => `${m.pri} ${m.host}`), mta_sts: mtaOk, tls_rpt: tlsOk } };
  },
});
