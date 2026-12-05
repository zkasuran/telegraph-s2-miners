// CVE_LOOKUP_CVSS: CVSS base score of a CVE from NVD, with CVE.org (CNA and CISA-ADP records) as the fallback.
import { getJson, cached, readInput, ok, abstain, clip } from "./util.mjs";
import { compose, composed } from "./compose.mjs";

export function parseCve(text) {
  const m = /\bCVE[-\u2010-\u2015 ](\d{4})[-\u2010-\u2015 ](\d{4,7})\b/i.exec(text);
  return m ? `CVE-${m[1]}-${m[2]}` : null;
}
export function wantedVersion(text) {
  if (/cvss\s*(?:v|version)?\s*:?\s*4/i.test(text)) return "4.0";
  if (/cvss\s*(?:v|version)?\s*:?\s*3\.0\b/i.test(text)) return "3.0";
  if (/cvss\s*(?:v|version)?\s*:?\s*2(\.0)?\b/i.test(text)) return "2.0";
  return "3.1";
}
export function severityOf(score) {
  if (score === 0) return "NONE";
  if (score < 4) return "LOW";
  if (score < 7) return "MEDIUM";
  if (score < 9) return "HIGH";
  return "CRITICAL";
}

function pickNvd(metrics, version) {
  const key = { "3.1": "cvssMetricV31", "3.0": "cvssMetricV30", "4.0": "cvssMetricV40", "2.0": "cvssMetricV2" };
  const order = [version, "3.1", "3.0", "4.0", "2.0"];
  for (const v of order) {
    const list = metrics?.[key[v]];
    if (list?.length) {
      const m = list.find((x) => x.type === "Primary") || list[0];
      return { version: v, score: m.cvssData.baseScore, severity: m.cvssData.baseSeverity || m.baseSeverity || severityOf(m.cvssData.baseScore), vector: m.cvssData.vectorString, source: m.source };
    }
  }
  return null;
}

async function fromNvd(id, version) {
  const d = await cached(`nvd:${id}`, 6 * 3600e3, () => getJson(`https://services.nvd.nist.gov/rest/json/cves/2.0?cveId=${id}`, { timeout: 9000, retries: 2, retryOn: [403, 429, 500, 502, 503, 504] }));
  const c = d.vulnerabilities?.[0]?.cve;
  if (!c) return { missing: true };
  const desc = (c.descriptions || []).find((x) => x.lang === "en")?.value || "";
  const refs = (c.references || []).slice(0, 5).map((r) => r.url);
  const best = pickNvd(c.metrics, version);
  return { id, best, wanted: version, description: desc, published: (c.published || "").slice(0, 10), references: refs, status: c.vulnStatus, source: "NVD" };
}

async function fromCveOrg(id, version) {
  const d = await getJson(`https://cveawg.mitre.org/api/cve/${id}`, { timeout: 9000, retries: 1 });
  const all = [];
  for (const cont of [...(d.containers?.adp || []), d.containers?.cna].filter(Boolean)) {
    for (const m of cont.metrics || []) {
      for (const [k, val] of Object.entries(m)) {
        const mm = /^cvssV(\d)_(\d)$/.exec(k);
        if (mm && val?.baseScore != null) all.push({ version: `${mm[1]}.${mm[2]}`, score: val.baseScore, severity: val.baseSeverity || severityOf(val.baseScore), vector: val.vectorString, source: cont.providerMetadata?.shortName || "CNA" });
      }
    }
  }
  const best = all.find((x) => x.version === version) || all.find((x) => x.version === "3.1") || all.find((x) => x.version === "3.0") || all[0] || null;
  const desc = (d.containers?.cna?.descriptions || []).find((x) => /^en/.test(x.lang))?.value || "";
  const refs = (d.containers?.cna?.references || []).slice(0, 5).map((r) => r.url);
  return { id, best, wanted: version, description: desc, published: (d.cveMetadata?.datePublished || "").slice(0, 10), references: refs, source: "CVE.org record" };
}

export async function handle(url, ctx = {}) {
  const { question, params } = readInput(url.searchParams);
  const id = parseCve(params.cve_id || params.cve || "") || parseCve(question);
  if (!id) {
    const t = await compose({ domain: "software vulnerabilities: CVE, CVSS scoring, NVD, exploitability and remediation", question, facts: [], ctx });
    if (t) return composed(t, { source: "a language model, no CVE identifier in the question" });
    return abstain("The question names no CVE identifier.", "no_cve_id");
  }
  const version = wantedVersion(question || "");
  let rec = null, err = null;
  try { rec = await fromNvd(id, version); } catch (e) { err = e; }
  if ((!rec || rec.missing || !rec.best) ) {
    try { const alt = await fromCveOrg(id, version); if (alt.best || !rec || rec.missing) rec = alt; } catch (e) { err = err || e; }
  }
  if (!rec || (!rec.best && rec.missing)) return abstain(`${id} was not found in NVD or the CVE record.`, "cve_not_found", { http_status_original: err?.status || 404 });
  if (!rec.best) return ok({ answer: `${id} has no CVSS base score published yet.`, summary: `${id} has no CVSS base score published yet. ${clip(rec.description, 240)}`, confidence: 0.8, cve_id: id, description: clip(rec.description, 400), published: rec.published, references: rec.references, source: rec.source });
  const b = rec.best;
  const exact = b.version === version;
  const answer = exact ? `${id} has a CVSS v${b.version} base score of ${Number(b.score).toFixed(1)}.` : `${id} has no CVSS v${version} score on record. Its CVSS v${b.version} base score is ${Number(b.score).toFixed(1)}.`;
  return ok({
    answer, summary: `${answer} Severity ${b.severity}. Vector ${b.vector || "n/a"}. Scored by ${b.source || rec.source}. ${clip(rec.description, 220)}`,
    confidence: exact ? 0.97 : 0.8, cve_id: id, cvss_score: Number(b.score), severity: String(b.severity || severityOf(b.score)).toUpperCase(), cvss_version: b.version, vector: b.vector || null,
    description: clip(rec.description, 400), published: rec.published, references: rec.references, source: rec.source,
  });
}
