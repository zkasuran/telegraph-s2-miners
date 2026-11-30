// Adapt the exact downloaded deployment. Its RPC/receipt audit remains intact.
import previous from './tx-core.mjs';
import { isFinalizedObservation } from './finality.mjs';

const CHAINS = {ethereum:1,base:8453,arbitrum:42161,optimism:10,polygon:137,sepolia:11155111,'base-sepolia':84532,bsc:56,avalanche:43114,gnosis:100,scroll:534352,linea:59144,sonic:146,unichain:130,zksync:324,celo:42220};
const ALIASES = {'celo mainnet':'celo','celo network':'celo','unichain mainnet':'unichain','unichain network':'unichain','bnb smart chain':'bsc','binance smart chain':'bsc',bnb:'bsc','avalanche c-chain':'avalanche','avalanche c chain':'avalanche',avax:'avalanche',eth:'ethereum',ether:'ethereum',mainnet:'ethereum','ethereum mainnet':'ethereum',l1:'ethereum',
  'base mainnet':'base',basechain:'base',arb:'arbitrum','arbitrum one':'arbitrum',op:'optimism','op mainnet':'optimism',
  'optimism mainnet':'optimism',matic:'polygon',pol:'polygon','polygon pos':'polygon','polygon mainnet':'polygon',
  'ethereum sepolia':'sepolia','base sepolia':'base-sepolia',basesepolia:'base-sepolia',
   'gnosis chain':'gnosis','gnosis mainnet':'gnosis','scroll mainnet':'scroll','scroll network':'scroll',
    'linea mainnet':'linea','linea network':'linea','sonic mainnet':'sonic','sonic network':'sonic',
    'zksync era':'zksync','zksync era mainnet':'zksync','zksync mainnet':'zksync','zksync-era':'zksync'};
const DETECTED = new Map();
const HASH = /(?:^|[^a-zA-Z0-9])(0x[0-9a-fA-F]{64})(?![a-zA-Z0-9])/g;
const error = (code,message) => new Response(JSON.stringify({error:{code,message}}),{
  status:400,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','access-control-allow-origin':'*'}});
function chainName(raw) {
  const s=String(raw ?? '').trim().toLowerCase().replace(/[_+]/g,' ');
  if (CHAINS[s]) return s;
  if (ALIASES[s]) return ALIASES[s];
  if (/^(?:eip155:)?\d+$/.test(s) || /^0x[0-9a-f]+$/.test(s)) {
    const n=Number(s.replace(/^eip155:/,''));
    return Object.keys(CHAINS).find(k=>CHAINS[k]===n) || null;
  }
  return null;
}
function extract(text) {
  return [...String(text ?? '').matchAll(HASH)].map(m=>m[1].toLowerCase());
}
function render(body) {
  // Plain JSON, with all original facts retained. Request facts and inclusion
  // precede large calldata/log/provenance records for bounded response readers.
  const first=['block_number','status','tx_hash','chain','from','to','value_eth','summary',
    'execution_status','status_basis','canonical','finalized','transaction_index','value_exact','value_wei','block_hash','timestamp','found','chain_id','intent'];
  const out={};
  for (const k of first) if (Object.hasOwn(body,k)) out[k]=body[k];
  for (const [k,v] of Object.entries(body)) if (!Object.hasOwn(out,k)) out[k]=v;
  return out;
}
function plausible(entry, chain, hash) {
  const b=entry?.body;
  return b?.tx_hash===hash && b.chain===chain && b.chain_id===CHAINS[chain] && b.found===true &&
    isFinalizedObservation(b) && ['confirmed','reverted'].includes(b.status) &&
    Number.isSafeInteger(b.block_number) && b.block_number<=b.finalized_at_source_read &&
    Number.isFinite(entry.at) && Date.now()>=entry.at && Date.now()-entry.at<604800000;
}
async function cachedChain(hash,env) {
  const known=DETECTED.get(hash);
  if (known && Date.now()-known.at<600000) return known.chain;
  DETECTED.delete(hash);
  if (!env?.HOLDERS) return null;
  // These are reads from our own KV, not queries to public RPC services.
  // The original module revalidates sources, age and finalized facts before use.
  for (const chain of Object.keys(CHAINS)) {
    try {
      const entry=await env.HOLDERS.get('tx-finalized-v2:'+chain+':'+hash,{type:'json'});
      if (plausible(entry,chain,hash)) return chain;
    } catch { /* Continue normal lookup if our cache is unavailable. */ }
  }
  return null;
}
export default {
  async fetch(request,env,ctx) {
    const url=new URL(request.url), path=url.pathname.replace(/\/+$/,'') || '/';
    if (path==='/holders' || path.startsWith('/holders/')) {
      const reply=await previous.fetch(request,env,ctx);
      if (!reply.ok) return reply;
      const body=await reply.json();
      // The registered zk-holders-pro mapping names the same observed facts
      // differently. Add aliases only when an actual predecessor value exists.
      if (body.holders_count==null && Number.isSafeInteger(body.holders)) body.holders_count=body.holders;
      if (body.token_symbol==null && typeof body.symbol==='string') body.token_symbol=body.symbol;
      if (body.token==null && typeof body.contract_address==='string') body.token=body.contract_address;
      return new Response(JSON.stringify(body),{status:reply.status,headers:reply.headers});
    }
    if (path!=='/tx' && !path.startsWith('/tx/')) return previous.fetch(request,env,ctx);
    if (!['GET','POST'].includes(request.method)) return previous.fetch(request,env,ctx);
    let p=Object.fromEntries(url.searchParams);
    if (request.method==='POST') {
      let body;
      try { body=await request.json(); } catch { return error('invalid_json','Expected a JSON object'); }
      if (!body || typeof body!=='object' || Array.isArray(body)) return error('invalid_json','Expected a JSON object');
      const params=body.params ?? body;
      if (!params || typeof params!=='object' || Array.isArray(params)) return error('invalid_json','Expected params to be an object');
      for (const [k,v] of Object.entries(params)) {
        if (p[k]!=null && String(p[k])!==String(v)) return error('conflicting_parameters','Query and body disagree for '+k);
        p[k]=v;
      }
    }
    let decoded;
    try { decoded=decodeURIComponent(path); } catch { return error('invalid_path','Malformed path encoding'); }
    const pathValue=decoded.startsWith('/tx/') ? decoded.slice(4) : '';
    const supplied=['tx_hash','txHash','hash','tx'].filter(k=>p[k]!=null && String(p[k]).trim());
    const values=supplied.map(k=>p[k]);
    if (pathValue) values.push(pathValue);
    if (!values.length) values.push(p.query || p.question || p.q || p.prompt || '');
    if (values.some(v=>typeof v!=='string')) return error('invalid_tx_hash','Transaction hash must be a string');
    const sets=values.map(extract);
    if (sets.some(v=>v.length!==1)) return error('invalid_tx_hash','Supply exactly one complete transaction hash');
    const hashes=new Set(sets.flat());
    if (hashes.size!==1) return error('conflicting_parameters','Transaction hash aliases or path disagree');
    const hash=[...hashes][0];
    const explicit=['chain','chain_id','chainId','network'].filter(k=>p[k]!=null && String(p[k]).trim());
    const chains=explicit.map(k=>chainName(p[k]));
    if (chains.some(v=>!v)) return error('unsupported_chain','Explicit chain must be a supported EVM chain name or chain ID');
    if (new Set(chains).size>1) return error('conflicting_parameters','Chain aliases disagree');
    let chain=chains[0] || null, detection=null;
    if (pathValue.includes('/')) {
      const pathChain=chainName(pathValue.split('/')[0]);
      if (!pathChain) return error('unsupported_chain','Explicit path chain is unsupported');
      if (chain && pathChain!==chain) return error('conflicting_parameters','Path and query chains disagree');
      chain=pathChain;
    }
    const text=[...values,p.query,p.question,p.q,p.prompt].filter(Boolean).join(' ');
    if (!chain) {
      const names=[...Object.keys(CHAINS),...Object.keys(ALIASES)].sort((a,b)=>b.length-a.length);
      const name=names.find(k=>new RegExp('(^|[^a-z0-9])'+k.replace(/[- ]/g,'[-_ ]')+'($|[^a-z0-9])','i').test(text));
      if (name) chain=chainName(name);
    }
    if (!chain) {
      chain=await cachedChain(hash,env);
      if (chain) detection='previously observed finalized chain; original module revalidates cached facts';
    }
    const query={tx_hash:hash,...(chain ? {chain} : {})};
    const native=new Request(url.origin+'/tx?'+new URLSearchParams(query),{method:'GET',headers:request.headers});
    const reply=await previous.fetch(native,env,ctx);
    const body=await reply.json();
    if (reply.ok && body.found && body.finalized===true && CHAINS[body.chain]) {
      DETECTED.delete(hash);
      DETECTED.set(hash,{chain:body.chain,at:Date.now()});
      while (DETECTED.size>64) DETECTED.delete(DETECTED.keys().next().value);
    }
    if (detection && reply.ok && body.found) body.chain_detection=detection;
    return new Response(JSON.stringify(render(body)),{status:reply.status,headers:reply.headers});
  }
};
