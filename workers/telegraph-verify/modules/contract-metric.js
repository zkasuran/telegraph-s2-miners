// Exact pinned Ethereum, Arbitrum and OP Mainnet contract facts. No saved answers.
// Identity aliases are the worker's pre-existing registry; quantities/scale/symbol
// always come from fresh, same-canonical-hash reads on two named public services.
import {canonicalContractChain, createMultichainVerifier} from './multichain-account.js';
const fail = message => Object.assign(new Error(message), {status:400});
const addr = /^0x[0-9a-f]{40}$/i;
const word = /^0x[0-9a-f]{64}$/i;
const bytes = /^0x(?:[0-9a-f]{2})*$/i;
const textKeys = ['question','query','q'];
const texts = (q,blob) => [...new Set([String(blob || ''), ...textKeys.flatMap(k=>q.getAll(k))])];
const nativeToken = q => q.getAll('token').some(v=>/^(eth|ether)$/i.test(v.trim()));
const rawQuestion = t => /\bstorage\s+slot\b|\b(?:call|calling)\b[\s\S]*\b(?:calldata|data)\b/i.test(t);
const tokenSubjects = t => [...t.matchAll(/\b(?:ERC[-\s]?20\s+)?token\s+balance\s+of\s+(0x[a-z0-9_]+)\s+(?:for|in)\s+(?:the\s+)?contract(?:\s+at)?\s+(0x[a-z0-9_]+)/gi)];
export function contractMetricRequest(q,blob) {
  if (nativeToken(q)) return false;
  if (texts(q,blob).some(t=>tokenSubjects(t).length)) return true;
  if (texts(q,blob).some(rawQuestion)) return true;
  if (!['token','data','slot','storage'].some(k=>q.has(k)) && texts(q,blob).every(t=> {
    const native=t.match(/^\s*what\s+(?:is|was)\s+the\s+native\s+(?:ETH|ether)\s+balance\b[^?!;\n]*\?/i);
    if(!native) return !/\b(?:USDT|USDC|DAI|WETH)\s+(?:token\s+)?balance\b|\b(?:token_balance|erc20_balance)\b/i.test(t);
    const excluded=/\s*(?:(?:please\s+)?do\s+not\s+(?:report|return|include)|exclude|not|i\s+do\s+not\s+want)\s+(?:the\s+)?(?:USDC|USDT|DAI|WETH|WBTC|ERC[-\s]?20|token)\s+(?:token\s+)?balances?\s*[.!?]/gi;
    return t.slice(native[0].length).replace(excluded,'').trim()==='';
  })) return false;
  return ['token','data','slot','storage'].some(k=>q.has(k)) ||
    texts(q,blob).some(t=>/\b(?:USDT|USDC|DAI|WETH)\s+(?:token\s+)?balance\b|\b(?:token_balance|erc20_balance)\b/i.test(t));
}
function identical(values,label,normalize=x=>x.toLowerCase()) {
  if (new Set(values.map(normalize)).size>1) throw fail(label+' selectors disagree; no substitute is returned.');
  return values[0];
}
function addresses(values,label) {
  const cleaned=values.map(v=>v.trim());
  if (!cleaned.length || cleaned.some(v=>!addr.test(v))) throw fail('Supply one complete 20-byte '+label+' address.');
  return identical(cleaned,label);
}
export function contractMetricInputs(q,blob,textAnchors,registry) {
  const all=texts(q,blob), prose=all.join(' '), chain=canonicalContractChain(q,prose);
  if (!['ethereum','arbitrum','optimism'].includes(chain)) throw fail('This verified contract reader requires Ethereum mainnet, Arbitrum One or OP Mainnet.');
  if (['hash','tx','tx_hash'].some(k=>q.has(k))) throw fail('A transaction selector cannot also select a contract-state metric.');
  // The registered interface also accepts verbatim questions. Extract labelled
  // raw-call/storage subjects, then reconcile them with every structured selector.
  // Bytes and slots are not address literals (both may be longer than 20 bytes).
  q=new URLSearchParams(q);
  let addressProse=prose;
  // The full-question interface must distinguish a labelled token contract from
  // its holder. Reconcile both with structured selectors; do not treat the token
  // address as a second holder or silently substitute native ETH.
  const balances=all.flatMap(tokenSubjects);
  if (balances.length) {
    if (/\b(?:native|storage|calldata|transaction|receipt|not|never|instead|except|exclude)\b|\b(?:don't|do\s+not)\b/i.test(prose))
      throw fail('A token balance question must request one positive contract and holder, without another metric.');
    for (const b of balances) {q.append('holder',b[1]);q.append('token',b[2]);}
    addressProse=addressProse.replace(/\b(?:ERC[-\s]?20\s+)?token\s+balance\s+of\s+(0x[a-z0-9_]+)\s+(?:for|in)\s+(?:the\s+)?contract(?:\s+at)?\s+(0x[a-z0-9_]+)/gi,
      (_,holder)=>'token balance of '+holder);
  }
  for (const t of all.filter(rawQuestion)) {
    if (/\b(?:native|balance|token_balance|erc20_balance|transaction|receipt|tx|not|never|instead|except|exclude)\b|\b(?:don't|do\s+not)\b/i.test(t))
      throw fail('A raw contract question must request one positive call or storage read, without another metric.');
    const calls=[...t.matchAll(/\b(?:call|calling)\s+(?:the\s+)?(?:contract(?:\s+at)?\s+)?(0x[a-z0-9_]+)\s+with\s+(?:calldata|data)\s+(0x[a-z0-9_]+)/gi)];
    const slots=[...t.matchAll(/\bstorage\s+slot\s+(\S+)\s+(?:of|for|at)\s+(?:the\s+)?(?:contract(?:\s+at)?\s+)?(0x[a-z0-9_]+)/gi)];
    if (!calls.length && !slots.length) throw fail('Name the contract and complete calldata, or the storage slot and contract, in the question.');
    for (const c of calls) { q.append('to',c[1]);q.append('data',c[2]); }
    for (const c of slots) { q.append('address',c[2]);q.append('slot',c[1]); }
  }
  addressProse=addressProse.replace(/\b(?:calldata|data)\s+0x[a-z0-9_]+/gi,'')
    .replace(/\bstorage\s+slot\s+0x[a-z0-9_]+/gi,'');
  for (const k of [...textKeys,'metric','data','slot','storage']) identical(q.getAll(k),k,x=>x.trim());
  const literals=addressProse.match(/\b0x[a-z0-9_]{40,}\b/gi) || [];
  if (literals.some(v=>!addr.test(v))) throw fail('Address literals must be complete 20-byte hexadecimal addresses.');
  const labels=Object.keys(registry).filter(s=>new RegExp('\\b'+s+'\\s+(?:token\\s+)?balance\\b','i').test(prose));
  const tokenMode=q.has('token') || labels.length>0 || /\b(?:token_balance|erc20_balance)\b/i.test(prose);
  let input;
  if (tokenMode) {
    if (['data','slot','storage','to','contract','address'].some(k=>q.has(k)) || /\bnative\s+(?:ETH|ether)\s+balance\b/i.test(prose))
      throw fail('Token balance cannot also select native, storage or arbitrary-call state.');
    const subjects=[...q.getAll('token'),...labels].map(v=>{
      v=v.trim();
      if (addr.test(v)) return v;
      if (registry[v.toLowerCase()]) return registry[v.toLowerCase()];
      throw fail('Token must be a complete contract address or an existing audited token alias.');
    });
    const contract=addresses(subjects,'token contract');
    const explicit=['holder','account'].flatMap(k=>q.getAll(k));
    const holder=addresses([...explicit,...literals],'holder');
    const otherSymbols=Object.keys(registry).filter(s=>new RegExp('\\b'+s+'\\b','i').test(prose));
    if (otherSymbols.some(s=>registry[s].toLowerCase()!==contract.toLowerCase())) throw fail('Named token and contract selectors disagree.');
    input={chain,contract,holder,metric:'token_balance'};
  } else {
    if (['holder','account'].some(k=>q.has(k))) throw fail('Holder selectors require a token balance, not an arbitrary contract read.');
    const contract=addresses([...['to','contract','address'].flatMap(k=>q.getAll(k)),...literals],'contract');
    const slots=['slot','storage'].flatMap(k=>q.getAll(k));
    if (slots.length && q.has('data')) throw fail('Request one contract call or storage slot, not both.');
    if (slots.length) {
      const parsed=slots.map(v=>{
        v=v.trim();
        if (!/^(?:\d+|0x[0-9a-f]+)$/i.test(v) || BigInt(v)>=2n**256n) throw fail('Storage slot must be a uint256 decimal or hexadecimal integer.');
        return '0x'+BigInt(v).toString(16);
      });
      input={chain,contract,metric:'storage',slot:identical(parsed,'storage slot')};
    } else {
      const data=q.get('data');
      if (!data || !bytes.test(data) || data.length>8194) throw fail('Call data must be complete hexadecimal bytes, at most 4096 bytes.');
      input={chain,contract,metric:'view_call',data};
    }
  }
  if (q.has('metric') && q.get('metric').trim().toLowerCase()!==input.metric) throw fail('Metric and subject selectors disagree.');
  const anchors=['block','height','block_number'].flatMap(k=>q.getAll(k));
  for (const t of all) if(t) anchors.push(...textAnchors(t,anchors.some(v=>v.trim().toLowerCase()!=='latest')));
  const tags=anchors.map(raw=>{
    let v=raw.trim();
    if (v.toLowerCase()==='latest') return 'latest';
    if (v.includes(',')) {
      if(!/^\d{1,3}(,\d{3})+$/.test(v)) throw fail('Invalid comma-grouped block height.');
      v=v.replace(/,/g,'');
    }
    if(!/^(?:\d+|0x[0-9a-f]+)$/i.test(v) || BigInt(v)>1000000000000n) throw fail('Invalid block height; latest is never substituted.');
    return '0x'+BigInt(v).toString(16);
  });
  input.tag=identical(tags,'block') || 'latest';
  return input;
}
function units(raw,scale) {
  if (!scale) return raw.toString();
  const base=10n**BigInt(scale), fraction=(raw%base).toString().padStart(scale,'0').replace(/0+$/,'');
  return (raw/base).toString()+(fraction?'.'+fraction:'');
}
function symbol(hex) {
  if (!bytes.test(hex) || hex.length>8194) throw new Error('Malformed token symbol response.');
  const raw=hex.slice(2);
  let data;
  if (raw.length===64) data=raw.replace(/(?:00)+$/,'');
  else {
    if (raw.length<128 || raw.length%64 || BigInt('0x'+raw.slice(0,64))!==32n) throw new Error('Unsupported symbol ABI encoding.');
    const size=BigInt('0x'+raw.slice(64,128));
    if(size<1n || size>64n || raw.length!==128+Math.ceil(Number(size)/32)*64) throw new Error('Malformed symbol ABI length.');
    data=raw.slice(128,128+Number(size)*2);
    if(!/^0*$/.test(raw.slice(128+Number(size)*2))) throw new Error('Malformed symbol ABI padding.');
  }
  const value=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(data.match(/../g) || [],v=>parseInt(v,16)));
  if (!value || !/^[\x20-\x7e]{1,64}$/.test(value)) throw new Error('Token symbol is not supported printable text.');
  return value;
}
export function createContractMetricVerifier(options={}) {
   const read=createMultichainVerifier({...options,blockOnly:true,contractOnly:true});
  return async input=>{
    const {chain,config,anchor,check,observations,readPinned}=await read(input);
    const pin={blockHash:anchor.hash,requireCanonical:true};
    const calls=input.metric==='token_balance'
      ? ['0x70a08231'+input.holder.slice(2).toLowerCase().padStart(64,'0'),'0x313ce567','0x95d89b41'].map(data=>['eth_call',[{to:input.contract,data},pin]])
      : input.metric==='storage' ? [['eth_getStorageAt',[input.contract,input.slot,pin]]]
      : [['eth_call',[{to:input.contract,data:input.data},pin]]];
    const states=await readPinned(calls);
    const first=states[0].result,second=states[1].result;
    if(first.some((v,i)=>!bytes.test(v) || v.length>8194 || v.toLowerCase()!==second[i]?.toLowerCase())) throw new Error('Public RPC services disagree on hash-pinned contract state.');
    const height=BigInt(anchor.number).toString(),at=new Date((options.clock || Date.now)()).toISOString();
    const common={intent:'ONCHAIN_METRIC_VERIFY_GENERAL',chain,chain_id:config.id,metric:input.metric,
      block:height,block_number:Number(height),block_hash:anchor.hash,state_root:anchor.stateRoot,
      block_timestamp:new Date(Number(BigInt(anchor.timestamp))*1000).toISOString(),contract_address:input.contract,
      block_anchor:input.tag==='latest'?'latest resolved to explicit height':'stated',verified:true,confidence:0.98,proof_verified:false,
      verification_mode:'two-rpc-same-canonical-hash',verification_scope:'Contract return bytes and scale witnessed by two named public services at one execution hash; no account, storage, consensus, rollup or finality proof is claimed.',
      source_independence:'Separate named public services; backend operator independence is not attested.',
      attribution:`Public ${config.label} execution-chain facts, freshly read through the two named RPC services; exact unit conversion is deterministic.`,
      sources:config.providers.map((url,i)=>({url,methods:calls.map(c=>c[0]),params:calls[0][1],calls:calls.map(([method,params])=>({method,params})),observed_at:states[i].observed_at,block_header_observed_at:observations[i]})),
      source:'Fresh canonical-hash contract state from two named public RPC services',as_of:at,
      ...(chain==='optimism'?{source_coverage:'Public services may prune historical state. Unavailable requested state is refused, never replaced by latest.'}:{})};
    if(input.metric==='token_balance') {
      if(!word.test(first[0]) || !word.test(first[1]) || BigInt(first[1])>255n) throw new Error('Missing or malformed ERC-20 balance or decimals; no scale is assumed.');
      const raw=BigInt(first[0]),decimals=Number(BigInt(first[1])),sym=symbol(first[2]),exact=units(raw,decimals);
      const summary=`At ${config.label} block ${height}, ${input.holder} held ${exact} ${sym} (${raw} base units, decimals ${decimals}) of contract ${input.contract}. Two named RPC services agree on balanceOf, decimals and symbol at the same canonical block hash.`;
      return {...common,holder:input.holder,symbol:sym,decimals,balance_raw:raw.toString(),balance_exact:exact,
        value:exact,unit:sym,summary,readings:summary+' Observed '+at+'.'};
    }
    if(input.metric==='storage' && !word.test(first[0])) throw new Error('Storage read did not return a complete 32-byte word.');
    const value=first[0],value_uint=word.test(value)?BigInt(value).toString():null;
    const summary=`At ${config.label} block ${height}, ${input.metric==='storage'?'storage slot '+input.slot+' of':'calling'} contract ${input.contract}${input.data?' with '+input.data:''} returned ${value}${value_uint!==null?' (unsigned integer '+value_uint+')':''}. Two named RPC services agree at the same canonical block hash.`;
    return {...common,...(input.metric==='storage'?{slot:input.slot}:{calldata:input.data}),value,value_uint,
      unit:'raw hexadecimal bytes',summary,readings:summary+' Observed '+at+'.'};
  };
}
export const verifyContractMetric=createContractMetricVerifier();
