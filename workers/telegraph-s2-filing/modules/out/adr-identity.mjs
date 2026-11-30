// Resolve only a source-proven /ADR naming variant, not subsidiaries or fuzzy hits.
import {rememberSource, recoverSource} from '../repair/source-snapshot.mjs';
import {gentleSEC} from '../repair/sec-retry.mjs';
const UA = 'zkasuran TelegraphS2 filing monitor zkasuran@gmail.com';
const need = (value, message) => { if (!value) throw new Error(message); };
const legalKey = text => text.normalize('NFKC').toLowerCase().replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim();
const sha = async text => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map(b => b.toString(16).padStart(2, '0')).join('');
const proofMemory = new Map();

async function readSource(url, limit, deadline) {
  await new Promise(resolve => setTimeout(resolve, 350));
  need(deadline - Date.now() > 100, 'ADR identity deadline');
  const response = await gentleSEC(url, {headers: {'user-agent': UA, accept: 'application/json, text/html'},
    redirect: 'manual', signal: AbortSignal.timeout(Math.min(2500, deadline - Date.now()))}, deadline);
  if (!response.ok) { await response.body?.cancel(); throw new Error('ADR identity HTTP ' + response.status); }
  const reader = response.body.getReader(), chunks = []; let size = 0;
  try {
    while (true) {
      const {done, value} = await reader.read(); if (done) break;
      size += value.byteLength; need(size <= limit, 'ADR identity source too large'); chunks.push(value);
    }
  } finally { await reader.cancel().catch(() => {}); }
  const bytes = new Uint8Array(size); let at = 0;
  for (const value of chunks) { bytes.set(value, at); at += value.byteLength; }
  return new TextDecoder('utf8', {fatal: true}).decode(bytes);
}

function plain(text) {
  return text.replace(/<[^>]*>/g, ' ').replace(/&(?:nbsp|#160);/gi, ' ')
    .replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ').trim();
}

export function depositedIssuer(html) {
  // Accept a labelled F-6 cover-page paragraph pair. Unrecognized markup fails
  // closed; body mentions, scripts and unlabeled names cannot prove identity.
  const safe = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  const paragraphs = [...safe.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map(m => plain(m[1])).filter(Boolean);
  const matches = paragraphs.flatMap((p, i) => /^\(Exact name of issuer of deposited securities as specified in its charter\)$/i.test(p) && i > 0 ? [paragraphs[i - 1]] : []);
  need(matches.length === 1 && matches[0].length <= 256, 'Unproven deposited-security issuer');
  return matches[0];
}

async function registrationProof(documentURL, accession, name, deadline, store) {
  // The URL includes an immutable accession and filename. Reuse only a proof
  // extracted here from its labelled cover page, for at most five minutes.
  // A fresh hints result and fresh profile/manifest are still required above.
  const key = 'adr-cover-proof-v1-' + await sha(documentURL), now = Date.now();
  const cacheKey = new Request('https://telegraph-s2-filing.margyn.workers.dev/__verified-adr-proof-cache/' + key);
  {
    try {
      let envelope = proofMemory.get(key);
      if (envelope && now - Date.parse(JSON.parse(envelope.payload).verified_at) >= 300000) {
        proofMemory.delete(key); envelope = null;
      }
      if (!envelope && typeof caches !== 'undefined') {
        try {
          const response = await caches.default.match(cacheKey);
          if (response?.ok) {
            const text = await response.text();
            if (text.length < 8192) envelope = JSON.parse(text);
          }
        } catch { /* Continue with a live cover read if the edge cache fails. */ }
      }
      if (!envelope && store) envelope = await store.get(key, 'json');
      if (envelope?.version === 1 && typeof envelope.payload === 'string' && envelope.payload.length < 4096 &&
          envelope.hash === await sha(envelope.payload)) {
        const proof = JSON.parse(envelope.payload), age = now - Date.parse(proof.verified_at);
        if (age >= 0 && age < 300000 && proof.registration_source === documentURL &&
            proof.registration_accession === accession && typeof proof.deposited_security_issuer === 'string' &&
            legalKey(proof.deposited_security_issuer) === legalKey(name)) {
          return {...proof, registration_verification: {mode: 'bounded_immutable_cover_proof',
            as_of: proof.verified_at, age_seconds: age / 1000, max_age_seconds: 300,
            profile_and_manifest_verified_live: true}};
        }
      }
    } catch { /* Cache corruption or outage cannot provide identity evidence. */ }
  }
  const underlying = depositedIssuer(await readSource(documentURL, 524288, deadline));
  need(legalKey(underlying) === legalKey(name), 'Deposited issuer mismatch');
  const proof = {deposited_security_issuer: underlying, registration_source: documentURL,
    registration_accession: accession, verified_at: new Date().toISOString()};
  try {
    const payload = JSON.stringify(proof), envelope = {version: 1, payload, hash: await sha(payload)};
    proofMemory.set(key, envelope);
    while (proofMemory.size > 16) proofMemory.delete(proofMemory.keys().next().value);
    if (typeof caches !== 'undefined') await caches.default.put(cacheKey,
      new Response(JSON.stringify(envelope), {headers: {
        'content-type': 'application/json', 'cache-control': 'public, max-age=300',
      }}));
  } catch { /* Actual verified identity remains valid if its cache fails. */ }
  return {...proof, registration_verification: {mode: 'live_cover_page', as_of: proof.verified_at,
    age_seconds: 0, max_age_seconds: 300, profile_and_manifest_verified_live: true}};
}

export async function verifyADR(rows, name, deadline, store) {
  const candidates = rows.filter(r => /\/ADR$/i.test(r.title) && legalKey(r.title.slice(0, -4)) === legalKey(name));
  if (!candidates.length) return null;
  need(candidates.length === 1, 'Ambiguous ADR-program identity');
  const match = candidates[0], cik = String(match.cik_str).padStart(10, '0');
  const profileURL = `https://data.sec.gov/submissions/CIK${cik}.json`;
  let observation;
  try {
    const data = JSON.parse(await readSource(profileURL, 6000000, deadline)), at = Date.now();
    observation = {data, at, as_of: new Date(at).toISOString(), via: 'upstream', url: profileURL};
  } catch (error) {
    const saved = await recoverSource(profileURL, {code: 'upstream_unavailable', message: error.message});
    if (!saved) throw error;
    observation = {...saved, url: profileURL};
  }
  const profile = observation.data;
  need(String(profile.cik).padStart(10, '0') === cik && profile.name === match.title, 'ADR profile identity mismatch');
  const c = profile.filings?.recent;
  need(c && ['form', 'accessionNumber', 'primaryDocument'].every(k => Array.isArray(c[k]) && c[k].length === c.form.length), 'Incomplete ADR registration manifest');
  const i = c.form.findIndex(f => f === 'F-6EF' || f === 'F-6');
  need(i >= 0 && /^\d{10}-\d{2}-\d{6}$/.test(c.accessionNumber[i]) && /^[a-zA-Z0-9_.-]+\.html?$/i.test(c.primaryDocument[i]), 'Missing safe ADR registration');
  const documentURL = `https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${c.accessionNumber[i].replace(/-/g, '')}/${c.primaryDocument[i]}`;
  if (!observation.source_error) await rememberSource(profileURL, observation);
  const proof = await registrationProof(documentURL, c.accessionNumber[i], name, deadline, store);
  if (observation.source_error) proof.registration_verification.profile_and_manifest_verified_live = false;
  need(legalKey(proof.deposited_security_issuer) === legalKey(match.title.slice(0, -4)), 'Deposited issuer mismatch');
  return {...match, observations: [observation], adr: {scope: 'SEC ADR-program CIK only; not UK or worldwide filings, or filings under other CIKs',
    profile_source: profileURL, profile_verified_at: observation.as_of, ...proof,
    ...(observation.source_error ? {profile_source_recovery: {as_of: observation.as_of, upstream_error: observation.source_error}} : {})}};
}
