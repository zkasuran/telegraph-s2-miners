// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Retrieve only immutable URLs already tied to exact public-source catalogue bytes.
import {CATALOG} from './security-source-catalog.mjs';
import {reviewSecuritySource} from './security-source-review.mjs';

const TTL_MS = 600000;
const MAX_BYTES = 65536;
const MAX_CHARACTERS = 20000;
const DEADLINE_MS = 8000;
const URL_INDEX = new Map(Object.entries(CATALOG).map(([digest, entry]) => [entry.source_url, {digest, entry}]));
const UA = 'telegraph-code-security-source-uri/1.0 (+https://github.com/zkasuran; public source identity)';
const hash = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
  b => b.toString(16).padStart(2, '0')).join('');

function permittedSourceLicence(licence) {
  // The immutable catalogue retains the complete publisher notice. ISC grants
  // the same required redistribution rights using different words from MIT.
  // Check named, retained grants; an arbitrary licence string is not consent.
  if (typeof licence?.text !== 'string') return false;
  const text = licence.text.replace(/\s+/g, ' ');
  return licence.name === 'MIT' && text.includes('Permission is hereby granted') ||
    licence.name === 'ISC' && text.includes('Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted') &&
    text.includes('copyright notice and this permission notice appear in all copies');
}

export function parseSecuritySourceURI(text) {
  if (typeof text !== 'string') return null;
  const value = text.trim();
  const record = URL_INDEX.get(value);
  // No input URL normalization, decoding, mutable tags, credentials or redirects.
  // The complete submitted string must equal the catalogued immutable source URI.
  return record && /^https:\/\/raw\.githubusercontent\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/[a-f0-9]{40}\/[^?#%\s]+$/.test(value)
    ? {url: value, ...record} : null;
}

export function createSecuritySourceURI(fetcher = (...args) => fetch(...args), now = () => Date.now()) {
  const memory = new Map();
  const inFlight = new Map();
  async function retrieve(target) {
    const cached = memory.get(target.url);
    const age = cached && now() - cached.at;
    if (cached && age >= 0 && age < TTL_MS) return {...cached, cache: 'memory-hit'};
    memory.delete(target.url);
    if (inFlight.has(target.url)) return {...await inFlight.get(target.url), cache: 'coalesced'};
    if (inFlight.size >= 8) throw new Error('Public source retrieval capacity reached');
    const pending = (async () => {
      const controller = new AbortController();
      let timer;
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => {controller.abort(); reject(new Error('Public source body deadline exceeded'));}, DEADLINE_MS);
      });
      const operation = (async () => {
        // Workers supports manual/follow, not redirect:error. Manual plus the
        // successful-status check rejects 3xx without following any destination.
        const response = await fetcher(target.url, {headers: {'User-Agent': UA}, redirect: 'manual', signal: controller.signal});
        if (!response.ok || response.redirected || response.url && response.url !== target.url) throw new Error('Public source request failed');
        const declared = response.headers.get('content-length');
        if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > MAX_BYTES)) throw new Error('Public source byte limit exceeded');
        if (!response.body) throw new Error('Public source body absent');
        const reader = response.body.getReader();
        const chunks = []; let total = 0;
        try {
          while (true) {
            const {done, value} = await reader.read();
            if (done) break;
            total += value.byteLength;
            if (total > MAX_BYTES) throw new Error('Public source byte limit exceeded');
            chunks.push(value);
          }
        } catch (error) { void reader.cancel().catch(() => {}); throw error; }
        finally { reader.releaseLock(); }
        const bytes = new Uint8Array(total); let offset = 0;
        for (const chunk of chunks) {bytes.set(chunk, offset); offset += chunk.byteLength;}
        if (await hash(bytes) !== target.digest) throw new Error('Public source hash disagrees with pinned catalogue');
        const source = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true}).decode(bytes);
         if (Array.from(source).length > MAX_CHARACTERS || !permittedSourceLicence(target.entry.source_licence)) {
          throw new Error('Public source character limit or licence check failed');
        }
        return {source, bytes: total, at: now(), cache: 'miss'};
      })();
      try {
        const result = await Promise.race([operation, timeout]);
        // A failed/deadline-expired operation never populates isolate memory.
        if (memory.size >= URL_INDEX.size) memory.clear();
        memory.set(target.url, result);
        return result;
      } finally {clearTimeout(timer);}
    })();
    inFlight.set(target.url, pending);
    try {return await pending;} finally {inFlight.delete(target.url);}
  }

  return async text => {
    const target = parseSecuritySourceURI(text);
    if (!target) return null;
    try {
      const captured = await retrieve(target);
      const body = await reviewSecuritySource(captured.source);
      if (!body || body.source_verification.source_sha256 !== target.digest) throw new Error('Retrieved source has no exact report correspondence');
      // Those coordinates refer to fetched source, not the URL in the request.
      for (const issue of body.issues) {
        issue.source_spans = issue.source_spans.map(({input_utf16, input_line, ...span}) => ({...span,
          retrieved_source_utf16: input_utf16, retrieved_source_line: input_line,
          coordinate_scope: 'Retrieved complete source bytes; no source-code span in the URI input'}));
      }
      body.coverage = {...body.coverage, source_selection: 'catalogued-immutable-source-uri',
        source_span_utf16: null, outside_source_characters_utf16: null,
        retrieved_source_span_utf16: {start: 0, end: captured.source.length}};
      body.review_input = {sha256: await hash(new TextEncoder().encode(text)), encoding: 'UTF-8',
        unicode_characters: Array.from(text).length, line_segments: text.split(/\r\n|\r|\n/).length,
        source_preserved: true, scope: 'Complete submitted URI input; retrieved source identity is separate'};
      body.source_retrieval = {requested_url: target.url, fetched_url: target.url,
        revision: target.entry.revision, sha256: target.digest, bytes: captured.bytes,
        retrieved_at: new Date(captured.at).toISOString(), cache: captured.cache,
        cache_ttl_seconds: TTL_MS / 1000, cache_age_seconds: Math.max(0, (now() - captured.at) / 1000),
        verification: 'Complete fetched UTF-8 bytes match pinned source catalogue hash; a URL alone selects no report'};
      return body;
    } catch (error) {
      return {intent: 'SECURITY_REVIEW_GENERAL', error: 'public_source_unavailable',
        summary: 'The requested public source could not be retrieved and verified against its complete pinned bytes. No security conclusion was established.',
        source_retrieval: {requested_url: target.url, verification: 'failed', detail: String(error).slice(0, 180)},
        as_of: new Date(now()).toISOString()};
    }
  };
}
