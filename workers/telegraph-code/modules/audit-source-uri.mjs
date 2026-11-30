// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Retrieve a licensed publisher module; source identity is not exploitability.
import {auditSourceReports} from './audit-source-reports.mjs';

export function parseAuditSourceURI(text) {
  // One complete source reference only; never discard code or task conditions.
  const match = /^(?:(?:audit|review|check) (?:this |the )?(?:solidity |smart.contract )?source:\s*)?(https:\/\/[^\s<>]+)$/i.exec(text.trim());
  if (!match) return null;
  let url;
  try { url = new URL(match[1]); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port || url.search || url.hash) return null;
  // A complete version-pinned npm module, never a mutable tag/range or a guessed repository revision.
  if (url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'unpkg.com') {
    if (url.href !== match[1]) return null; // Reject URL normalization, including dot segments.
    const npmPattern = url.hostname === 'cdn.jsdelivr.net'
      ? /^\/npm\/@openzeppelin\/(contracts(?:-upgradeable)?)@(\d+\.\d+\.\d+)\/([A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*\.sol)$/
      : /^\/@openzeppelin\/(contracts(?:-upgradeable)?)@(\d+\.\d+\.\d+)\/([A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*\.sol)$/;
    const npm = npmPattern.exec(url.pathname);
    if (!npm || npm[2].split('.').some(p => p.length > 1 && p.startsWith('0'))) return null;
    return {requested_url:url.href, source_url:url.href, ref_kind:'npm-version',
      package:`@openzeppelin/${npm[1]}`, requested_version:npm[2], npm_path:npm[3],
      path:`contracts/${npm[3]}`, revision:null};
  }
  const raw = url.hostname === 'raw.githubusercontent.com';
  if (!raw && url.hostname !== 'github.com') return null;
  const pattern = raw
    ? /^\/OpenZeppelin\/(openzeppelin-contracts(?:-upgradeable)?)\/([a-f0-9]{40}|v\d+\.\d+\.\d+)\/(contracts\/[A-Za-z0-9_/-]+\.sol)$/i
    : /^\/OpenZeppelin\/(openzeppelin-contracts(?:-upgradeable)?)\/blob\/([a-f0-9]{40}|v\d+\.\d+\.\d+)\/(contracts\/[A-Za-z0-9_/-]+\.sol)$/i;
  const parts = pattern.exec(url.pathname);
  if (!parts || parts[3].includes('//')) return null;
  if (/^v/i.test(parts[2]) && !parts[2].startsWith('v')) return null;
  const ref = parts[2].toLowerCase();
  const repository = parts[1].toLowerCase();
  // Omit the default repository field to preserve existing response metadata.
  const identity = repository.endsWith('-upgradeable') ? {repository} : {};
  if (ref.startsWith('v')) {
    return {requested_url:url.href, requested_ref:ref, ref_kind:'release-tag', path:parts[3],...identity,
      resolution_url:`https://github.com/OpenZeppelin/${repository}/tree/${ref}`};
  }
  return {requested_url:url.href, revision:ref, path:parts[3],...identity,
    source_url:`https://raw.githubusercontent.com/OpenZeppelin/${repository}/${ref}/${parts[3]}`};
}

async function sha256(bytes) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)), b => b.toString(16).padStart(2,'0')).join('');
}

export function parseReleaseRevision(html, tag) {
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m =>
    /\bdata-target=(['"])react-app\.embeddedData\1/.test(m[1]) && /\btype=(['"])application\/json\1/.test(m[1]));
  if (scripts.length !== 1) throw new Error('Public release tree metadata absent or ambiguous');
  const route = JSON.parse(scripts[0][2])?.payload?.codeViewTreeRoute;
  const ref = route?.refInfo;
  if (route?.path !== '/' || ref?.name !== tag || ref?.refType !== 'tag' ||
      typeof ref?.currentOid !== 'string' || !/^[a-f0-9]{40}$/.test(ref.currentOid)) {
    throw new Error('Public release tree does not establish the requested tag and complete commit SHA');
  }
  return ref.currentOid;
}

export function createAuditSourceURI(fetcher = (...args) => fetch(...args), {timeoutMs = 6000, now = () => Date.now()} = {}) {
  const cache = new Map(), releases = new Map();
  const ttlMs = 10 * 60 * 1000;
  // One total deadline includes both HTTP headers and complete streamed body.
  async function requestBytes(url, limit, accept) {
    const controller = new AbortController();
    let timer, reader;
    const work = (async () => {
      const response = await fetcher(url,{redirect:'manual', signal:controller.signal,
        headers:{'User-Agent':'Telegraph-S2-zkasuran-source-audit/16.0 (public MIT source verification)', 'Accept':accept}});
      if (!response.ok) throw new Error(`Publisher retrieval HTTP ${response.status}`);
      if (response.url && response.url !== url) throw new Error('Publisher response URL changed');
      if (Number(response.headers.get('content-length')) > limit) throw new Error('Publisher response exceeds byte limit');
      if (!response.body) throw new Error('Publisher response body unavailable');
      reader = response.body.getReader();
      const chunks = []; let length = 0;
      while (true) {
        const {done,value} = await reader.read();
        if (done) break;
        length += value.byteLength;
        if (length > limit) throw new Error('Publisher response exceeds byte limit');
        chunks.push(value);
      }
      const bytes = new Uint8Array(length); let offset = 0;
      for (const chunk of chunks) {bytes.set(chunk,offset); offset += chunk.byteLength;}
      return {bytes, response};
    })();
    try {
      return await Promise.race([work,new Promise((_,reject) => {
        timer = setTimeout(() => {controller.abort(); reject(new Error('Publisher retrieval timed out'));},timeoutMs);
      })]);
    } finally {
      clearTimeout(timer); controller.abort();
      if (reader) void reader.cancel().catch(() => {});
    }
  }
  function cached(map,key) {
    const value = map.get(key), at = now();
    if (value && at >= value.at && at - value.at < ttlMs) return value;
    map.delete(key); return null;
  }
  function remember(map,key,value) {
    map.set(key,value);
    while (map.size > 16) map.delete(map.keys().next().value);
  }
  async function resolve(target) {
    if (target.ref_kind !== 'release-tag') return target;
    let record = cached(releases,target.resolution_url), cacheStatus = 'isolate-hit';
    if (!record) {
      cacheStatus = 'miss';
      const {bytes,response} = await requestBytes(target.resolution_url,1048576,'text/html');
      const revision = parseReleaseRevision(new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes),target.requested_ref);
      record = {revision, at:now(), evidence:{url:target.resolution_url, method:'GET',
        http_status:response.status, sha256:await sha256(bytes), bytes:bytes.length,
        fetched_at:new Date(now()).toISOString(), etag:response.headers.get('etag'),
        requested_ref:target.requested_ref, resolved_revision:revision,
        resolution_method:'GitHub public release-tree structured tag name/refType/currentOid'}};
      remember(releases,target.resolution_url,record);
    }
    return {...target, revision:record.revision,
      source_url:`https://raw.githubusercontent.com/OpenZeppelin/${target.repository || 'openzeppelin-contracts'}/${record.revision}/${target.path}`,
      release_resolution:{...record.evidence, cache_status:cacheStatus,
        cache_ttl_seconds:ttlMs/1000, scope:'Release tag resolved at the stated retrieval time; a tag is not permanently immutable.'}};
  }
  async function retrieve(target) {
    const hit = cached(cache,target.source_url);
    if (hit) return {...hit,cache_status:'isolate-hit'};
    const {bytes,response} = await requestBytes(target.source_url,80000,'text/plain');
    const source = new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);
    if (Array.from(source).length > 20000) throw new Error('Publisher source exceeds character limit; no partial audit performed');
    if (!source.startsWith('// SPDX-License-Identifier: MIT') && !source.startsWith('// SPDX-License-Identifier: MIT\r')) {
      throw new Error('Publisher module MIT licence notice absent');
    }
    const record = {source,at:now(),evidence:{url:target.source_url,method:'GET',http_status:response.status,
      sha256:await sha256(bytes),bytes:bytes.length,fetched_at:new Date(now()).toISOString(),
      etag:response.headers.get('etag'),licence:'MIT',revision:target.revision,path:target.path,
      ...(target.ref_kind === 'npm-version' ? {package:target.package,requested_package_version:target.requested_version,
        package_path:target.npm_path,scope:'Version-pinned CDN package source; complete-byte match checked separately. No deployed bytecode or compiler settings established.'} : {})}};
    remember(cache,target.source_url,record);
    return {...record,cache_status:'miss'};
  }
  return async function auditSourceURI(text) {
    const parsed = parseAuditSourceURI(text);
    if (!parsed) return null;
    const target = await resolve(parsed);
    const retrieved = await retrieve(target);
    const body = await auditSourceReports(retrieved.source);
    // Unknown, changed and fixed source never receives a vulnerable-source report.
    if (!body) {
      return {intent:'SMART_CONTRACT_AUDIT_GENERAL',status:'unsupported_source',error:'no_exact_published_report',
        headline:'Source retrieved; no exact published report in this finite catalogue',
        summary:'The pinned source was retrieved, but its complete bytes do not match a module in this finite published-report catalogue. No contract audit or safety conclusion was produced. Supply licensed source-bound audit evidence for this revision.',
        coverage:{contract_audited:false,applicability_established:false,exhaustive_advisory_search:false},
        source_evidence:[...(target.release_resolution ? [target.release_resolution] : []),retrieved.evidence],
        ...(target.release_resolution ? {release_resolution:target.release_resolution} : {}),
        source:[target.source_url],model:null,confidence:null,as_of:new Date(now()).toISOString()};
    }
    body.request_input = {sha256:await sha256(new TextEncoder().encode(text)),encoding:'UTF-8',
      kind:'pinned-publisher-source-reference',unicode_characters:Array.from(text).length,
      requested_url:target.requested_url,resolved_source_url:target.source_url};
    body.audit_input.kind = 'retrieved-source';
    body.retrieved_source = {requested_url:target.requested_url,source_url:target.source_url,
      requested_revision:target.revision,requested_path:target.path,sha256:retrieved.evidence.sha256,
      bytes:retrieved.evidence.bytes,fetched_at:retrieved.evidence.fetched_at,cache_status:retrieved.cache_status};
    if (target.ref_kind === 'npm-version') {
      body.request_input.kind = 'version-pinned-npm-source-reference';
      body.request_input.requested_package = target.package;
      body.request_input.requested_package_version = target.requested_version;
      body.retrieved_source.requested_package = target.package;
      body.retrieved_source.requested_package_version = target.requested_version;
      body.retrieved_source.package_path = target.npm_path;
      body.retrieved_source.reference_scope = 'Fetched version-pinned CDN package module; exact bytes match the separately attributed publisher release. No tag-to-commit resolution, deployed compiler settings, installed package or exploitability is inferred.';
    }
    body.source_evidence = [retrieved.evidence,...body.source_evidence];
    body.source = Array.from(new Set([target.source_url,...body.source]));
    body.summary = `Retrieved pinned source: ${target.source_url}\nSHA-256: ${retrieved.evidence.sha256}\n\n${body.summary}`;
    body.summary_evidence.transformation += '; prefixed retrieved pinned URI and complete-source SHA-256';
    body.coverage.source_reference_retrieved = true;
    if (target.release_resolution) {
      body.release_resolution = target.release_resolution;
      body.request_input.kind = 'resolved-release-source-reference';
      body.request_input.requested_ref = target.requested_ref;
      body.retrieved_source.requested_ref = target.requested_ref;
      body.source_evidence.unshift(target.release_resolution);
      body.source.unshift(target.resolution_url);
      body.summary += `\nRelease tag: ${target.requested_ref} resolved to ${target.revision} at ${target.release_resolution.fetched_at}. Tag resolution cached for at most ${ttlMs/1000} seconds; tags can move. Resolution source: ${target.resolution_url}`;
      body.summary_evidence.transformation += '; suffixed time-bounded tag-to-commit resolution evidence';
    }
    return body;
  };
}
