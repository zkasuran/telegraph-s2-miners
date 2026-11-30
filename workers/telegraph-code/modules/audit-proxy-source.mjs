// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Project verified compiler/source evidence. Never infer a safety verdict from a proxy wrapper.
import {parseAuditRequestEnvelope} from './audit-request-envelope.mjs';

const CHAINS = {
  ethereum: '1', base: '8453', 'op mainnet': '10', optimism: '10',
  arbitrum: '42161', avalanche: '43114', polygon: '137'
};
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const FIELDS = 'compilation,metadata,sources,proxyResolution,runtimeBytecode.onchainBytecode,runtimeBytecode.linkReferences,runtimeBytecode.transformationValues';
const LIMIT = 1048576;

export function parseProxySourceTarget(text) {
  if (typeof text !== 'string' || Array.from(text).length > 20000) return null;
  const envelope = parseAuditRequestEnvelope(text);
  const input = envelope ? envelope.source : text;
  const value = input.trim();
  // Whole-input forms prevent an address in Solidity, another task, or a second
  // JSON field from silently replacing the user's requested audit.
  let match = value.match(/^Audit the proxy contract at (0x[0-9a-fA-F]{40}) on (Ethereum|Base|OP Mainnet|Optimism|Arbitrum|Avalanche|Polygon) using verified source and compiler metadata\.$/i);
  let chain, address, defaulted = false;
  if (match) { address = match[1]; chain = CHAINS[match[2].toLowerCase()]; }
  else {
    match = value.match(/^(ethereum|base|op mainnet|optimism|arbitrum|avalanche|polygon):(0x[0-9a-fA-F]{40})$/i);
    if (match) { chain = CHAINS[match[1].toLowerCase()]; address = match[2]; }
    else if (ADDRESS.test(value)) { address = value; chain = '1'; defaulted = true; }
    else {
      try {
        const url = new URL(value);
        if (url.protocol !== 'https:' || url.username || url.password || url.port || url.search) return null;
        const explorers = {'etherscan.io':'1','basescan.org':'8453','optimistic.etherscan.io':'10',
          'arbiscan.io':'42161','snowtrace.io':'43114','polygonscan.com':'137'};
        match = url.pathname.match(/^\/address\/(0x[0-9a-fA-F]{40})\/?$/);
        if (!match || !explorers[url.hostname] || (url.hash && url.hash !== '#code')) return null;
        chain = explorers[url.hostname]; address = match[1];
      } catch { return null; }
    }
  }
  return {chain_id:chain, address, ethereum_defaulted:defaulted,
    source_field:envelope?.field || null, decoded_input:input};
}

async function sha256(value) {
  const bytes = typeof value === 'string' ? new TextEncoder().encode(value) : value;
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2, '0')).join('');
}

export async function projectVerifiedContract(data, target, evidence) {
  if (!data || data.address?.toLowerCase() !== target.address.toLowerCase() || String(data.chainId) !== target.chain_id) throw new Error('Source identity mismatch');
  const compilation = data.compilation, metadata = data.metadata;
  if (!compilation || compilation.language !== 'Solidity' || compilation.compiler !== 'solc' ||
      !compilation.name || !compilation.fullyQualifiedName || !compilation.compilerSettings ||
      !metadata || metadata.compiler?.version !== compilation.compilerVersion ||
      !['match','exact_match'].includes(data.runtimeMatch)) throw new Error('Missing or inconsistent verified compiler evidence');
  const targetEntries = Object.entries(metadata.settings?.compilationTarget || {});
  if (targetEntries.length !== 1 || targetEntries[0][1] !== compilation.name ||
      targetEntries[0].join(':') !== compilation.fullyQualifiedName) throw new Error('Compilation target mismatch');
  const entries = Object.entries(data.sources || {});
  if (!entries.length || entries.length > 100 || entries.length !== Object.keys(metadata.sources || {}).length) throw new Error('Incomplete source set');
  const sources = [], declarations = [];
  for (const [path, source] of entries) {
    if (typeof source.content !== 'string' || !/^0x[0-9a-f]{64}$/i.test(metadata.sources[path]?.keccak256 || '')) throw new Error('Missing complete source or advertised digest');
    const bytes = new TextEncoder().encode(source.content);
    const notices = source.content.match(/\/\*[\s\S]*?Permission is hereby granted[\s\S]*?\*\//g) || [];
    const spdx = [...source.content.matchAll(/SPDX-License-Identifier:\s*([^\r\n]+)/g)].map(m => m[1].trim());
    sources.push({path, bytes:bytes.length, sha256:await sha256(bytes),
      metadata_keccak256:metadata.sources[path].keccak256,
      digest_scope:'SHA-256 computed over complete fetched UTF-8 content; keccak256 advertised by compiler metadata, not independently recomputed here.',
      license_identifiers:spdx, license_notices:notices});
    // Literal declarations only; source coordinates never purport to be storage reads.
    const pattern = /^[ \t]*bytes32\s+(?:private\s+|internal\s+|public\s+)?constant\s+\w*SLOT\w*\s*=\s*0x[0-9a-f]{64}\s*;/gmi;
    for (const match of source.content.matchAll(pattern)) {
      declarations.push({path, line:source.content.slice(0,match.index).split(/\r\n|\r|\n/).length,
        text:match[0], coordinate_space:'Complete fetched source, one-based lines'});
    }
  }
  const runtime = data.runtimeBytecode?.onchainBytecode;
  if (typeof runtime !== 'string' || !/^0x(?:[0-9a-f]{2})+$/i.test(runtime)) throw new Error('Missing provider-observed runtime bytecode');
  const bytes = Uint8Array.from(runtime.slice(2).match(/../g), b => parseInt(b, 16));
  const linkedLibraries = data.runtimeBytecode.transformationValues?.libraries || {};
  const linkReferences = data.runtimeBytecode.linkReferences || {};
  for (const [file, names] of Object.entries(linkReferences)) {
    for (const [name, locations] of Object.entries(names)) {
      const address = linkedLibraries[file + ':' + name];
      if (!ADDRESS.test(address || '') || !Array.isArray(locations)) throw new Error('Incomplete runtime library linkage');
      for (const location of locations) {
        if (!Number.isInteger(location.start) || location.start < 0 || location.length !== 20 ||
            location.start + 20 > bytes.length ||
            runtime.slice(2 + location.start * 2, 2 + (location.start + 20) * 2).toLowerCase() !== address.slice(2).toLowerCase()) throw new Error('Runtime library address mismatch');
      }
    }
  }
  return {address:data.address, chain_id:String(data.chainId), name:compilation.name,
    compiler:structuredClone(compilation), metadata_settings:structuredClone(metadata.settings),
    verification:{provider:'Sourcify', match_id:data.matchId, runtime_match:data.runtimeMatch,
      creation_match:data.creationMatch, verified_at:data.verifiedAt,
      scope:'Provider verification record; not a local recompile or independently pinned live-chain read.'},
    sources, source_declarations:declarations, runtime:{bytes:bytes.length, sha256:await sha256(bytes),
      linked_libraries:structuredClone(linkedLibraries),link_references:structuredClone(linkReferences)},
    developer_documentation:structuredClone(metadata.output?.devdoc || {}),
    user_documentation:structuredClone(metadata.output?.userdoc || {}), evidence};
}

function documentationText(record) {
  const doc = record.developer_documentation;
  const parts = [];
  for (const key of ['title','notice','details']) if (typeof doc[key] === 'string') parts.push(`${key}: ${doc[key]}`);
  // Preserve complete documented methods, not newly authored findings or labels.
  for (const [signature, item] of Object.entries(doc.methods || {})) {
    parts.push(`${signature}: ${JSON.stringify(item)}`);
  }
  return parts.join('\n');
}

export function createProxySourceReview({fetchImpl = fetch, now = Date.now, deadlineMs = 8000} = {}) {
  const memory = new Map(), pending = new Map();
  async function retrieve(chain, address) {
    const url = `https://sourcify.dev/server/v2/contract/${chain}/${address}?fields=${FIELDS}`;
    const key = chain + ':' + address.toLowerCase();
    const cached = memory.get(key);
    if (cached && now() - cached.at < 60000) return {...cached.result, cache:'memory-hit'};
    if (pending.has(key)) return pending.get(key);
    const job = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), deadlineMs);
      try {
        const response = await fetchImpl(url, {headers:{'User-Agent':'Telegraph-zkasuran-proxy-source-verification/18'}, signal:controller.signal, redirect:'manual'});
        if (!response.ok) throw new Error(`Source provider HTTP ${response.status}`);
        if (Number(response.headers.get('content-length') || 0) > LIMIT) throw new Error('Source response exceeds bound');
        const reader = response.body.getReader(); const chunks = []; let size = 0;
        while (true) {
          const {done, value} = await reader.read();
          if (done) break;
          size += value.length;
          if (size > LIMIT) { await reader.cancel(); throw new Error('Source response exceeds bound'); }
          chunks.push(value);
        }
        const bytes = new Uint8Array(size); let offset = 0;
        for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
        const data = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(bytes));
        const result = {data, evidence:{url, retrieved_at:new Date(now()).toISOString(),
          response_sha256:await sha256(bytes), bytes:size}, cache:'miss'};
        // Only immutable compilation/source metadata is cached briefly; mutable
        // proxy resolution keeps its original retrieval time and a 60-second cap.
        memory.delete(key); memory.set(key, {at:now(), result});
        while (memory.size > 16) memory.delete(memory.keys().next().value);
        return result;
      } finally { clearTimeout(timer); }
    })();
    pending.set(key, job);
    try { return await job; } finally { pending.delete(key); }
  }
  return async function proxySourceReview(text) {
    const target = parseProxySourceTarget(text);
    if (!target) return null;
    const request = {sha256:await sha256(text), original_input:text, ...target};
    try {
      const fetched = await retrieve(target.chain_id, target.address);
      const proxy = await projectVerifiedContract(fetched.data, target, fetched.evidence);
      const resolution = fetched.data.proxyResolution;
      if (resolution?.isProxy !== true || typeof resolution.proxyType !== 'string' ||
          !Array.isArray(resolution.implementations) || resolution.implementations.length !== 1 ||
          !ADDRESS.test(resolution.implementations[0].address) ||
          resolution.implementations[0].address.toLowerCase() === target.address.toLowerCase() ||
          /^0x0{40}$/i.test(resolution.implementations[0].address)) throw new Error('A single resolved proxy implementation was not established');
      const address = resolution.implementations[0].address;
      const implementationFetch = await retrieve(target.chain_id, address);
      const implementation = await projectVerifiedContract(implementationFetch.data,
        {chain_id:target.chain_id,address}, implementationFetch.evidence);
      const libraryEntries = Object.entries(implementation.runtime.linked_libraries);
      if (libraryEntries.length > 4) throw new Error('Linked library evidence exceeds bounded review scope');
      const libraries = [];
      for (const [id, libraryAddress] of libraryEntries) {
        if (!ADDRESS.test(libraryAddress) || /^0x0{40}$/i.test(libraryAddress)) throw new Error('Invalid linked library address');
        const libraryFetch = await retrieve(target.chain_id, libraryAddress);
        libraries.push({id,...await projectVerifiedContract(libraryFetch.data,
          {chain_id:target.chain_id,address:libraryAddress},libraryFetch.evidence)});
      }
      const headline = `Verified proxy evidence: ${proxy.name}; ${resolution.proxyType}; audit risk unassessed.`;
      const summary = [headline,
        `Chain ID ${target.chain_id}; proxy ${proxy.address}; compiler ${proxy.compiler.compilerVersion}.`,
        `Provider-resolved implementation ${implementation.address}: ${implementation.name}; compiler ${implementation.compiler.compilerVersion}.`,
        'Verbatim proxy developer documentation:', documentationText(proxy),
        'Verbatim source slot declarations (not live storage reads):',
        proxy.source_declarations.map(d => `${d.path}:${d.line}: ${d.text}`).join('\n'),
        `Proxy compiler settings: ${JSON.stringify(proxy.compiler.compilerSettings)}`,
        `Implementation compiler settings: ${JSON.stringify(implementation.compiler.compilerSettings)}`,
        `Implementation runtime library linkage: ${JSON.stringify(implementation.runtime.linked_libraries)}.`,
        ...libraries.map(library => `Linked library ${library.id}: ${library.address}; compiler ${library.compiler.compilerVersion}; source ${library.evidence.url}.`),
        'Source verification is not a security audit. No exploitability, initialization, live admin authority, storage-layout upgrade compatibility or economic safety conclusion is established.',
        `Source: ${fetched.evidence.url}; retrieved ${fetched.evidence.retrieved_at}.`,
        `Implementation source: ${implementationFetch.evidence.url}; retrieved ${implementationFetch.evidence.retrieved_at}.`,
        'Implementation resolution is provider-observed and not pinned to a block; cached observations expire after 60 seconds and retain their original retrieval time.'
      ].join('\n\n');
      return {intent:'SMART_CONTRACT_AUDIT_GENERAL', status:'verified_proxy_evidence', headline, summary,
        request_input:request, proxy, implementation, linked_libraries:libraries,
        proxy_resolution:{...structuredClone(resolution), retrieved_at:fetched.evidence.retrieved_at,
          scope:'Sourcify provider resolution; not independently read or block-pinned.'},
        source_cache:{proxy:fetched.cache,implementation:implementationFetch.cache,max_age_seconds:60},
        coverage:{proxy_source_retrieved:true,implementation_source_retrieved:true,compiler_metadata_retrieved:true,
          contract_audited:false,applicability_established:false,live_storage_read:false,local_recompile:false},
        summary_evidence:{source_kind:'api',transformation:'Direct compilation/verification projection, complete verbatim proxy developer documentation and literal source slot declarations. No generated findings or severity labels.'},
        model:null,confidence:null,as_of:new Date(now()).toISOString()};
    } catch (error) {
      return {intent:'SMART_CONTRACT_AUDIT_GENERAL',status:'proxy_evidence_unavailable',error:'proxy_source_unavailable',
        detail:String(error).slice(0,180),request_input:request,
        headline:'Verified proxy evidence unavailable; no audit verdict established.',
        summary:'Complete, identity-consistent verified proxy and implementation source evidence could not be retrieved. No security verdict or vulnerability finding was produced.',
        coverage:{contract_audited:false,applicability_established:false},model:null,confidence:0,as_of:new Date(now()).toISOString()};
    }
  };
}
