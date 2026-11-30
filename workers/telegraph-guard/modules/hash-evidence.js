// GuardWire file-hash evidence. CIRCL data: CC-BY, attribution below.
import { publishedEvidence } from "./eset-evidence.js";
import { extendedEvidence } from "./eset-extended.js";
import { microsoftEvidence } from "./microsoft-evidence.js";
import { cisaEvidence } from "./cisa-evidence.js";
import { mandiantEvidence } from "./mandiant-evidence.js";
import { additionalEvidence } from "./eset-additional.js";
import { currentEvidence } from "./eset-current.js";
import { vettedEvidence } from "./eset-vetted.js";
import { operationalEvidence } from "./eset-operational.js";
// Hash identity for the EICAR test fixture comes from the captured CIRCL record;
// its harmless test purpose is documented by EICAR, independently cross-checked.
const ATTRIBUTION = "CIRCL hashlookup, CC-BY: https://www.circl.lu/services/hashlookup/";
const EICAR_DOC = "https://www.eicar.org/download-anti-malware-testfile/";
const EICAR = new Set([
  "275a021bbfb6489e54d471899f7db9d1663fc695ec2fe2a2c4538aabf651fd0f",
  "3395856ce81f2b7382dee72602f798b642f14140",
  "44d88612fea8a8f36de82e1278abb02f",
]);
const FIELDS = { md5: "MD5", sha1: "SHA-1", sha256: "SHA-256" };
const UA = "GuardWire-hash-evidence/1.0 (+https://telegraph-guard.margyn.workers.dev/)";
const memory = new Map();
const pending = new Map();
const LIMIT = 256;

export function parseFileHash(input) {
  const text = String(input || "").trim();
  if (text.length > 2048) throw new Error("Indicator exceeds 2048 characters");
  // Never take a prefix of a longer hex token or silently pick one of two hashes.
  // A 0x prefix changes representation, never the underlying digest bytes.
  // Match the entire token so a prefix cannot send a real file hash to the
  // legacy model-assisted domain/IP route or hide a second distinct digest.
  const tokens = [...text.matchAll(/(?<![a-z0-9])(?:0x)?([a-f0-9]{32,})(?![a-z0-9])/gi)];
  const hashes = [...new Set(tokens.map(x => x[1].toLowerCase()))];
  if (hashes.length > 1) throw new Error("Provide one file hash per request");
  if (!hashes.length) {
    if (/\b(?:sha[-_ ]?256|sha[-_ ]?1|md5)\s*(?:(?:digest|hash)\s*)?[:=(]/i.test(text)) throw new Error("Invalid file digest");
    return null;
  }
  const value = hashes[0];
  const algorithm = { 32: "md5", 40: "sha1", 64: "sha256" }[value.length];
  if (!algorithm) throw new Error("Expected an MD5, SHA-1 or SHA-256 digest");
  // An explicit algorithm label is part of the digest identity. Never quietly
  // reinterpret, for example, a SHA-256-labelled value as an MD5 query.
  // Also validate the algorithm in OpenSSL's ALGORITHM(filename)=digest form.
  // Filename text is not an instruction to fetch a file or infer hash aliases.
  const labelled = /\b(md5|sha[-_ ]?1|sha[-_ ]?256)\s*(?:(?:digest|hash)\s*)?(?:\([^()\r\n]*\)\s*=\s*|[:=]?\s*)[\s"'`\[({]*(?:0x)?([a-f0-9]{32,})(?![a-z0-9])/gi;
  for (const match of text.matchAll(labelled)) {
    const declared = match[1].toLowerCase().replace(/[-_ ]/g, "");
    if (match[2].toLowerCase() === value && declared !== algorithm) {
      throw new Error("Declared hash algorithm does not match digest length");
    }
  }
  return { value, algorithm };
}

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const digest = async text => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))), b => b.toString(16).padStart(2, "0")).join("");

// Stable JSON preserves the complete source-backed answer when the registered
// primary string is projected alone. Sorting is only for deterministic encoding.
function canonicalObject(value) {
  if (Array.isArray(value)) return value.map(canonicalObject);
  if (value && typeof value === "object") return Object.fromEntries(
    Object.keys(value).sort().map(key => [key, canonicalObject(value[key])]));
  return value;
}

function validEntry(entry, hash) {
  if (!entry || entry.algorithm !== hash.algorithm || entry.hash !== hash.value) return false;
  const age = Date.now() - Date.parse(entry.checked_at);
  if (!Number.isFinite(age) || age < 0 || age >= (entry.status === "found" ? 300000 : 60000)) return false;
  if (entry.status === "not_found") return entry.http_status === 404;
  return entry.status === "found" && entry.http_status === 200 &&
    typeof entry.record?.[FIELDS[hash.algorithm]] === "string" &&
    entry.record[FIELDS[hash.algorithm]].toLowerCase() === hash.value;
}

function remember(key, entry) {
  if (memory.size >= LIMIT) memory.delete(memory.keys().next().value);
  memory.set(key, entry);
}

async function lookupUncached(hash) {
  const url = `https://hashlookup.circl.lu/lookup/${hash.algorithm}/${hash.value}`;
  const cacheKey = new Request(`https://telegraph-guard.margyn.workers.dev/__hash-evidence/v1/${hash.algorithm}/${hash.value}`);
  const cache = globalThis.caches?.default;
  try {
    const cached = cache && await cache.match(cacheKey);
    if (cached) {
      const entry = await cached.json();
      if (validEntry(entry, hash)) return { ...entry, cache: "edge" };
    }
  } catch (_) { /* Cache availability never determines a verdict. */ }
  let entry;
  for (let attempt = 0; attempt < 2; attempt++) {
    const checked_at = new Date().toISOString();
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": UA, "Accept": "application/json" },
        signal: AbortSignal.timeout(3000), redirect: "manual",
      });
      if ([429, 503].includes(response.status)) {
        // Respect rate limits: no immediate retry of explicit throttling.
        return { hash: hash.value, algorithm: hash.algorithm, url, checked_at,
          status: "unavailable", http_status: response.status, retry_after: response.headers.get("retry-after") };
      }
      if (response.status >= 500 && attempt === 0) {
        await delay(500);
        continue;
      }
      if (response.status !== 200 && response.status !== 404) throw new Error(`Upstream HTTP ${response.status}`);
      // Bound response size while reading (including unknown Content-Length).
      const reader = response.body.getReader();
      let size = 0;
      let text = "";
      const decoder = new TextDecoder();
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > 524288) throw new Error("Oversized upstream record");
          text += decoder.decode(value, { stream: true });
        }
        text += decoder.decode();
      } finally {
        await reader.cancel().catch(() => {});
      }
      const data = JSON.parse(text);
      if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Invalid upstream record");
      entry = { hash: hash.value, algorithm: hash.algorithm, url, checked_at,
        http_status: response.status, response_sha256: await digest(text), cache: "miss" };
      if (response.status === 404) {
        if (String(data.query || "").toLowerCase() !== hash.value || !/^Non existing /i.test(data.message || "")) {
          throw new Error("Unexpected upstream 404");
        }
        entry.status = "not_found";
      } else {
        if (String(data[FIELDS[hash.algorithm]] || "").toLowerCase() !== hash.value) throw new Error("Upstream hash mismatch");
        if (Object.hasOwn(data, "KnownMalicious") &&
            (typeof data.KnownMalicious !== "string" || !data.KnownMalicious.trim())) {
          throw new Error("Invalid KnownMalicious annotation");
        }
        entry.status = "found";
        // Parents are random samples; do not convert them into a malware verdict.
        entry.record = Object.fromEntries(Object.entries(data).filter(([k]) =>
          ["MD5", "SHA-1", "SHA-256", "FileName", "FileSize", "KnownMalicious", "hashlookup:trust", "source", "db", "mimetype"].includes(k)));
      }
      break;
    } catch (error) {
      entry = { hash: hash.value, algorithm: hash.algorithm, url, checked_at,
        status: "unavailable", http_status: null, error: String(error.message).slice(0, 120) };
      // Malformed/mismatched data is never retried into a verdict.
      if (error.name !== "TimeoutError" && error.name !== "TypeError") break;
      if (attempt === 0) await delay(500);
    }
  }
  if (entry.status === "found" || entry.status === "not_found") {
    try {
      if (cache) await cache.put(cacheKey, new Response(JSON.stringify(entry), {
        headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${entry.status === "found" ? 300 : 60}` },
      }));
    } catch (_) { /* Keep a valid live result even if storage fails. */ }
  }
  return entry;
}

async function lookup(hash) {
  const key = `${hash.algorithm}:${hash.value}`;
  const hit = memory.get(key);
  if (validEntry(hit, hash)) return { ...hit, cache: "memory" };
  if (pending.has(key)) return pending.get(key);
  const job = lookupUncached(hash).then(entry => {
    if (validEntry(entry, hash)) remember(key, entry);
    return entry;
  });
  pending.set(key, job);
  try { return await job; } finally { pending.delete(key); }
}

export async function hashAssessment(hash) {
  const evidence = await lookup(hash);
  const r = evidence.record || {};
  const known = typeof r.KnownMalicious === "string" && r.KnownMalicious.trim() !== "";
  const published = [...cisaEvidence(hash), ...mandiantEvidence(hash), ...publishedEvidence(hash, r), ...extendedEvidence(hash, r), ...microsoftEvidence(hash, r), ...additionalEvidence(hash, r), ...currentEvidence(hash, r), ...vettedEvidence(hash, r), ...operationalEvidence(hash, r)];
  const positives = published.filter(p => p.malicious !== false);
  const benign = published.filter(p => p.malicious === false);
  const classification_conflict = benign.length > 0 && (known || positives.length > 0);
  const isTest = EICAR.has(hash.value) || EICAR.has(String(r["SHA-256"] || "").toLowerCase());
  let malicious = null;
  let verdict = "inconclusive";
  let reason;
  let detection_status = evidence.status;
  if (classification_conflict) {
    // The intent asks whether databases flag the digest. Retain that true flag,
    // while explicitly distinguishing it from the primary analyst's benign label.
    malicious = true;
    verdict = "flagged_with_conflicting_analysis";
    detection_status = "flagged_source_conflict";
    reason = known ? `CIRCL reports KnownMalicious=${r.KnownMalicious} for this exact digest.` :
      `${positives[0].publisher} publishes a malware finding for this exact digest.`;
    reason += ` ${benign[0].publisher}'s sample table explicitly labels it Benign and states: ${benign[0].notes}`;
    reason += " These published classifications conflict. The true field reports the database flag, not proof that the file contains harmful code; this is not a new antivirus scan.";
  } else if (positives.length) {
    malicious = true;
    verdict = "malicious";
    detection_status = "flagged";
    const report = positives[0];
    reason = report.publisher === "CISA Code & Media Analysis"
      ? `${report.publisher} lists this exact ${report.algorithm.toUpperCase()} digest in its ${report.detection} malware-analysis signature metadata dated ${report.published_at}.`
      : report.detection
      ? `${report.publisher} reports ${report.detection} for this exact ${report.algorithm.toUpperCase()} digest in its ${report.campaign} report.`
      : `${report.publisher} lists this exact ${report.algorithm.toUpperCase()} digest as a malware sample in its ${report.campaign} report.`;
    if (known) reason += ` CIRCL also reports KnownMalicious=${r.KnownMalicious}.`;
    else if (evidence.status === "not_found") reason += " CIRCL has no record; that does not negate the published detection.";
    else if (evidence.status === "found") reason += " CIRCL knows the file but has no KnownMalicious annotation; its known-file record is not a clean verdict.";
    else reason += " The live CIRCL check was unavailable; the verdict rests on the dated public report.";
    reason += " This is published hash intelligence, not a new antivirus scan.";
  } else if (benign.length) {
    malicious = false;
    verdict = "reported_benign";
    detection_status = "published_benign_analysis";
    reason = `${benign[0].publisher} explicitly labels this exact ${hash.algorithm.toUpperCase()} digest Benign in its published sample table and states: ${benign[0].notes}`;
    reason += " This is a scoped published analysis, not a current multi-engine clean result.";
  } else if (evidence.status === "found" && known) {
    malicious = true;
    verdict = "malicious";
    detection_status = "flagged";
    reason = `CIRCL hashlookup reports KnownMalicious=${r.KnownMalicious} for this exact ${hash.algorithm.toUpperCase()} digest.`;
    if (isTest) reason += " It is the harmless EICAR antivirus test file: antivirus products intentionally flag it; this is a detection-test result, not evidence of harmful code.";
  } else if (evidence.status === "found") {
    detection_status = "known_file_without_malware_verdict";
    reason = "CIRCL hashlookup has an exact known-file record but no KnownMalicious annotation. A known-file record is not an antivirus verdict; malware status remains unknown.";
    if (String(r.FileSize) === "0") {
      malicious = false;
      verdict = "clean";
      detection_status = "empty_file";
      reason = "CIRCL identifies this digest as a zero-byte file, with no KnownMalicious flag. An empty file contains no executable payload.";
    }
  } else if (evidence.status === "not_found") {
    reason = "CIRCL hashlookup has no record for this digest. Malware status is unknown; absence from a database does not mean clean.";
  } else {
    reason = "The hash intelligence lookup was unavailable or invalid. Malware status is unknown; no clean verdict can be established.";
  }
  // A primary-field projection must retain both the typed verdict and the
  // evidence needed to verify it: exact digest matches, dated source snapshots,
  // publisher attribution, cross-check status, and conflicting classifications.
  const scope = classification_conflict ? "Database flag and primary benign analysis disagree; no harmful-code conclusion" :
    isTest ? "Harmless EICAR antivirus detection-test fixture, not harmful code" :
    benign.length && malicious === false ? "Explicit published benign classification, not a current multi-engine scan" :
    malicious === false ? "Zero-byte file identity, not a multi-engine scan" :
    malicious === true ? "Exact published hash intelligence, not a new antivirus scan" :
    "Unknown malware status; missing evidence does not mean clean";
  const citedUrls = new Set();
  const citations = [...published, evidence].filter(check => {
    if (!check.url || citedUrls.has(check.url)) return false;
    citedUrls.add(check.url);
    return true;
  }).map(check => ({ publisher: check.publisher || "CIRCL hashlookup", url: check.url, status: check.status }));
  const assessment = {
    intent: "MALWARE_DETECTION_HASH", indicator: hash.value, indicator_type: "hash", hash_algorithm: hash.algorithm,
    malicious, verdict, detection_status, reason, classification_conflict,
    answer: { malicious, verdict, reason,
      source: published[0]?.url || evidence.url,
      scope },
    model_used: false, model: null,
    // This is evidence completeness, not a fabricated detection probability.
    confidence: evidence.status === "found" || published.length ? 1 : 0,
    confidence_basis: "Exact source-record availability (1=matched record, 0=no matched record); not a malware probability or antivirus detection ratio",
    signals: { known_malicious: known ? r.KnownMalicious : null,
      hashlookup_trust: r["hashlookup:trust"] ?? null, file_name: r.FileName ?? null, file_size: r.FileSize ?? null,
      test_file: isTest, hash_identity: Object.fromEntries(Object.values(FIELDS).filter(k => r[k]).map(k => [k, r[k]])) },
    source: published.length ? `${[...new Set(published.map(p => p.publisher))].join("; ")} published sample analysis with CIRCL exact-digest cross-check` : "CIRCL hashlookup exact-digest lookup",
    source_checks: [evidence, ...published],
    attribution: ATTRIBUTION + (published.some(p => p.publisher === "CISA Code & Media Analysis") ? "; CISA CHIRP malware-analysis metadata, CC0-1.0: https://github.com/cisagov/CHIRP (exact digest entries; no inferred aliases)" : "") + (published.some(p => p.publisher === "Mandiant / FireEye") ? "; Mandiant / FireEye sunburst_countermeasures sample table, BSD-2-Clause: https://github.com/mandiant/sunburst_countermeasures" : "") + (published.some(p => p.publisher === "ESET Research") ? "; ESET Research malware-ioc, BSD-2-Clause: https://github.com/eset/malware-ioc" : "") + (published.some(p => p.publisher === "Microsoft Threat Intelligence") ? "; Microsoft Corporation MSTIC, CC-BY-4.0: https://github.com/microsoft/mstic (filtered, case-normalized snapshot)" : ""),
    ...(isTest ? { test_file_reference: EICAR_DOC } : {}),
    coverage: "CIRCL KnownMalicious annotations plus curated, dated CISA, Mandiant, ESET and Microsoft sample-analysis snapshots. A true field reports a published database flag; conflicting primary benign classifications are explicitly disclosed. Known-file records without an explicit verdict and unknown hashes remain unknown; zero-byte files are separate. No inference from hashlookup:trust or metadata numbering; not a multi-engine scan.",
    as_of: evidence.checked_at,
  };
  // Keep the existing primary keys (scope/sources) as well as the full evidence.
  // No additional verdict, label, confidence or source fact is introduced.
  assessment.summary = JSON.stringify(canonicalObject({ ...assessment, scope, sources: citations }));
  return assessment;
}
