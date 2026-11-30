// Uses unmodified OpenPGP.js 6.2.2, LGPL-3.0-or-later, as a separate replaceable
// module. See OPENPGP-NOTICE.md and accompanying LGPL/GPL/source archive.
import * as openpgp from './openpgp.mjs';

export const SIGNED_VERSION = 'openpgp-public-key-integrity-v1';
const UA = 'TrustWire-SignedText/1.0 (zkasuran Telegraph S2; public-key integrity verification)';
const KEY_CACHE = new Map();
let fetchTail = Promise.resolve(), nextFetch = 0;
const encoder = new TextEncoder();
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
const sha256 = async bytes => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)));

function result(reasons, evidence = [], extra = {}) {
  // A key signature does not establish human composition or truth of the prose.
  // No fabricated confidence probability, author name or general label is added.
  const summary = `Unverifiable. ${reasons.join(' ')}`;
  return {intent: 'TEXT_AUTHENTICITY_CHECK_GENERAL', verdict: 'Unverifiable',
    reasons, summary, evidence, assessment_method: SIGNED_VERSION,
    scope: 'OpenPGP canonical-text integrity and public-key fingerprints only; human/AI composition and factual truth are not established.',
    as_of: new Date().toISOString(), ...extra};
}

async function readSource(url, signal) {
  const queued = fetchTail.then(async () => {
    const wait = Math.max(0, nextFetch - Date.now());
    if (wait) await new Promise(resolve => setTimeout(resolve, wait));
    nextFetch = Date.now() + 700;
    signal.throwIfAborted();
    let response;
    for (let attempt = 0; attempt < 2; attempt++) {
      response = await fetch(url, {method: 'GET', redirect: 'manual', signal,
        headers: {'User-Agent': UA, Accept: 'application/pgp-keys, text/plain, text/html'}});
      if (![429, 500, 502, 503, 504].includes(response.status) || attempt) break;
      const rawRetry = response.headers.get('retry-after');
      const retry = rawRetry && /^\d+$/.test(rawRetry) ? Number(rawRetry) : 2;
      await response.body?.cancel();
      if (rawRetry && (!/^\d+$/.test(rawRetry) || retry > 3)) throw new Error('Source requested a cooldown outside the request budget.');
      await new Promise(resolve => setTimeout(resolve, Math.max(1500, retry * 1000)));
    }
    const fetched_at = new Date().toISOString();
    if (response.status === 404) { await response.body?.cancel(); return {url, status: 404, fetched_at}; }
    if (!response.ok) { await response.body?.cancel(); throw new Error(`Public key source returned HTTP ${response.status}.`); }
    if (!/(text\/plain|text\/html|application\/pgp-keys)/i.test(response.headers.get('content-type') || '')) {
      await response.body?.cancel(); throw new Error('Public key source had an unexpected content type.');
    }
    if (Number(response.headers.get('content-length') || 0) > 524288) {
      await response.body?.cancel(); throw new Error('Public key response exceeds the bounded limit.');
    }
    const reader = response.body.getReader(), chunks = [];
    let length = 0;
    try {
      while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        length += value.byteLength;
        if (length > 524288) throw new Error('Public key response exceeds the bounded limit.');
        chunks.push(value);
      }
    } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
    const bytes = new Uint8Array(length);
    let at = 0;
    for (const chunk of chunks) { bytes.set(chunk, at); at += chunk.byteLength; }
    // Armored key material is ASCII. HTML around it is not evaluated or used as
    // an identity attestation; readKey parses only the public-key armor.
    return {url, status: 200, fetched_at, sha256: await sha256(bytes), raw: new TextDecoder().decode(bytes)};
  });
  fetchTail = queued.catch(() => {});
  return queued;
}

async function keysFor(fingerprint, signal) {
  const cached = KEY_CACHE.get(fingerprint);
  if (cached && Date.now() - cached.at < 60000) return cached.value;
  const primary = await readSource('https://keyring.debian.org/pks/lookup?op=get&search=0x' + fingerprint, signal);
  if (primary.status !== 200) return {primary, key: null, independent: null, independentKey: null};
  const key = await openpgp.readKey({armoredKey: primary.raw});
  if (!key.getKeys().some(part => part.getFingerprint().toUpperCase() === fingerprint)) throw new Error('Returned public key does not contain the complete requested fingerprint.');
  let independent, independentKey = null;
  try {
    independent = await readSource('https://keyserver.ubuntu.com/pks/lookup?op=get&search=0x' + fingerprint, signal);
    if (independent.status === 200) independentKey = await openpgp.readKey({armoredKey: independent.raw});
  } catch {
    independent = {url: 'https://keyserver.ubuntu.com/pks/lookup?op=get&search=0x' + fingerprint,
      status: 'unavailable', fetched_at: new Date().toISOString()};
  }
  const value = {primary, key, independent, independentKey};
  // Only successful source observations are cached, for one minute; signatures
  // and dates are checked again for every different message.
  if (independent.status === 200 || independent.status === 404) {
    if (KEY_CACHE.size >= 16) KEY_CACHE.clear();
    KEY_CACHE.set(fingerprint, {at: Date.now(), value});
  }
  return value;
}

function sourceEvidence(source, role) {
  return {source: role, url: source.url, http_status: source.status,
    fetched_at: source.fetched_at, ...(source.sha256 ? {source_sha256: source.sha256} : {})};
}

export async function signedEvidence(text) {
  if (!String(text).includes('-----BEGIN PGP SIGNED MESSAGE-----')) return null;
  const evidence = [];
  const input = {resolved_input_sha256: await sha256(encoder.encode(text)), input_bytes: encoder.encode(text).length};
  const signedResult = (reasons, evidence = [], extra = {}) => result(reasons, evidence, {
    ...input, source: 'OpenPGP signature verification against fetched public keys',
    attribution: 'OpenPGP.js contributors; Debian keyring; Ubuntu keyserver; zkasuran comparison implementation',
    provenance_status: extra.signature_verified === true ? 'verified_canonical_text_signature' : 'signed_text_unresolved',
    ...extra});
  try {
    if (text.length > 8000) return signedResult(['The signed input exceeds the registered 8000-character limit; no signature was checked.']);
    // Do not silently authenticate a selected block while omitting unsigned
    // surrounding claims, extra messages or appended text.
    if (!/^-----BEGIN PGP SIGNED MESSAGE-----\r?\n[\s\S]*\r?\n-----END PGP SIGNATURE-----\s*$/.test(text) ||
        text.split('-----BEGIN PGP SIGNED MESSAGE-----').length !== 2 ||
        text.split('-----BEGIN PGP SIGNATURE-----').length !== 2) {
      return signedResult(['Supply exactly one complete clear-signed message without surrounding unsigned text; no signature was checked.']);
    }
    const message = await openpgp.readCleartextMessage({cleartextMessage: text});
    if (message.signature.packets.length !== 1) return signedResult(['Exactly one clear-text signature is supported; no signature was checked.']);
    const packet = message.signature.packets[0];
    const fingerprint = packet.issuerFingerprint && hex(packet.issuerFingerprint).toUpperCase();
    if (!fingerprint || !/^[A-F0-9]{40}$/.test(fingerprint) || packet.signatureType !== 1 ||
        ![1, 3].includes(packet.publicKeyAlgorithm) || ![8, 9, 10].includes(packet.hashAlgorithm)) {
      return signedResult(['This bounded verifier requires a full version-4 issuer fingerprint and an RSA clear-text signature with SHA-256, SHA-384 or SHA-512; no signature was checked.']);
    }
    const sources = await keysFor(fingerprint, AbortSignal.timeout(12000));
    evidence.push(sourceEvidence(sources.primary, 'Debian public keyring lookup'));
    if (!sources.key) return signedResult(['The signing key was not available from the bounded public keyring; this is not evidence that the message was fabricated.'], evidence);
    if (sources.independent) evidence.push(sourceEvidence(sources.independent, 'Independent-host Ubuntu keyserver corroboration'));
    const checked = await openpgp.verify({message, verificationKeys: sources.key});
    await checked.signatures[0].verified;
    const signingKey = await sources.key.getSigningKey(message.getSigningKeyIDs()[0], packet.created);
    if (signingKey.getFingerprint().toUpperCase() !== fingerprint) throw new Error('Verified signing key differs from the complete issuer fingerprint.');
    const primaryFingerprint = sources.key.getFingerprint().toUpperCase();
    let corroboration = sources.independent?.status === 404 ? 'not_found' : 'unavailable';
    if (sources.independentKey) {
      try {
        const other = await openpgp.verify({message, verificationKeys: sources.independentKey});
        await other.signatures[0].verified;
        const otherSigning = await sources.independentKey.getSigningKey(message.getSigningKeyIDs()[0], packet.created);
        if (sources.independentKey.getFingerprint().toUpperCase() !== primaryFingerprint ||
            otherSigning.getFingerprint().toUpperCase() !== fingerprint) throw new Error('Independent key fingerprints disagree.');
        corroboration = 'agrees';
      } catch {
        return signedResult(['A signature check against the Debian key succeeded, but independent-host key corroboration did not validate the same signing key; the conflicting or incomplete evidence is unresolved.'], evidence,
          {corroboration: 'unresolved', signature_verified: null});
      }
    }
    const reasons = [
      `The OpenPGP canonical-text signature verifies against signing key ${fingerprint}, retrieved from ${sources.primary.url}.`,
      corroboration === 'agrees' ? 'The independently fetched Ubuntu keyserver copy also verifies this signature with the same primary and signing fingerprints.'
        : `The independent-host key lookup was ${corroboration === 'not_found' ? 'not found (HTTP 404)' : 'unavailable'}; no independent key corroboration is claimed.`,
      'This establishes signed canonical-text integrity under that key, not human authorship, real-world signer identity, factual accuracy or an independently attested signing time.'
    ];
    return signedResult(reasons, evidence, {signature_verified: true, signing_key_fingerprint: fingerprint,
      primary_key_fingerprint: primaryFingerprint, corroboration,
      signature_declared_created_at: packet.created.toISOString(),
      signed_canonical_text_sha256: await sha256(encoder.encode(message.getText())),
      resolved_input_sha256: await sha256(encoder.encode(text))});
  } catch {
    return signedResult(['The bounded public-key signature check could not be completed or validated; no verified-signature or fabrication claim is made.'], evidence,
      {signature_verified: null});
  }
}
