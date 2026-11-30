// Public, source-derived presentation and request normalization around the
// exact downloaded shared worker. No blockchain answers are stored here.
import original from './tx-entry.mjs';
import { normalizeAnswer } from './answer-fields.mjs';

const HASH=/(?:^|[^a-zA-Z0-9])(0x[0-9a-fA-F]{64})(?![a-zA-Z0-9])/g;
const LABELS={zksync:'ZKsync Era',unichain:'Unichain',sonic:'Sonic',ethereum:'Ethereum',base:'Base',arbitrum:'Arbitrum One',optimism:'Optimism',
  polygon:'Polygon',sepolia:'Ethereum Sepolia','base-sepolia':'Base Sepolia',bsc:'BNB Smart Chain',avalanche:'Avalanche C-Chain',gnosis:'Gnosis',scroll:'Scroll'};
const DECORATED={'sonic (s)':'sonic','scroll (eth)':'scroll','bnb smart chain (bnb)':'bsc','avalanche (avax)':'avalanche','ethereum (eth)':'ethereum','base (eth)':'base','arbitrum (eth)':'arbitrum',
   'optimism (eth)':'optimism','polygon (pol)':'polygon','polygon (matic)':'polygon','linea (eth)':'linea',
  'ethereum sepolia (eth)':'sepolia','base sepolia (eth)':'base-sepolia'};
const NAMES={'celo mainnet':'celo','celo network':'celo',celo:'celo','unichain mainnet':'unichain','unichain network':'unichain',unichain:'unichain','sonic mainnet':'sonic','sonic network':'sonic',sonic:'sonic','bnb smart chain':'bsc','binance smart chain':'bsc',bsc:'bsc',bnb:'bsc','avalanche c-chain':'avalanche','avalanche c chain':'avalanche',avalanche:'avalanche',avax:'avalanche','ethereum mainnet':'ethereum','base mainnet':'base','arbitrum one':'arbitrum',
   'zksync era mainnet':'zksync','zksync era':'zksync','zksync mainnet':'zksync','zksync-era':'zksync',zksync:'zksync',
  'linea mainnet':'linea','linea network':'linea',linea:'linea',
  'optimism mainnet':'optimism','op mainnet':'optimism','polygon mainnet':'polygon',
  'polygon pos':'polygon','ethereum sepolia':'sepolia','base sepolia':'base-sepolia',
  'base-sepolia':'base-sepolia',ethereum:'ethereum',base:'base',arbitrum:'arbitrum',
  optimism:'optimism',polygon:'polygon',sepolia:'sepolia',eth:'ethereum',arb:'arbitrum',
   matic:'polygon',pol:'polygon',ether:'ethereum',mainnet:'ethereum',l1:'ethereum',
     basechain:'base',op:'optimism',basesepolia:'base-sepolia',gnosis:'gnosis','gnosis chain':'gnosis','gnosis mainnet':'gnosis',scroll:'scroll','scroll mainnet':'scroll','scroll network':'scroll'};
const IDS={1:'ethereum',8453:'base',42161:'arbitrum',10:'optimism',137:'polygon',11155111:'sepolia',84532:'base-sepolia',56:'bsc',43114:'avalanche',100:'gnosis',534352:'scroll',59144:'linea',146:'sonic',130:'unichain',324:'zksync',42220:'celo'};
// Supported network/native-symbol pairs independently checked in public chain
// metadata. POL also retains the already-supported legacy MATIC decoration.
const NATIVE={celo:['celo'],zksync:['eth'],unichain:['eth'],ethereum:['eth'],base:['eth'],arbitrum:['eth'],optimism:['eth'],
  polygon:['pol','matic'],sepolia:['eth'],'base-sepolia':['eth'],bsc:['bnb'],
  avalanche:['avax'],gnosis:['xdai'],scroll:['eth'],linea:['eth'],sonic:['s']};
export function chainName(value) {
  const s=String(value ?? '').trim().toLowerCase().replace(/[_+]/g,' ');
  if (NAMES[s]) return NAMES[s];
  if (DECORATED[s]) return DECORATED[s];
  if (/^(?:eip155:)?\d+$/.test(s) || /^0x[0-9a-f]+$/.test(s))
    return IDS[Number(s.replace(/^eip155:/,''))] || null;
  // A display name's currency suffix is not an arbitrary comment. Validate
  // both parts; do not strip unknown/testnet names or conflicting currencies.
  const decorated=/^([^()[\]]+?)\s*(?:\(([a-z][a-z0-9]*)\)|\[([a-z][a-z0-9]*)\])$/.exec(s);
  if (decorated) {
    const chain=chainName(decorated[1].trim()),symbol=decorated[2] || decorated[3];
    if (chain && NATIVE[chain].includes(symbol)) return chain;
  }
  return null;
}
const error=(code,message)=>new Response(JSON.stringify({error:{code,message}}),{
  status:400,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store',
    'access-control-allow-origin':'*'}});
function hashes(text) {return [...String(text ?? '').matchAll(HASH)].map(m=>m[1].toLowerCase());}
const CONTEXTUAL_ALIASES=new Set(['eth','ether','arb','matic','pol','op','l1','mainnet','basechain','bnb','avax']);
export function namedChains(text) {
  // Native symbols and fee-component names are not network selectors. A
  // question can ask for ETH or an L1/base fee on a different EVM network.
  let remaining=String(text ?? '').toLowerCase().replace(/\bbase[-_ ]+fees?\b/g,m=>' '.repeat(m.length));
  const found=new Set();
  // Mask longer names first, so Ethereum Sepolia is not counted as Ethereum.
  for (const name of Object.keys(NAMES).sort((a,b)=>b.length-a.length)) {
    if (CONTEXTUAL_ALIASES.has(name)) continue;
    const rx=new RegExp('(^|[^a-z0-9])'+name.replace(/[- ]/g,'[-_ ]')+'(?=$|[^a-z0-9])','g');
    remaining=remaining.replace(rx,(match,prefix)=>{found.add(NAMES[name]);return prefix+' '.repeat(match.length-prefix.length);});
  }
  for (const name of CONTEXTUAL_ALIASES) {
    const selector=new RegExp('\\b(?:on(?:\\s+the)?|chain|network)\\b\\s*[:=]?\\s*'+name+'(?=$|[^a-z0-9])|\\b'+name+'[-_ ]+(?:chain|network|mainnet)\\b','g');
    for (const match of remaining.matchAll(selector)) found.add(NAMES[name]);
  }
  for (const m of remaining.matchAll(/\beip155:\d+\b|\b(?:chain(?:\s+id)?|network\s+id)\s*[:=]?\s*(0x[0-9a-f]+|\d+)\b/g))
    found.add(chainName(m[1] || m[0]));
  return [...found];
}
export function summarize(b) {
  if (b.found!==true || !Number.isSafeInteger(b.block_number)) return b.summary;
  const chain=LABELS[b.chain] || b.chain;
  const historical=b.canonical!==true;
  const parts=[`Transaction ${b.tx_hash} was included in block ${b.block_number} on ${chain}${historical ? ' at the recorded source observation' : ''}.`];
  if (b.execution_status==='success') parts.push('Its receipt reports successful execution.');
  else if (b.execution_status==='reverted') parts.push('Execution reverted; the requested value was not transferred.');
  else if (b.execution_status==='unknown_pre_byzantium') parts.push('This historical receipt has no execution-status bit, so the execution outcome is unknown.');
  else parts.push('Execution outcome is unknown because the receipt or its status is unavailable.');
  if (typeof b.from==='string') parts.push(`Sender: ${b.from}.`);
  if (typeof b.to==='string') parts.push(`Recipient: ${b.to}.`);
   else if (b.to===null && b.to_field_state!=='missing') parts.push('The transaction requested contract creation.');
   else parts.push('The recipient field is unavailable; contract creation is not established.');
  if (typeof b.value_exact==='string') parts.push(`Requested native value: ${b.value_exact} ${b.symbol}.`);
    if (Number.isSafeInteger(b.token_transfers)) parts.push(`Receipt Transfer events: ${b.token_transfers}; raw amounts are provided without assumed token decimals.`);
   else parts.push('Receipt logs are unavailable; Transfer and Approval event counts are unknown.');
   if (b.approval_events>0) parts.push(`Receipt Approval events: ${b.approval_events}; these report logged authorizations, not token transfers or current allowances.`);
  if (typeof b.contract_created==='string') parts.push(`Created contract: ${b.contract_created}.`);
  if (historical) parts.push(`Source observation: ${b.as_of}; current canonicality and finality are unverified.`);
  if (b.provenance?.transaction_sources===1) parts.push('Transaction facts have one available RPC source; independent cross-checking was unavailable.');
  return parts.join(' ');
}
export default {
  async fetch(request,env,ctx) {
    const url=new URL(request.url),path=url.pathname.replace(/\/+$/,'') || '/';
    if (path!=='/tx' && !path.startsWith('/tx/')) return original.fetch(request,env,ctx);
    if (!['GET','POST'].includes(request.method)) return original.fetch(request,env,ctx);
    const p=Object.fromEntries(url.searchParams);
    for (const key of new Set(url.searchParams.keys())) {
      const values=url.searchParams.getAll(key);
      if (new Set(values).size>1) return error('conflicting_parameters','Repeated query values disagree for '+key);
    }
    if (request.method==='POST') {
      let body;try {body=await request.clone().json();} catch {return error('invalid_json','Expected a JSON object');}
      const values=body?.params ?? body;
      if (!values || typeof values!=='object' || Array.isArray(values)) return error('invalid_json','Expected a JSON object');
      for (const [k,v] of Object.entries(values)) {
        if (p[k]!=null && String(p[k])!==String(v)) return error('conflicting_parameters','Query and body disagree for '+k);
        p[k]=v;
      }
    }
    for (const alias of ['transaction_hash','transactionHash','txhash']) {
      if (p[alias]==null) continue;
      if (typeof p[alias]!=='string') return error('invalid_tx_hash','Transaction hash must be a string');
      const h=hashes(p[alias]);
      if (h.length!==1) return error('invalid_tx_hash','Supply exactly one complete transaction hash');
      if (p.tx_hash!=null && hashes(p.tx_hash).join()!==h.join()) return error('conflicting_parameters','Transaction hash aliases disagree');
      p.tx_hash=h[0];
    }
    for (const k of ['chain','network','chain_id','chainId']) {
      if (p[k]==null) continue;
      const normalized=chainName(p[k]);
      if (normalized) p[k]=normalized;
    }
    const query=[p.query,p.question,p.q,p.prompt,p.tx_hash,p.txHash,p.hash,p.tx].filter(v=>typeof v==='string').join(' ');
    const queryHashes=hashes(query);
    const explicitHashes=['tx_hash','txHash','hash','tx'].filter(k=>p[k]!=null).flatMap(k=>hashes(p[k]));
    if (queryHashes.length && explicitHashes.length && new Set([...queryHashes,...explicitHashes]).size!==1)
      return error('conflicting_parameters','Transaction hash and question disagree');
    const queryChains=namedChains(query);
    const explicitChains=['chain','network','chain_id','chainId'].filter(k=>p[k]!=null && String(p[k]).trim()).map(k=>chainName(p[k]));
    let decodedPath;try {decodedPath=decodeURIComponent(path);} catch {return error('invalid_path','Malformed path encoding');}
    if (decodedPath.startsWith('/tx/') && decodedPath.slice(4).includes('/')) explicitChains.push(chainName(decodedPath.slice(4).split('/')[0]));
    if (explicitChains.some(c=>!c) || queryChains.some(c=>!c)) return error('unsupported_chain','Request names an unsupported chain ID');
    if (/\bcelo[-_ ]+(?:alfajores|baklava|sepolia|testnet)\b/i.test(query))
      return error('unsupported_chain','Question names an unsupported Celo test network');
    if (/\bzksync(?:[-_ ]+era)?[-_ ]+(?:lite|sepolia|goerli|testnet)\b/i.test(query))
      return error('unsupported_chain','Question names an unsupported ZKsync network');
    if (/\bunichain\s+(?:sepolia|testnet)\b/i.test(query))
      return error('unsupported_chain','Question names an unsupported Unichain test network');
    if (/\bsonic\s+(?:testnet|blaze)\b/i.test(query))
      return error('unsupported_chain','Question names an unsupported Sonic test network');
    if (/\bscroll\s+(?:sepolia|testnet|alpha)\b/i.test(query))
      return error('unsupported_chain','Question names an unsupported Scroll test network');
    if (/\blinea\s+(?:sepolia|goerli|testnet)\b/i.test(query))
      return error('unsupported_chain','Question names an unsupported Linea test network');
    if (/\b(?:gnosis\s+(?:chiado|testnet)|chiado)\b/i.test(query))
      return error('unsupported_chain','Question names an unsupported Gnosis test network');
    if (/\b(?:ethereum\s+(?:classic|goerli|holesky|hoodi)|arbitrum\s+(?:nova|sepolia|goerli)|(?:optimism|op)\s+(?:sepolia|goerli)|polygon\s+(?:amoy|mumbai|zkevm)|base\s+goerli|(?:on|chain|network)\s+(?:solana|bitcoin|tron))\b/i.test(query))
      return error('unsupported_chain','Question names an unsupported network');
    if (/\b(?:(?:bsc|bnb(?:\s+smart\s+chain)?)\s+(?:testnet|chapel)|avalanche\s+(?:fuji|testnet)|(?:avalanche|avax)\s+[xp][-_ ]chain)\b/i.test(query))
      return error('unsupported_chain','Question names an unsupported BNB or Avalanche network');
    const chains=new Set([...queryChains,...explicitChains]);
    if (chains.size>1) return error('conflicting_parameters','Chain selectors and question disagree');
    if (chains.size===1) p.chain=[...chains][0];
    const forwarded=new Request(url.origin+url.pathname+'?'+new URLSearchParams(p),{method:'GET',headers:request.headers});
    const reply=await original.fetch(forwarded,env,ctx);
    if (!reply.ok) return reply;
    const body=normalizeAnswer(await reply.json());
    const summary=summarize(body);
    const result={...body,...(summary ? {summary} : {})};
    return new Response(JSON.stringify(result),{status:reply.status,headers:reply.headers});
  }
};
