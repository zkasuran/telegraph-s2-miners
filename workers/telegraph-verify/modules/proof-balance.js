// Authenticate the native balance against a state root witnessed by two services.
// The second service supplies HEADERS ONLY; archive balance/proof load stays on
// the primary. Both services' cooldowns are enforced by the shared transport.
import {verifyAccountProof} from './account-proof-verifier.js';
const PROVIDERS=['https://rpc.mevblocker.io','https://ethereum-public.nodies.app'];
const HASH=/^0x[0-9a-f]{64}$/i;
const QUANTITY=/^0x(?:0|[1-9a-f][0-9a-f]*)$/i;
const units=(wei,decimals)=>{
  const base=10n**BigInt(decimals), fraction=(wei%base).toString().padStart(decimals,'0').replace(/0+$/,'');
  return (wei/base).toString()+(fraction?'.'+fraction:'');
};

export function createProofBalanceVerifier({fetcher=(...args)=>fetch(...args),clock=()=>Date.now(),pause=ms=>new Promise(r=>setTimeout(r,ms)),admit=()=>{}}={}) {
  async function rpc(url,calls) {
    if(!PROVIDERS.includes(url) || calls.length>3) throw new Error('Unsupported proof RPC.');
    for(let attempt=0;attempt<2;attempt++) {
      let response;
      try {
        response=await fetcher(url,{method:'POST',headers:{'content-type':'application/json',
          'user-agent':'zkasuran-telegraph-s2-ocm/24 (paced account proof and public header verification)'},
          body:JSON.stringify(calls.length===1?{jsonrpc:'2.0',id:1,method:calls[0][0],params:calls[0][1]}:
            calls.map(([method,params],i)=>({jsonrpc:'2.0',id:i+1,method,params}))),signal:AbortSignal.timeout(6000)});
      } catch(e) {
        if(attempt || !['TypeError','TimeoutError'].includes(e.name)) throw e;
        await pause(800);continue;
      }
      if(!response.ok) {
        if(!attempt && response.status>=500) {await pause(800);continue;}
        throw new Error(`${url}: RPC HTTP ${response.status}; provider cooldown respected.`);
      }
      const body=await response.json(), rows=Array.isArray(body)?body:[body];
      if(rows.length!==calls.length) throw new Error('Malformed proof RPC batch.');
      return calls.map((_,i)=>{
        const matches=rows.filter(r=>r?.jsonrpc==='2.0' && r.id===i+1);
        if(matches.length!==1 || matches[0].error || matches[0].result==null)
          throw new Error(`${url}: ${matches[0]?.error?.message || 'Missing or duplicate proof result.'}`);
        return matches[0].result;
      });
    }
    throw new Error('Proof RPC unavailable.');
  }
  function header(h,tag) {
    if(!h || !HASH.test(h.hash||'') || !HASH.test(h.stateRoot||'') || !QUANTITY.test(h.number||'') || !QUANTITY.test(h.timestamp||''))
      throw new Error('Malformed proof block anchor.');
    if(BigInt(h.number)>1000000000000n || tag!=='latest' && BigInt(h.number)!==BigInt(tag)) throw new Error('Proof RPC returned another height.');
    const timestamp=Number(BigInt(h.timestamp))*1000;
    if(!Number.isSafeInteger(timestamp) || !Number.isFinite(new Date(timestamp).getTime()) || timestamp>clock()+120000)
      throw new Error('Invalid proof block timestamp.');
    return h;
  }
  return async({address,tag})=>{
    admit();
    const [raw]=await rpc(PROVIDERS[0],[['eth_getBlockByNumber',[tag,false]]]);
    const anchor=header(raw,tag);
    const primaryHeaderAt=new Date(clock()).toISOString();
    const [otherChain,otherHeader]=await rpc(PROVIDERS[1],[['eth_chainId',[]],['eth_getBlockByNumber',[anchor.number,false]]]);
    if(otherChain!=='0x1') throw new Error('Header witness is not Ethereum mainnet.');
    const other=header(otherHeader,anchor.number);
    if(['hash','stateRoot','number','timestamp'].some(k=>other[k].toLowerCase()!==anchor[k].toLowerCase()))
      throw new Error('Independent services disagree on the canonical block anchor.');
    const witnessAt=new Date(clock()).toISOString();
    const pin={blockHash:anchor.hash,requireCanonical:true};
    const proofParams=[address,[],anchor.number];
    const [chain,proof,balance]=await rpc(PROVIDERS[0],[['eth_chainId',[]],['eth_getProof',proofParams],['eth_getBalance',[address,pin]]]);
    if(chain!=='0x1' || !QUANTITY.test(balance)) throw new Error('Malformed mainnet proof balance.');
    const account=await verifyAccountProof(anchor.stateRoot,address,proof);
    const wei=BigInt(account.balance_wei);
    if(wei!==BigInt(balance)) throw new Error('Canonical-hash balance disagrees with authenticated account leaf.');
    if(wei>10n**29n) throw new Error('Balance exceeds canonical response range.');
    const at=new Date(clock()).toISOString(),gwei=units(wei,9),eth=units(wei,18);
    return {
      intent:'ONCHAIN_METRIC_VERIFY_GENERAL',metric:'native_balance',chain:'ethereum',chain_id:1,address,
      block:BigInt(anchor.number).toString(),block_number:Number(BigInt(anchor.number)),block_hash:anchor.hash,state_root:anchor.stateRoot,
      anchor_reused:false,anchor_observed_at:witnessAt,anchor_cache:'none',block_timestamp:new Date(Number(BigInt(anchor.timestamp))*1000).toISOString(),
      balance_gwei:gwei,balance_gwei_exact:gwei,balance_eth:eth,balance_wei:wei.toString(),unit:'Gwei',
      summary:`At Ethereum mainnet block ${BigInt(anchor.number)}, ${address} held ${gwei} Gwei (${eth} ETH).`,
      source:'Native balance authenticated by an Ethereum account Merkle-Patricia proof against the canonical state root witnessed by two public RPC services; hash-pinned balance agrees.',
      source_independence:'Separate named public services; backend operator independence is not attested.',
      sources:[{url:PROVIDERS[0],method:'eth_getProof',params:proofParams,observed_at:at,block_header_observed_at:primaryHeaderAt},
        {url:PROVIDERS[1],method:'eth_getBlockByNumber',params:[anchor.number,false],observed_at:witnessAt,block_header_observed_at:witnessAt}],
      balance_source:{url:PROVIDERS[0],method:'eth_getBalance',params:[address,pin],observed_at:at},
      account_proof:proof,proof_verified:account.proof_verified,proof_scheme:account.proof_scheme,account_exists:account.exists,
      verification_scope:'Account inclusion/exclusion and native balance against a two-service execution-header state root. Trust in that root is separate; no independent consensus, storage-slot, bridge or rollup proof is claimed.',
      verified:true,confidence:0.99,as_of:at,
    };
  };
}
