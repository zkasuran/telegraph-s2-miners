import { verifyAccountProof } from './account-proof-verifier.js';
import { parseLayerZero, layerZeroReceipts } from './layerzero-receipts.js';
import { crosschainFormatInput,crosschainFormatAnswer } from './crosschain-format.js';
import { parseLayerZeroDiscovery, layerZeroDiscovery } from './layerzero-discovery.js';
import { parseAcross, acrossFill } from './across-fill.js';
// Public ledger observations only. No model-generated facts or bridge proofs.
const UA = 'VerifyWire-CrossChain/10.0 (Telegraph S2; paced read-only verification)';
// Public endpoint identities are checked at runtime, never assumed from a URL.
const PREFERRED = {
  ethereum: ['https://rpc.mevblocker.io'],
  base: ['https://base-mainnet.public.blastapi.io', 'https://base-public.nodies.app'],
  arbitrum: ['https://arbitrum-one.public.blastapi.io', 'https://arbitrum-one-public.nodies.app'],
  optimism: ['https://optimism-public.nodies.app', 'https://mainnet.optimism.io', 'https://optimism-rpc.publicnode.com'],
  // Advertised by chainid.network; both returned chain 137 and matching
  // canonical-hash-pinned USDT state in g16/out/polygon-provider-checks.json.
  // The existing Polygon pair repeatedly returned HTTP429 during live checks.
  polygon: ['https://polygon.drpc.org', 'https://rpc-mainnet.matic.quiknode.pro']
};
const SECONDARY = {
  ethereum: 'https://ethereum-rpc.publicnode.com', base: 'https://base-rpc.publicnode.com',
  arbitrum: 'https://arbitrum-one-rpc.publicnode.com', optimism: 'https://optimism-rpc.publicnode.com',
  polygon: 'https://polygon-bor-rpc.publicnode.com', sepolia: 'https://ethereum-sepolia-rpc.publicnode.com',
  'base-sepolia': 'https://base-sepolia-rpc.publicnode.com'
};
const queues = new Map(), next = new Map(), cooldown = new Map();
const cache = new Map(), pending = new Map();
// Exact name()/symbol() pairs corroborated at a canonical Ethereum hash on
// MEV Blocker and PublicNode; contract identities independently match Trust
// Wallet's MIT tokenlist. Evidence: g16/out/identity-checks.json and raw/.
// Resolve identity only: per-chain contracts, supply and decimals stay live.
const TOKEN_NAMES = {'usd coin':'usdc','tether usd':'usdt','wrapped ether':'weth'};
function tokenNames(text) {
  const mentions=[];
  for(const [name,symbol] of Object.entries(TOKEN_NAMES)) {
    const pattern=name.split(' ').join('\\s+');
    for(const m of text.matchAll(new RegExp(`\\b${pattern}\\b`,'gi'))) mentions.push({start:m.index,end:m.index+m[0].length,symbol});
  }
  return mentions;
}
function withoutTokenNames(text) {
  const chars=text.split('');
  for(const m of tokenNames(text)) for(let i=m.start;i<m.end;i++) chars[i]=' ';
  return chars.join('');
}
function fail(message, status = 400) { return Object.assign(new Error(message), {status}); }
function quantity(v) {
  if (typeof v !== 'string' || !/^0x(?:0|[1-9a-f][0-9a-f]*)$/i.test(v)) throw fail('Invalid RPC quantity.', 502);
  return BigInt(v);
}
function uint(v) {
  if (typeof v !== 'string' || !/^0x[0-9a-f]{64}$/i.test(v)) throw fail('Contract did not return ABI uint256.', 502);
  return BigInt(v);
}
function result(row) {
  if (row?.error || row?.result == null) throw fail(row?.error?.message || 'RPC result unavailable.', 502);
  return row.result;
}
function header(v, requested) {
  if (!/^0x[0-9a-f]{64}$/i.test(v?.hash || '') || !/^0x[0-9a-f]{64}$/i.test(v?.stateRoot || '')) throw fail('Invalid block header.', 502);
  const number = quantity(v.number), timestamp = quantity(v.timestamp);
  if (number > BigInt(Number.MAX_SAFE_INTEGER) || timestamp > BigInt(Math.floor(Date.now()/1000) + 60)) throw fail('Invalid block height/time.', 502);
  if (requested.startsWith('0x') && number !== BigInt(requested)) throw fail('RPC returned another block height.', 502);
  return v;
}
export function exactUnits(raw, decimals) {
  const s = raw.toString().padStart(decimals + 1, '0');
  return decimals ? (s.slice(0, -decimals) + '.' + s.slice(-decimals)).replace(/\.?0+$/, '') || '0' : s;
}
export function decodeViewCall(data, value) {
  const selector=data.toLowerCase();
  if(selector==='0x313ce567' || selector==='0x18160ddd') {
    if(!/^0x[0-9a-f]{64}$/i.test(value)) return null;
    const n=BigInt(value);
    if(selector==='0x313ce567' && n>255n) return null;
    return {method:selector==='0x313ce567'?'decimals()':'totalSupply()',value:n.toString(),type:selector==='0x313ce567'?'uint8':'uint256 base units'};
  }
  if(!['0x95d89b41','0x06fdde03'].includes(selector)) return null;
  const hex=value.slice(2);
  let payload;
  if(hex.length===64) payload=hex.replace(/(?:00)+$/,'');
  else {
    if(hex.length<128 || hex.length%64!==0) return null;
    const offset=BigInt('0x'+hex.slice(0,64));
    if(offset!==32n) return null;
    const length=BigInt('0x'+hex.slice(64,128));
    if(length>4096n || 128+Number(length)*2>hex.length) return null;
    payload=hex.slice(128,128+Number(length)*2);
  }
  try {
    const bytes=Uint8Array.from(payload.match(/../g)||[],p=>parseInt(p,16));
    const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
    if(/[\u0000-\u001f\u007f]/.test(text)) return null;
    return {method:selector==='0x95d89b41'?'symbol()':'name()',value:text,type:hex.length===64?'bytes32 text':'string'};
  } catch {return null;}
}
export function snapshotSummary(body) {
  const answered=body.reads.filter(r=>r.ok);
  const timing=answered.map(r=>`${r.chain} block ${r.block_number}, ${r.block_timestamp}`).join('; ');
  const corroboration=`${answered.filter(r=>r.state_corroborated).length}/${answered.length} observed chain states agree on two public RPC services`+
    (body.finality_constraint || ['safe','finalized'].includes(body.requested_block)?`; ${answered.filter(r=>r.finality_corroborated).length}/${answered.length} finality boundaries corroborated`:'');
  const coverage=`${answered.length}/${body.chains.length} requested chains answered`+(body.unreachable.length?`; unavailable: ${body.unreachable.join(', ')}`:'');
  if(body.mode==='state_roots') {
    const values=answered.map(r=>`${r.chain}: ${r.state_root_available?'state root '+r.state_root:'state root unavailable (RPC reported zero)'}, canonical block hash ${r.block_hash}`).join('; ');
    return `Canonical execution-header observations: ${values || 'unavailable'}. ${coverage}; ${answered.filter(r=>r.state_root_available).length}/${body.chains.length} nonzero state-root commitments available. ${answered.filter(r=>r.header_corroborated).length}/${answered.length} headers (chain ID, height, hash, state root and timestamp) agree on two public RPC services.${body.finality_constraint || ['safe','finalized'].includes(body.requested_block)?` ${answered.filter(r=>r.finality_corroborated).length}/${answered.length} provider-reported finality boundaries corroborated.`:''} Snapshot heights and UTC times: ${timing || 'unavailable'}. Different chains have independent state roots; equality is not expected. Header agreement is not a Merkle inclusion, consensus, rollup-settlement or bridge-message execution proof.`;
  }
  if(body.mode==='token_supply') {
    const values=answered.map(r=>`${r.chain}: ${r.supply} ${body.symbol}`).join('; ');
    const verdict=body.supply_equal===null?'insufficient coverage for a supply comparison':body.supply_equal?'listed supplies are equal':'listed supplies differ; equality is not required across separate token contracts';
    const largest=body.largest_supply_chain?` Largest observed supply: ${body.largest_supply_chain} (${body.largest_supply_exact} ${body.symbol}).`:'';
    return `${body.symbol} ERC-20 totalSupply: ${values || 'unavailable'}. ${verdict}. Listed-contract sum: ${body.aggregate_supply_exact ?? 'unavailable'} ${body.symbol}.${largest} ${coverage}. ${corroboration}. ${body.independently_verified?'All requested state observations corroborated.':'Independent verification incomplete.'} Snapshot heights and UTC times: ${timing || 'unavailable'}. These are separate chain snapshots, not a bridge-backing proof.`;
  }
  const decoded=answered.filter(r=>r.decoded_value!==undefined);
  const decodedText=decoded.length?` ${decoded[0].decoded_method}: ${decoded.map(r=>`${r.chain}: ${JSON.stringify(r.decoded_value)} (${r.decoded_type})`).join('; ')}.`:'';
  const values=body.identical?`identical return bytes ${answered[0].value}`:answered.map(r=>`${r.chain}: ${r.value}`).join('; ') || 'unavailable';
  const verdict=!body.complete || answered.length<2?'Comparison incomplete':body.identical?'Return bytes agree on every requested chain':'Return bytes differ across the requested chains';
  return `${verdict}.${decodedText} View call ${body.calldata} to ${body.contract_address}: ${values}. ${coverage}. ${corroboration}. ${body.independently_verified?'All requested state observations corroborated.':'Independent verification incomplete.'} Snapshot heights and UTC times: ${timing || 'unavailable'}. Canonical block hashes and RPC sources accompany each observation.`;
}
function chainMentions(text, helpers) {
  const candidates=[];
  const aliases={...Object.fromEntries(Object.keys(helpers.CHAINS).map(c=>[c,c])),...helpers.ALIASES};
  for(const [alias,chain] of Object.entries(aliases)) {
    if(!helpers.CHAINS[chain]) continue;
    const pattern=alias.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/[-\s]+/g,'[-_\\s]+');
    for(const m of text.matchAll(new RegExp(`\\b${pattern}\\b`,'gi'))) candidates.push({start:m.index,end:m.index+m[0].length,chain});
  }
  // Long aliases own their span: OP Mainnet is not Ethereum "mainnet";
  // Base Sepolia is not an additional Sepolia chain.
  candidates.sort((a,b)=>(b.end-b.start)-(a.end-a.start) || a.start-b.start);
  const kept=[];
  for(const c of candidates) if(!kept.some(k=>c.start<k.end && k.start<c.end)) kept.push(c);
  kept.sort((a,b)=>a.start-b.start);
  return [...new Set(kept.map(c=>c.chain))];
}
function scopedBlockHeights(text, helpers) {
  const matches=[];
  const aliases={...Object.fromEntries(Object.keys(helpers.CHAINS).map(c=>[c,c])),...helpers.ALIASES};
  for(const [alias,chain] of Object.entries(aliases)) {
    if(!helpers.CHAINS[chain]) continue;
    const name=alias.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/[-\s]+/g,'[-_\\s]+');
    const re=new RegExp(`\\b${name}\\s+(?:at\\s+)?(?:block(?:\\s+(?:height|number))?|height)\\s*#?\\s*([+-]?[0-9][^\\s;!?]*)`,'gi');
    for(const m of text.matchAll(re)) matches.push({start:m.index,end:m.index+m[0].length,chain,value:m[1]});
  }
  // As with chain mentions, a longer alias owns its span (Base Sepolia is not
  // also Sepolia, and OP Mainnet is not Ethereum's mainnet).
  matches.sort((a,b)=>(b.end-b.start)-(a.end-a.start)||a.start-b.start);
  const kept=[];
  for(const m of matches) if(!kept.some(k=>m.start<k.end&&k.start<m.end)) kept.push(m);
  return kept;
}
function explicitHeight(value) {
  value=value.replace(/[.,)]+$/, '');
  if(!/^(?:0x[0-9a-f]+|[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)$/i.test(value)) throw fail('Invalid explicit block height.');
  const n=BigInt(value.replace(/,/g,''));
  if(n>BigInt(Number.MAX_SAFE_INTEGER)) throw fail('Invalid block selector; height exceeds the exact supported range.');
  return '0x'+n.toString(16);
}
export function parseSnapshot(q, helpers, blob = '') {
  const text = [...new Set([q.get('question'), q.get('query'), q.get('q'), blob].filter(Boolean))].join(' ');
  if(text.length>8192) throw fail('Question exceeds 8192 characters.');
  // "Wrapped Ether" is a token name, not an additional Ethereum request.
  // Preserve string offsets for per-chain block ownership.
  const chainText=withoutTokenNames(text);
  for(const k of ['chains','networks','chain','network','token','symbol','asset','to','contract','data','block','block_number','block_height','block_tag']) {
    if(new Set(q.getAll(k)).size>1) throw fail('Conflicting repeated parameter: '+k);
  }
  const chainRaw = q.get('chains') || q.get('networks') || q.get('chain') || q.get('network');
  const names = [];
  const normalize = s => {
    s = s.trim().toLowerCase().replace(/[_+]/g,' ');
    if (/^(?:\d+|0x[0-9a-f]+)$/.test(s)) return Object.keys(helpers.CHAINS).find(c => BigInt(helpers.CHAINS[c].id) === BigInt(s));
    if(helpers.CHAINS[s]) return s;
    const c=helpers.ALIASES?.[s] || helpers.ALIASES?.[s.replace(/\s+/g,'')];
    return c && helpers.CHAINS[c]?c:undefined;
  };
  if (chainRaw) {
    const segments=chainRaw.split(/[,;]|\s+(?:and|vs\.?)\s+|\s*&\s*/i);
    const parts=segments.flatMap(s=>normalize(s)?[s]:s.trim().split(/\s+/));
    for (const p of parts) {
      const c = normalize(p);
      if (!c) throw fail('Unsupported requested chain: ' + p);
      if (!names.includes(c)) names.push(c);
    }
  } else {
    names.push(...chainMentions(chainText,helpers));
    // A named network list in prose is also a coverage constraint. Reject an
    // unknown member rather than dropping it while keeping recognized names.
    for(const m of chainText.matchAll(/\b(?:on|across|between)\s+(.+?)(?=\s+(?:at|as\s+of|using|with|for|report(?:ing)?|give|return(?:s)?|is|are|today|now)\b|[.!?\n]|$)/gi)) {
      const list=m[1].trim().replace(/^the\s+/i,'').replace(/\s+(?:chains|networks)$/i,'');
      const parts=list.split(/[,;]|\s+(?:and|vs\.?|versus)\s+|\s*&\s*/i).map(s=>s.trim()).filter(Boolean);
      if(parts.length && parts.some(normalize)) {
        for(const part of parts) if(!normalize(part)) throw fail('Unsupported or ambiguous requested chain in question: '+part,422);
      }
    }
  }
  if (names.length > 7) throw fail('At most seven chains may be compared.');
  const selectors = ['block','block_number','block_height','block_tag'].map(k => q.get(k)).filter(v => v !== null);
  const foundScoped=scopedBlockHeights(text,helpers);
  // Preserve the established common-selector form, e.g. "on Base and
  // Optimism at block N". A lone trailing selector still applies to that list.
   const scoped=foundScoped.length===1 && (names.length===1 || names.length>1 && !chainMentions(chainText.slice(foundScoped[0].end),helpers).length)?[]:foundScoped,blocks={};
  for(const m of scoped) {
    const value=explicitHeight(m.value);
    if(blocks[m.chain]&&blocks[m.chain]!==value) throw fail('Conflicting block selectors for '+m.chain+'.');
    blocks[m.chain]=value;
  }
  if(scoped.length) {
    if(!names.length || names.some(c=>!blocks[c]) || Object.keys(blocks).some(c=>!names.includes(c))) throw fail('Provide exactly one explicit height for every requested chain; no missing chain height is inferred.');
    if(selectors.some(v=>!['safe','finalized'].includes(v.trim().toLowerCase()))) throw fail('A global block selector cannot override per-chain heights.');
  }
  if (q.has('block_hash')) throw fail('Cross-chain block_hash needs a separate hash for each chain; use a height or finality tag.', 422);
  // "At height N" is the same explicit snapshot constraint as "at block N".
  // Capture the entire numeric token: partial matches must not turn a negative,
  // fractional, exponent or malformed grouped height into another block.
  for (const m of text.matchAll(/\b(?:block(?:\s+(?:height|number))?|height)\s*#?\s*([+-]?[0-9][^\s;!?]*)/gi)) {
    if(scoped.some(s=>m.index>=s.start&&m.index+m[0].length<=s.end)) continue;
    if(scoped.length) throw fail('Unassigned global height conflicts with per-chain heights.');
    selectors.push(explicitHeight(m[1]));
  }
  selectors.push(...[...text.matchAll(/\b(latest|safe|finalized)\b/gi)].map(m => m[1].toLowerCase()));
  const normalized = selectors.map(v => {
    v=v.trim().toLowerCase();
    if (['latest','safe','finalized'].includes(v)) return v;
    if (/^(?:\d+|0x[0-9a-f]+)$/.test(v) && BigInt(v)<=BigInt(Number.MAX_SAFE_INTEGER)) return '0x'+BigInt(v).toString(16);
    throw fail('Invalid block selector; use latest, safe, finalized or a nonnegative height.');
  });
  const heights=[...new Set(normalized.filter(v=>v.startsWith('0x')))];
  const tags=[...new Set(normalized.filter(v=>!v.startsWith('0x')))];
  if (heights.length>1 || tags.length>1) throw fail('Conflicting block selectors.');
  if (!heights.length && !scoped.length && /\b(?:historical|yesterday|last year|\d{4}-\d{2}-\d{2})\b/i.test(text)) throw fail('A historical date requires an explicit block height; latest is not substituted.', 422);
   if(scoped.length&&tags.includes('latest')) throw fail('Latest cannot replace explicit per-chain heights.');
   const block=scoped.length?'per_chain':heights[0] || tags[0] || 'latest';
   const constraint=(scoped.length||heights.length) && tags.length && tags[0]!=='latest' ? tags[0] : null;
   const selection=scoped.length?{blocks}:{};
  const namedAddresses=[...text.matchAll(/\b(?:contract(?:\s+address)?|to)\s*[:=]?\s*(0x[0-9a-f]{40})\b/gi)].map(m=>m[1].toLowerCase());
  const namedData=[...text.matchAll(/\b(?:calldata|data|selector)\s*[:=]?\s*(0x[0-9a-f]+)\b/gi)].map(m=>m[1].toLowerCase());
  // ERC-20 method selectors are fixed by the fetched public specification.
  const methods=[...text.matchAll(/\b(decimals|symbol|name|totalSupply)\s*\(\s*\)/gi)].map(m=>m[1].toLowerCase());
  const selectorsByMethod={decimals:'0x313ce567',symbol:'0x95d89b41',name:'0x06fdde03',totalsupply:'0x18160ddd'};
  const toValues=[...new Set([q.get('to'),q.get('contract'),...namedAddresses].filter(Boolean).map(v=>v.toLowerCase()))];
  const dataValues=[...new Set([q.get('data'),...namedData,...(toValues.length?methods.map(m=>selectorsByMethod[m]):[])].filter(Boolean).map(v=>v.toLowerCase()))];
  if(toValues.length>1 || dataValues.length>1) throw fail('Conflicting contract addresses or calldata; submit one view call.');
  const to=toValues[0], data=dataValues[0];
  if(/\baccount[\s_-]+proofs?\b/i.test(text)) {
    const addresses=[...new Set([to,...(text.match(/\b0x[0-9a-f]{40}\b/gi)||[])].filter(Boolean).map(v=>v.toLowerCase()))];
    if(addresses.length!==1 || names.length<2) throw fail('Account proofs require one explicit address and at least two supported chains.',422);
    if(data || methods.length || ['token','symbol','asset','proof','account_proof','expected_root','state_root','storage_keys','storage_key','slot'].some(k=>q.has(k)) || /\b(?:storage|slots?|transactions?|receipts?|messages?|bridge|rollup|consensus|settlement|balances?Of)\b|\b0x[0-9a-f]{64}\b/i.test(text)) throw fail('This mode retrieves and verifies only account inclusion or exclusion proofs against observed execution-header roots.',422);
    return {mode:'account_proof',chains:names,address:addresses[0],block,constraint,...selection};
  }
  const wantsHeaders=/\bstate[\s_-]*roots?\b|\b(?:block|execution|canonical)[\s_-]*headers?\b/i.test(text);
  if(wantsHeaders) {
    if(/\b0x[0-9a-f]{64}\b/i.test(text) || ['state_root','root','expected_root','expected_state_root'].some(k=>q.has(k))) throw fail('This route observes headers; a supplied root or hash is not silently treated as verified.',422);
    if(/\b(?:messages?|merkle|proofs?|bridge|inclusion|settlement|balance|allowance|circulating|supply|contracts?|tokens?|storage|transactions?|receipts?)\b/i.test(text) || to || data || methods.length || ['token','symbol','asset'].some(k=>q.has(k))) throw fail('Execution-header observations cannot answer a contract metric or construct an inclusion, consensus, rollup or bridge proof.',422);
    if(names.length<2) throw fail('Name at least two supported chains for execution-header observations.',422);
    return {mode:'state_roots',chains:names,block,constraint,...selection};
  }
  if (to || data) {
    if (!/^0x[0-9a-f]{40}$/i.test(to || '') || !/^0x(?:[0-9a-f]{2})*$/i.test(data || '') || data.length>8194) throw fail('Raw calls require a valid contract address and even-length hex calldata.');
    return {mode:'view_call', chains:names.length?names:['ethereum','base'], to, data, block, constraint,...selection};
  }
  if(methods.some(m=>m!=='totalsupply')) throw fail('A named view method requires one explicit contract address.',422);
  const tokenRaw=q.get('token') || q.get('symbol') || q.get('asset') || text;
  if (/\b(?:circulating|max(?:imum)? supply|lifetime mint|message|merkle|proof|bridge transaction|balanceOf|balance|allowance)\b/i.test(tokenRaw+' '+text)) throw fail('This route observes ERC-20 totalSupply or explicit raw view calls; the requested metric or bridge proof is unsupported.', 422);
  const addresses=[...new Set((tokenRaw.match(/\b0x[0-9a-f]{40}\b/gi)||[]).map(s=>s.toLowerCase()))];
  const knownSymbols=[...new Set(Object.values(helpers.MAJORS).flatMap(m=>Object.keys(m)))];
   const nameSymbols=[...new Set(tokenNames(tokenRaw+' '+text).map(m=>m.symbol))];
   if(nameSymbols.length && /\b(?:bridged|staked|synthetic|wormhole|axelar)\b|\b(?:usdc|usdt|weth)\.(?:e|b)\b/i.test(tokenRaw+' '+text)) throw fail('A bridged or qualified token name requires its exact contract address; no native-contract identity is substituted.',422);
   const explicitTokens=['token','symbol','asset'].map(k=>q.get(k)).filter(Boolean);
   const identityText=nameSymbols.length?[tokenRaw,text,...explicitTokens].join(' '):tokenRaw;
   const symbols=[...new Set([...knownSymbols.filter(s=>new RegExp(`\\b${s}\\b`,'i').test(identityText)),...nameSymbols])];
   if(nameSymbols.length && (explicitTokens.some(v=>!tokenNames(v).length && !knownSymbols.some(s=>new RegExp(`\\b${s}\\b`,'i').test(v))) || /\b0x[0-9a-f]{40}\b/i.test(identityText) || symbols.length!==1)) throw fail('Conflicting token name, symbol or address; submit one unqualified token identity.',422);
  if(addresses.length>1 || !addresses.length && symbols.length!==1) throw fail('Name exactly one supported token symbol or one complete contract address.',422);
  const subject=addresses[0] || symbols[0];
  const chains=names.length?names:Object.keys(helpers.MAJORS).filter(c=>helpers.resolveToken(subject,c));
  if (!chains.length) throw fail('Name a known token or a contract view call.');
  const tokens=chains.map(c=>helpers.resolveToken(subject,c));
  if (tokens.some(t=>!t)) throw fail('Token is not known on every requested chain; no chain is silently dropped.', 422);
   return {mode:'token_supply', chains, tokens, block, constraint,...selection};
}
async function batch(url, calls) {
  const previous=queues.get(url)||Promise.resolve();
  const task=previous.catch(()=>{}).then(async()=>{
    if ((cooldown.get(url)||0)>Date.now()) throw fail('Provider-requested cooldown.',502);
    const wait=(next.get(url)||0)-Date.now();
    if(wait>0) await new Promise(r=>setTimeout(r,wait));
    try {
      const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json','user-agent':UA},
        body:JSON.stringify(calls.map(([method,params],i)=>({jsonrpc:'2.0',id:i+1,method,params}))),signal:AbortSignal.timeout(4500)});
      if(r.status===429) {
        const h=r.headers.get('retry-after'); const seconds=h==null?NaN:Number(h);
        const until=Number.isFinite(seconds)?Date.now()+seconds*1000:Date.parse(h||'');
        cooldown.set(url,Math.max(Date.now()+30000,Number.isFinite(until)?until:0));
      }
      if(!r.ok) throw fail('RPC HTTP '+r.status,502);
      const rows=await r.json();
      if(!Array.isArray(rows)) throw fail('RPC batch unavailable.',502);
      if(rows.some(x=>x.error && /rate.?limit|quota|too many requests|exceeded.*(?:capacity|limit)/i.test(x.error.message||''))) cooldown.set(url,Date.now()+30000);
      return calls.map((_,i)=>{
        const found=rows.filter(x=>x.id===i+1);
        if(found.length!==1) throw fail('Missing or duplicate RPC result.',502);
        return found[0];
      });
    } finally { next.set(url,Date.now()+(url==='https://mainnet.optimism.io'?2000:400)); }
  });
  queues.set(url,task);
  try { return await task; } finally { if(queues.get(url)===task) queues.delete(url); }
}
async function observe(chain, token, inputs, helpers) {
  const sources=[], errors=[];
  const requestedFinality=inputs.constraint || (['safe','finalized'].includes(inputs.block)?inputs.block:null);
  const providers=[...new Set([...(PREFERRED[chain] || []),...helpers.CHAINS[chain].rpcs,SECONDARY[chain]].filter(Boolean))];
  let snap=null, values=null, source=null, boundary=null;
  let finalityHeads=[];
  const callsFor=pin=>inputs.mode==='state_roots'?[]:inputs.mode==='token_supply'?
    ['0x18160ddd','0x313ce567'].map(data=>['eth_call',[{to:token.address,data},pin]]):
    [['eth_call',[{to:inputs.to,data:inputs.data},pin]]];
  for(const url of providers) {
    const attemptHeads=[];
    let attemptBoundary=null;
    let headerSelector=inputs.block;
    try {
      const first=await batch(url,[['eth_chainId',[]],['eth_getBlockByNumber',[inputs.block,false]],
        ...(inputs.constraint?[['eth_getBlockByNumber',[inputs.constraint,false]]]:[])]);
      if(quantity(result(first[0]))!==BigInt(helpers.CHAINS[chain].id)) throw fail('RPC returned the wrong chain ID.',502);
      let candidate=header(result(first[1]),inputs.block);
      if (['safe','finalized'].includes(inputs.block)) {
        attemptHeads.push({url,tag:inputs.block,block_number:Number(quantity(candidate.number)),block_hash:candidate.hash});
        for(const other of providers.filter(u=>u!==url && (cooldown.get(u)||0)<=Date.now())) {
          try {
            const check=await batch(other,[['eth_chainId',[]],['eth_getBlockByNumber',[inputs.block,false]]]);
            if(quantity(result(check[0]))!==BigInt(helpers.CHAINS[chain].id)) throw fail('Finality RPC returned another chain.',502);
            const h=header(result(check[1]),inputs.block);
            attemptHeads.push({url:other,tag:inputs.block,block_number:Number(quantity(h.number)),block_hash:h.hash});
            if(quantity(h.number)<quantity(candidate.number)) {
              try { candidate=header(result((await batch(url,[['eth_getBlockByNumber',[h.number,false]]]))[0]),h.number); headerSelector=h.number; }
              catch(e) {e.lowerBoundaryUnavailable=true;throw e;}
            }
            // A failed first alternate must not suppress a working third service.
            break;
          } catch(e) {
            if(e.lowerBoundaryUnavailable) throw e;
            errors.push({url:other,error:'Finality boundary: '+String(e.message||e).slice(0,160)});
          }
        }
      }
      if(inputs.constraint) {
        const h=header(result(first[2]),inputs.constraint);
        if(quantity(candidate.number)>quantity(h.number)) throw fail('Requested height exceeds the '+inputs.constraint+' boundary.',422);
        attemptBoundary={tag:inputs.constraint,block_number:Number(quantity(h.number)),block_hash:h.hash};
        attemptHeads.push({url,tag:inputs.constraint,block_number:attemptBoundary.block_number,block_hash:h.hash});
      }
      const pin={blockHash:candidate.hash,requireCanonical:true};
      const stateCalls=callsFor(pin);
      const rows=stateCalls.length?await batch(url,stateCalls):[];
      const v=rows.map(result);
      if(inputs.mode==='token_supply') { uint(v[0]); if(uint(v[1])>255n) throw fail('Invalid token decimals.',502); }
      else if(inputs.mode==='view_call' && (typeof v[0]!=='string' || !/^0x(?:[0-9a-f]{2})*$/i.test(v[0]) || v[0]==='0x')) throw fail('No nonempty return value from the contract.',502);
      snap=candidate; values=v; source=url; boundary=attemptBoundary; finalityHeads=attemptHeads;
      sources.push({url,kind:'rpc',block_hash:snap.hash,header_params:[headerSelector,false],state_params:callsFor(pin).map(c=>c[1]),status:'observed'});
      break;
    } catch(e) { if(e.status===422) throw e; errors.push({url,error:String(e.message||e).slice(0,180)}); }
  }
  if(!snap) return {chain,chain_id:helpers.CHAINS[chain].id,ok:false,error:'Requested snapshot unavailable.',errors};
  let headerConfirmed=false, stateConfirmed=false;
  for(const alternate of providers.filter(u=>u!==source)) {
    try {
      const pin={blockHash:snap.hash,requireCanonical:true};
      const rows=await batch(alternate,[['eth_chainId',[]],['eth_getBlockByNumber',[snap.number,false]],...callsFor(pin),
        ...(requestedFinality?[['eth_getBlockByNumber',[requestedFinality,false]]]:[])]);
      if(quantity(result(rows[0]))!==BigInt(helpers.CHAINS[chain].id)) throw fail('Second RPC returned the wrong chain ID.',502);
      const h=header(result(rows[1]),snap.number);
      if(h.hash.toLowerCase()!==snap.hash.toLowerCase() || h.stateRoot.toLowerCase()!==snap.stateRoot.toLowerCase() || h.timestamp!==snap.timestamp) throw fail('Public RPC headers disagree at the same height.',409);
      headerConfirmed=true;
      const v=rows.slice(2,2+values.length).map(result);
      if(v.some((x,i)=>String(x).toLowerCase()!==values[i].toLowerCase())) throw fail('Public RPC state disagrees at the same hash.',409);
      stateConfirmed=true;
      if(requestedFinality) {
        try {
          const h=header(result(rows[2+values.length]),requestedFinality);
          if(quantity(snap.number)>quantity(h.number)) throw fail('Second service finality boundary is below the requested height.',409);
          if(!finalityHeads.some(head=>head.url===alternate)) finalityHeads.push({url:alternate,tag:requestedFinality,block_number:Number(quantity(h.number)),block_hash:h.hash});
        } catch(e) {
          if(e.status===409) throw e;
          errors.push({url:alternate,error:'Finality boundary: '+String(e.message||e).slice(0,160)});
        }
      }
      sources.push({url:alternate,kind:'rpc',block_hash:snap.hash,header_params:[snap.number,false],state_params:callsFor(pin).map(c=>c[1]),status:'corroborated'});
      break;
    } catch(e) {
      if(e.status===409) return {chain,chain_id:helpers.CHAINS[chain].id,ok:false,error:e.message,errors,sources};
      errors.push({url:alternate,error:String(e.message||e).slice(0,180)});
    }
  }
  const r={chain,chain_id:helpers.CHAINS[chain].id,ok:true,block_number:Number(quantity(snap.number)),block_hash:snap.hash,
    state_root:snap.stateRoot,block_timestamp:new Date(Number(quantity(snap.timestamp))*1000).toISOString(),
    requested_block:inputs.block,finality_boundary:boundary,header_corroborated:headerConfirmed,
    state_corroborated:stateConfirmed,
    finality_heads:finalityHeads,finality_corroborated:requestedFinality?new Set(finalityHeads.map(h=>h.url)).size>=2:null,
    finality_semantics:requestedFinality?'Provider-reported requested boundary; lowest available head for moving tags. No separate consensus or rollup proof is constructed.':'Explicit height or latest execution head, not an assertion of finality.',
    independently_verified:stateConfirmed && (!requestedFinality || new Set(finalityHeads.map(h=>h.url)).size>=2),sources,errors};
  if(inputs.mode==='state_roots') {
    r.state_root_available=!/^0x0{64}$/i.test(snap.stateRoot);
    r.state_root_semantics=r.state_root_available?'Nonzero commitment reported in the execution header; no inclusion proof is constructed.':'The RPC header reports zero; no nonzero state commitment is available or inferred.';
    r.independently_verified=r.independently_verified && r.state_root_available;
  }
  if(inputs.mode==='token_supply') {
    r.address=token.address; r.symbol=token.symbol || null; r.raw=uint(values[0]).toString(); r.decimals=Number(uint(values[1]));
    r.supply=exactUnits(BigInt(r.raw),r.decimals); r.supply_num=Number(r.supply);
  } else if(inputs.mode==='view_call') {
    r.value=values[0];
    const decoded=decodeViewCall(inputs.data,r.value);
    if(decoded) Object.assign(r,{decoded_value:decoded.value,decoded_type:decoded.type,decoded_method:decoded.method});
  }
  return r;
}
export async function crosschainSnapshot(q, blob, helpers) {
  const formatted=crosschainFormatInput(q,blob);
  return crosschainFormatAnswer(await crosschainObservation(formatted.q,formatted.blob,helpers),formatted.fields);
}
async function crosschainObservation(q, blob, helpers) {
  const across=parseAcross(q,blob);
  if(across) return acrossFill(across,batch,chain=>[...new Set([
    SECONDARY[chain],...(PREFERRED[chain]||[]),...helpers.CHAINS[chain].rpcs,
    ...(chain==='arbitrum'?['https://arb1.arbitrum.io/rpc']:[])
   ].filter(Boolean))]);
  const discovery=parseLayerZeroDiscovery(q,blob);
  if(discovery) return layerZeroDiscovery(discovery,batch,chain=>[...new Set([
    // Current public gateways returned historical event windows. The older
    // gateway.tenderly.co/public URLs reject these requests. Keep this order
    // confined to discovery, including its subsequent receipt corroboration.
    ...(chain==='ethereum'?['https://rpc.mevblocker.io','https://eth-mainnet.public.blastapi.io']:[]),
    ...(chain==='base'?['https://base.gateway.tenderly.co','https://base-public.nodies.app']:[]),
    // The official Arbitrum public service returned these historical event
    // windows. PublicNode rejects eth_getLogs here; BlastAPI limits to 10
    // blocks. Scope this order to discovery; existing receipt/state modes keep
    // their established transports and two-service corroboration.
    ...(chain==='arbitrum'?['https://arbitrum.gateway.tenderly.co','https://arb1.arbitrum.io/rpc']:[]),
    SECONDARY[chain],...(PREFERRED[chain]||[]),...helpers.CHAINS[chain].rpcs
  ].filter(Boolean))]);
  const message=parseLayerZero(q,blob);
  if(message) return layerZeroReceipts(message,batch,chain=>[...new Set([
    SECONDARY[chain],...(PREFERRED[chain]||[]),...helpers.CHAINS[chain].rpcs,
    ...(chain==='arbitrum'?['https://arb1.arbitrum.io/rpc']:[])
  ].filter(Boolean))]);
  const inputs=parseSnapshot(q,helpers,blob);
  if(inputs.mode==='account_proof') return accountProofSnapshot(inputs,helpers);
  const key=JSON.stringify(inputs), hit=cache.get(key);
  if(hit && Date.now()-Date.parse(hit.as_of)>=0 && Date.now()-Date.parse(hit.as_of)<10000) return {...hit,cache_age_seconds:(Date.now()-Date.parse(hit.as_of))/1000};
  if(pending.has(key)) return pending.get(key);
  const task=(async()=>{
    const as_of=new Date().toISOString(), reads=[];
    // Sequential chain/provider requests: never fan out public RPC traffic.
    for(let i=0;i<inputs.chains.length;i++) reads.push(await observe(inputs.chains[i],inputs.tokens?.[i],inputs.blocks?{...inputs,block:inputs.blocks[inputs.chains[i]]}:inputs,helpers));
    const answered=reads.filter(r=>r.ok), complete=answered.length===reads.length;
    const independently_verified=complete && answered.length>=2 && answered.every(r=>r.independently_verified);
    const common={intent:'CROSS_CHAIN_STATE_VERIFY_GENERAL',mode:inputs.mode,chains:inputs.chains,chains_verified:answered.length,
      requested_block:inputs.block,finality_constraint:inputs.constraint,complete,verified:independently_verified,independently_verified,
      ...(inputs.blocks?{requested_blocks:inputs.blocks}:{}),
      unreachable:reads.filter(r=>!r.ok).map(r=>r.chain),reads,as_of,cache_age_seconds:0,
      source:inputs.mode==='state_roots'?'Canonical execution headers read by block selector; second service checks the same height, hash, state root and timestamp.':'Public RPC state pinned by EIP-1898 to the reported canonical block hash; second-service agreement is reported separately.',
      source_independence:'Separate named public RPC services; backend infrastructure independence is not attested.',
      snapshot_semantics:inputs.blocks?'Explicit chain-local heights preserved separately. Chain timestamps differ; this is not an atomic cross-chain snapshot or bridge execution/inclusion proof.':'One requested block selector per chain. Chain heights/timestamps differ; this is not an atomic cross-chain snapshot or bridge execution/inclusion proof.',
      attribution:inputs.mode==='state_roots'?'Public EVM execution-header records; Ethereum execution API specification: CC0-1.0.':'Public EVM ledger records; ERC-20 and EIP-1898 specifications: CC0-1.0.',confidence:independently_verified?0.97:complete?0.7:0.4};
    const details=answered.map(r=>`${r.chain} block ${r.block_number} (${r.block_timestamp}, hash ${r.block_hash}): ${inputs.mode==='token_supply'?r.supply+' tokens':r.value}; ${r.independently_verified?'two RPC services agree':r.state_corroborated?'state agrees on two services; finality boundary not independently corroborated':'single-service state; corroboration unavailable'}`).join('; ');
    const missing=complete?'':` Missing requested chains: ${common.unreachable.join(', ')}; comparison incomplete.`;
    if(inputs.mode==='state_roots') {
      Object.assign(common,{state_roots:Object.fromEntries(answered.map(r=>[r.chain,r.state_root_available?r.state_root:null])),
        state_roots_complete:complete && answered.every(r=>r.state_root_available),
        verification_scope:'Two-service canonical execution-header agreement only. No Merkle inclusion, consensus, rollup settlement or bridge execution proof.',
        summary:''});
    } else if(inputs.mode==='view_call') {
      const identical=complete && answered.length>=2 && new Set(answered.map(r=>r.value.toLowerCase())).size===1;
      Object.assign(common,{contract_address:inputs.to,calldata:inputs.data,identical,
        summary:`View call ${inputs.data} to ${inputs.to} at ${inputs.block} snapshots: ${answered.length<2?'insufficient observations':!complete?'incomplete comparison':identical?'returns identical bytes':'returns differ'}. ${details}.${missing} No bridge execution or Merkle proof is asserted.`});
    } else {
      const decimals=answered.length?Math.max(...answered.map(r=>r.decimals)):0;
      const total=answered.reduce((s,r)=>s+BigInt(r.raw)*10n**BigInt(decimals-r.decimals),0n);
      const aggregate=answered.length?exactUnits(total,decimals):null;
      const symbol=answered[0]?.symbol || inputs.tokens[0]?.symbol || 'token';
      const ordered=[...answered].sort((a,b)=>{
        const left=BigInt(a.raw)*10n**BigInt(decimals-a.decimals),right=BigInt(b.raw)*10n**BigInt(decimals-b.decimals);
        return left===right?0:left>right?-1:1;
      });
      const normalizedSupplies=answered.map(r=>(BigInt(r.raw)*10n**BigInt(decimals-r.decimals)).toString());
      Object.assign(common,{symbol,per_chain:answered,aggregate_supply:aggregate===null?null:Number(aggregate),aggregate_supply_exact:aggregate,
        supply_equal:complete && answered.length>=2?new Set(normalizedSupplies).size===1:null,
        largest_supply_chain:ordered[0]?.chain || null,largest_supply_exact:ordered[0]?.supply || null,
        aggregate_supply_precision:'aggregate_supply is an approximate JSON number; aggregate_supply_exact and per-chain raw units are authoritative.',
        aggregate_scope:'Sum of only the listed ERC-20 contracts at separate chain snapshots; not global/circulating supply or bridge backing.',
        summary:`${symbol} ERC-20 totalSupply at ${inputs.block} snapshots: ${details || 'no state available'}. Sum of ${answered.length} observed contracts: ${aggregate ?? 'unavailable'} whole tokens.${missing} Different chain supplies are not an inconsistency or proof of bridge backing.`});
    }
    common.summary=snapshotSummary(common);
    common.readings=common.summary;
    if(answered.length && complete) { if(cache.size>=128) cache.delete(cache.keys().next().value); cache.set(key,common); }
    return common;
  })();
  pending.set(key,task);
  try {return await task;} finally {pending.delete(key);}
}

async function accountProofSnapshot(inputs, helpers) {
  const as_of=new Date().toISOString(), reads=[];
  for(const chain of inputs.chains) {
    // The public Sepolia community list advertises this second operator.
    // Scope this extra source to account proofs; existing state transports keep
    // their established behavior. Runtime chain IDs and exact roots are checked.
    const proofHelpers=chain==='sepolia'?{...helpers,CHAINS:{...helpers.CHAINS,sepolia:{...helpers.CHAINS.sepolia,rpcs:[SECONDARY.sepolia,'https://rpc.sepolia.ethpandaops.io',...helpers.CHAINS.sepolia.rpcs]}}}:helpers;
    const observed=await observe(chain,undefined,{...inputs,block:inputs.blocks?.[chain]||inputs.block,mode:'state_roots'},proofHelpers);
    if(!observed.ok || !observed.state_root_available) {
      reads.push({...observed,ok:false,proof_verified:false,error:observed.error || 'No nonzero execution state root available.'});continue;
    }
    const urls=[...new Set([...observed.sources.map(s=>s.url),...(PREFERRED[chain]||[]),...helpers.CHAINS[chain].rpcs,SECONDARY[chain]].filter(Boolean))];
    let accepted=null;
    const errors=[...observed.errors];
    for(const url of urls) {
      try {
        // A numeric EIP-1186 selector is never substituted by latest. The proof
        // authenticates the exact prior root; the same response also rechecks
        // that chain's canonical header at this height.
        const params=[inputs.address,[],'0x'+observed.block_number.toString(16)];
        const rows=await batch(url,[['eth_chainId',[]],['eth_getProof',params],['eth_getBlockByNumber',[params[2],false]]]);
        if(quantity(result(rows[0]))!==BigInt(observed.chain_id)) throw fail('Proof service returned another chain.',502);
        const h=header(result(rows[2]),params[2]);
        if(h.hash.toLowerCase()!==observed.block_hash.toLowerCase() || h.stateRoot.toLowerCase()!==observed.state_root.toLowerCase() || h.timestamp!==('0x'+Math.floor(Date.parse(observed.block_timestamp)/1000).toString(16))) throw fail('Proof service canonical header disagrees with the requested snapshot.',409);
        const proof=result(rows[1]);
        const account=await verifyAccountProof(observed.state_root,inputs.address,proof);
        accepted={...observed,...account,address:inputs.address,account_proof:proof.accountProof,
          proof_source:{url,method:'eth_getProof',params,canonical_header_rechecked:true},
          independently_verified:observed.header_corroborated && (!inputs.constraint && !['safe','finalized'].includes(inputs.block) || observed.finality_corroborated),
          proof_scope:'Account inclusion/exclusion and nonce, native balance, storage root and code hash authenticated against the observed execution state root. No storage-slot, consensus, rollup or bridge execution proof.'};
        break;
      } catch(e) {errors.push({url,error:'Account proof: '+String(e.message||e).slice(0,180)});}
    }
    reads.push(accepted?{...accepted,errors}:{...observed,ok:false,proof_verified:false,independently_verified:false,error:'Account proof unavailable or invalid for the exact requested snapshot.',errors});
  }
  const answered=reads.filter(r=>r.ok && r.proof_verified), complete=answered.length===reads.length;
  const independently_verified=complete && answered.every(r=>r.independently_verified);
  const details=answered.map(r=>`${r.chain}: ${r.exists?'account inclusion':'account exclusion'} proof valid at block ${r.block_number}, state root ${r.state_root}; nonce ${r.nonce}, native balance ${r.balance_wei} wei${r.exists?`, storage root ${r.storage_root}, code hash ${r.code_hash}`:'; no account leaf, so no account storage root or code hash is asserted'}`).join('; ');
  const summary=`${answered.length}/${reads.length} requested account Merkle-Patricia proofs verified for ${inputs.address}. ${details || 'No valid proof available'}. ${answered.filter(r=>r.header_corroborated).length}/${answered.length} observed headers corroborated by a second public RPC service.${complete?'':' Unavailable: '+reads.filter(r=>!r.ok).map(r=>r.chain).join(', ')+'.'} These are independent per-chain account proofs against execution headers, not consensus, rollup settlement, bridge execution or an atomic cross-chain-state proof.`;
  return {intent:'CROSS_CHAIN_STATE_VERIFY_GENERAL',mode:'account_proof',address:inputs.address,chains:inputs.chains,
    chains_verified:answered.length,complete,verified:independently_verified,independently_verified,proofs_complete:complete,
    requested_block:inputs.block,finality_constraint:inputs.constraint,unreachable:reads.filter(r=>!r.ok).map(r=>r.chain),reads,
    ...(inputs.blocks?{requested_blocks:inputs.blocks}:{}),
    source:'Public eth_getProof responses verified locally against each exact observed execution-header stateRoot; canonical headers rechecked at the same heights.',
    source_independence:'Separate named public RPC services; backend infrastructure independence is not attested.',
    verification_scope:'Account inclusion/exclusion proofs and account fields only. Trust in the execution root remains separate from mathematical proof verification.',
    snapshot_semantics:'Separate chain heights and timestamps; no atomic cross-chain snapshot or bridge proof.',
    attribution:'Public EVM ledger records; EIP-1186: CC0-1.0. Verifier uses EthereumJS (MPL-2.0) and Ethereum cryptography libraries (MIT).',
    confidence:independently_verified?0.97:complete?0.7:0.4,summary,readings:summary,as_of,cache_age_seconds:0};
}
