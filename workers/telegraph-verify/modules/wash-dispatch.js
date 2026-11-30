// Extend the deployed token-evidence route with observed pool Swap records.
// No ownership label or measured wash-volume percentage is inferred from swaps.
import {createWashRoute as createTransferRoute, washChainText, washExplicitChain, washWindow} from './wash-evidence.js';

export const SWAP_V2='0xd78ad95fa46c994b6551d0da85fc275fe613ce37657fb8d5e3d130840159d822';
export const SWAP_V3='0xc42079f94a6350d7e6235f29174924f928cc2ac818eb64fed8004e115fbcca67';
const WORD=/^0x[0-9a-f]{64}$/i, ADDR=/^0x[0-9a-f]{40}$/i, QTY=/^0x[0-9a-f]+$/i;
const ZERO='0x'+'0'.repeat(40);
const PUBLIC={ethereum:'https://ethereum-rpc.publicnode.com',base:'https://base-rpc.publicnode.com',
  arbitrum:'https://arbitrum-one-rpc.publicnode.com',optimism:'https://optimism-rpc.publicnode.com',polygon:'https://polygon-bor-rpc.publicnode.com'};
const ETH_STATE='https://ethereum-public.nodies.app';
const cooldowns=new Map();
const pad=a=>a.slice(2).padStart(64,'0');
function addressWord(s) {
  if (!WORD.test(s)||!/^0x0{24}/i.test(s)) throw new Error('Invalid ABI address');
  return '0x'+s.slice(-40).toLowerCase();
}
function quantity(s) {
  if (!QTY.test(s)) throw new Error('Invalid RPC quantity');
  const n=Number(BigInt(s));
  if (!Number.isSafeInteger(n)||n<0) throw new Error('Unsafe RPC quantity');
  return n;
}
export function decimalUnits(raw, decimals) {
  if (!Number.isInteger(decimals)||decimals<0||decimals>255) throw new Error('Invalid token decimals');
  let s=BigInt(raw).toString(), sign='';
  if (s[0]==='-') {sign='-';s=s.slice(1);}
  if (!decimals) return sign+s;
  s=s.padStart(decimals+1,'0');
  return sign+s.slice(0,-decimals)+'.'+s.slice(-decimals);
}
export function exactPercent(n,d) {
  return d>0n ? decimalUnits(n*100000000n/d,6) : null;
}

export function decodeSwap(log, version) {
  const topics=Array.isArray(log.topics)?[...log.topics]:[];
  while(topics.length&&topics.at(-1)==null) topics.pop();
  const words=version==='v2'?4:5;
  if (topics.length!==3||topics[0]?.toLowerCase()!==(version==='v2'?SWAP_V2:SWAP_V3)||
      !new RegExp(`^0x[0-9a-f]{${words*64}}$`,'i').test(log.data)) throw new Error('Invalid Swap event ABI');
  const sender=addressWord(topics[1]),recipient=addressWord(topics[2]);
  const values=Array.from({length:words},(_,i)=>BigInt('0x'+log.data.slice(2+i*64,2+(i+1)*64)));
  let input,output;
  if(version==='v2') {input=values.slice(0,2);output=values.slice(2,4);}
  else {
    // int256 values are pool balance deltas: positive=input, negative=output.
    const signed=values.slice(0,2).map(n=>n>=2n**255n?n-2n**256n:n);
    if(values[2]>=2n**160n||values[3]>=2n**128n) throw new Error('Invalid V3 state widths');
    const tick=values[4]>=2n**255n?values[4]-2n**256n:values[4];
    if(tick<-(2n**23n)||tick>=2n**23n) throw new Error('Invalid int24 tick');
    input=signed.map(n=>n>0n?n:0n);output=signed.map(n=>n<0n?-n:0n);
  }
  return {sender,recipient,input,output,transaction_hash:log.transactionHash.toLowerCase(),
    block_hash:log.blockHash.toLowerCase(),block:quantity(log.blockNumber),
    transaction_index:quantity(log.transactionIndex),log_index:quantity(log.logIndex)};
}

export function normalizeSwaps(logs,pool,version,from,to,limit=2500) {
  if(!Array.isArray(logs)) throw new Error('RPC did not return logs');
  const unique=new Map();let invalid=0,removed=0,duplicates=0;
  for(const log of logs) {
    if(log?.removed===true){removed++;continue;}
    try {
      if(String(log?.address).toLowerCase()!==pool||!WORD.test(log.blockHash)||!WORD.test(log.transactionHash)) throw new Error('Invalid log identity');
      const event=decodeSwap(log,version);
      if(event.block<from||event.block>to) throw new Error('Outside inclusive window');
      const key=event.block_hash+':'+event.transaction_hash+':'+event.log_index;
      const prior=unique.get(key);
      if(prior) {
        const stringify=e=>JSON.stringify(e,(_,v)=>typeof v==='bigint'?v.toString():v);
        if(stringify(prior)!==stringify(event)) throw new Error('Conflicting Swap identity');
        duplicates++;
      } else unique.set(key,event);
    } catch(e) {
      if(e.message==='Conflicting Swap identity') throw e;
      invalid++;
    }
  }
  const all=[...unique.values()].sort((a,b)=>a.block-b.block||a.transaction_index-b.transaction_index||a.log_index-b.log_index);
  return {events:all.slice(-limit),received:logs.length,eligible:all.length,invalid,removed,duplicates,omitted:Math.max(0,all.length-limit)};
}

export function swapMetrics(events,tokens) {
  const totalIn=[0n,0n],totalOut=[0n,0n],senders=new Set(),recipients=new Set(),txs=new Set(),byRecipient=new Map();
  let zeroToOne=0,oneToZero=0,complex=0;
  for(const e of events) {
    senders.add(e.sender);recipients.add(e.recipient);txs.add(e.transaction_hash);
    const amounts=byRecipient.get(e.recipient)||[0n,0n];
    for(let i=0;i<2;i++){totalIn[i]+=e.input[i];totalOut[i]+=e.output[i];amounts[i]+=e.output[i];}
    byRecipient.set(e.recipient,amounts);
    if(e.input[0]>0n&&e.output[1]>0n&&e.input[1]===0n&&e.output[0]===0n) zeroToOne++;
    else if(e.input[1]>0n&&e.output[0]>0n&&e.input[0]===0n&&e.output[1]===0n) oneToZero++;
    else complex++;
  }
  const top=[0n,0n];
  for(const amounts of byRecipient.values()) for(let i=0;i<2;i++) if(amounts[i]>top[i])top[i]=amounts[i];
  return {swaps:events.length,transactions:txs.size,distinct_callers:senders.size,distinct_recipients:recipients.size,
    token0_to_token1_swaps:zeroToOne,token1_to_token0_swaps:oneToZero,complex_swap_events:complex,
    assets:tokens.map((t,i)=>({...t,input_amount_raw:totalIn[i].toString(),output_amount_raw:totalOut[i].toString(),
      input_amount:t.decimals==null?null:decimalUnits(totalIn[i],t.decimals),
      output_amount:t.decimals==null?null:decimalUnits(totalOut[i],t.decimals),
      top_recipient_output_raw:top[i].toString(),top_recipient_output_share_pct:exactPercent(top[i],totalOut[i])})),
    numerical_precision:'Amounts summed as BigInt base units; decimal quantities are exact strings; concentration truncated to six decimals. Assets are never added together.',
    counterparty_scope:'Swap caller/recipient addresses are not beneficial owners; routers, aggregators and arbitrage can concentrate activity.'};
}

async function rpc(urls,method,params,{nullable=false}={}) {
  const errors=[];
  for(const url of urls) {
    if(Date.now()<(cooldowns.get(url)||0)){errors.push(url+': provider cooldown');continue;}
    try {
      const response=await fetch(url,{method:'POST',headers:{'content-type':'application/json','User-Agent':'zkasuran-wash-evidence/2.0 (bounded public ledger reads)'},
        body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(3500)});
      if(!response.ok){
        if([403,429,500,502,503,504].includes(response.status)){
          const retry=response.headers.get('retry-after');
          const wait=/^\d+$/.test(retry||'')?Math.max(5000,Math.min(120000,Number(retry)*1000)):30000;
          cooldowns.set(url,Date.now()+wait);
        }
        throw new Error('HTTP '+response.status);
      }
      const body=await response.json();
      if(body.error) {const e=new Error(body.error.message||'RPC error');e.unsupported=/revert|invalid opcode/i.test(e.message);throw e;}
      if(!Object.hasOwn(body,'result')||(!nullable&&body.result==null))throw new Error('No RPC result');
      return {value:body.result,source:{url,method,params}};
    } catch(e) {
      if(e.unsupported)throw e;
      if(/timeout|timed out|aborted|fetch failed/i.test(e.message))cooldowns.set(url,Date.now()+30000);
      errors.push(url+': '+e.message);
    }
  }
  throw new Error(method+': '+errors.join('; '));
}

async function batchCalls(urls,calls) {
  if(!calls.length||calls.length>4)throw new Error('RPC batch exceeds four read calls');
  const payload=calls.map((params,i)=>({jsonrpc:'2.0',id:i+1,method:'eth_call',params}));
  const errors=[];
  for(const url of urls) {
    if(Date.now()<(cooldowns.get(url)||0))continue;
    try {
      const response=await fetch(url,{method:'POST',headers:{'content-type':'application/json','User-Agent':'zkasuran-wash-evidence/2.0 (bounded public ledger reads)'},
        body:JSON.stringify(payload),signal:AbortSignal.timeout(3500)});
      if(!response.ok){if([403,429,500,502,503,504].includes(response.status))cooldowns.set(url,Date.now()+30000);throw new Error('HTTP '+response.status);}
      const rows=await response.json();
      if(!Array.isArray(rows)||rows.length!==payload.length)throw new Error('RPC batch shape mismatch');
      const byId=new Map();
      for(const row of rows){if(!Number.isInteger(row.id)||byId.has(row.id))throw new Error('Duplicate/invalid RPC batch id');byId.set(row.id,row);}
      if(!payload.every(p=>byId.has(p.id)))throw new Error('Missing RPC batch result');
      return {values:payload.map(p=>byId.get(p.id)),source:{url,method:'eth_call_batch',requests:payload}};
    }catch(e){if(/timeout|timed out|aborted|fetch failed/i.test(e.message))cooldowns.set(url,Date.now()+30000);errors.push(url+': '+e.message);}
  }
  throw new Error('eth_call batch: '+errors.join('; '));
}

async function discoverPool(address,tag,urls,sources,batched=false) {
  async function call(to,data) {const r=await rpc(urls,'eth_call',[{to,data},tag]);sources.push(r.source);return r.value;}
  let initial=null,decimalValues=null;
  if(batched){
    const r=await batchCalls(urls,['0xc45a0155','0x0dfe1681','0xd21220a7','0xddca3f43'].map(data=>[{to:address,data},tag]));
    sources.push(r.source);initial=r.values;
  }
  function result(row){
    if(row.error){const e=new Error(row.error.message||'RPC error');e.unsupported=/revert|invalid opcode/i.test(e.message);throw e;}
    if(!Object.hasOwn(row,'result')||row.result==null)throw new Error('Missing ABI result');return row.result;
  }
  let factory,token0,token1;
  try {factory=addressWord(initial?result(initial[0]):await call(address,'0xc45a0155'));}
  catch(e) {if(e.unsupported)return null;throw e;}
  if(factory===ZERO)return null;
  token0=addressWord(initial?result(initial[1]):await call(address,'0x0dfe1681'));
  token1=addressWord(initial?result(initial[2]):await call(address,'0xd21220a7'));
  if(token0===ZERO||token1===ZERO||token0===token1)throw new Error('Invalid pool assets');
  let version='v2',fee=null;
  try {
    const value=initial?result(initial[3]):await call(address,'0xddca3f43');
    if(!WORD.test(value))throw new Error('Invalid pool fee ABI');
    fee=quantity(value);if(fee>=2**24)throw new Error('Invalid pool fee width');version='v3';
  } catch(e) {if(!e.unsupported)throw e;}
  const query=version==='v2'?'0xe6a43905'+pad(token0)+pad(token1):'0x1698ee82'+pad(token0)+pad(token1)+fee.toString(16).padStart(64,'0');
  if(addressWord(await call(factory,query))!==address)throw new Error('Factory does not resolve this pool for the observed assets');
  if(batched){const r=await batchCalls(urls,[token0,token1].map(to=>[{to,data:'0x313ce567'},tag]));sources.push(r.source);decimalValues=r.values;}
  const tokens=[];
  for(const [i,token] of [token0,token1].entries()) {
    let decimals=null;
    try {const value=decimalValues?result(decimalValues[i]):await call(token,'0x313ce567');if(!WORD.test(value))throw new Error('Invalid decimals ABI');decimals=quantity(value);if(decimals>255)throw new Error('Invalid decimals width');}
    catch(e) {if(!e.unsupported)throw e;}
    tokens.push({address:token,decimals});
  }
  return {address,version,factory,fee,tokens,identity_scope:'ABI-compatible pool with pinned factory reverse-lookup agreement; not a code or ownership proof'};
}

export function createWashRoute(deps) {
  const transfer=createTransferRoute(deps),memo=new Map();
  const standard=new Set();
  for(const chain of Object.keys(PUBLIC))for(const symbol of ['usdc','usdt','weth','dai']) {
    const token=deps.resolveToken(symbol,chain);if(token)standard.add(chain+':'+token.address.toLowerCase());
  }
  async function inspect(input) {
    const {subject,chain,identifier,requested}=input;
    const urls=[...new Set([...(chain==='ethereum'?[ETH_STATE]:[]),PUBLIC[chain],...deps.CHAINS[chain].rpcs])];
    const sources=[];
    async function read(method,params,opts) {const r=await rpc(urls,method,params,opts);sources.push(r.source);return r.value;}
    async function readLogs(query) {
      // Nodies' observed free-tier limit is 50 blocks. Fetch disjoint pieces of
      // the original inclusive window sequentially, retaining every source call.
      if(chain!=='ethereum')return read('eth_getLogs',[query]);
      const logs=[],lo=quantity(query.fromBlock),hi=quantity(query.toBlock);
      for(let start=lo;start<=hi;start+=50) {
        const part={...query,fromBlock:'0x'+start.toString(16),toBlock:'0x'+Math.min(hi,start+49).toString(16)};
        const values=await read('eth_getLogs',[part]);
        if(!Array.isArray(values))throw new Error('RPC did not return logs');logs.push(...values);
      }
      return logs;
    }
    const id=await read('eth_chainId',[]);if(quantity(id)!==deps.CHAINS[chain].id)throw new Error('Wrong RPC chain');
    let head,header,receipt=null;
    if(WORD.test(identifier)) {
      receipt=await read('eth_getTransactionReceipt',[identifier],{nullable:true});
      if(receipt==null) {
        // A second named provider confirms absence only on this explicitly disclosed chain.
        const otherUrls=urls.filter(url=>url!==sources.at(-1).url);
        if(!otherUrls.length)throw new Error('Second receipt source unavailable');
        const other=await rpc(otherUrls,'eth_getTransactionReceipt',[identifier],{nullable:true});sources.push(other.source);
        if(other.value!==null)throw new Error('Transaction receipt disagreement');
        const summary=`Identifier ${subject}: no transaction receipt was returned by two public RPC services on ${deps.chainName(chain)}. Wash trading is inconclusive: this bytes32 subject has not been resolved to an executed trade, token or pool; a different chain or identifier type may be intended. Wash volume is not measured.`;
        return {intent:'WASH_TRADING_DETECTION_GENERAL',subject,verdict:'inconclusive',wash_volume_pct:null,wash_volume_status:'not_measured',
          summary,chain,chain_id:deps.CHAINS[chain].id,subject_type:'unresolved_bytes32',verified:false,
          signals:[{type:'identifier_resolution',receipt_found:false,lookup_chain:chain,providers_checked:2}],
          sources,source:'public eth_getTransactionReceipt; null result is not evidence of organic or wash trading',as_of:new Date().toISOString()};
      }
      if(receipt.transactionHash?.toLowerCase()!==identifier||!WORD.test(receipt.blockHash)||!Array.isArray(receipt.logs))throw new Error('Invalid receipt identity');
      head=quantity(receipt.blockNumber);
    } else head=quantity(await read('eth_blockNumber',[]));
    const tag='0x'+head.toString(16);
    header=await read('eth_getBlockByNumber',[tag,false]);
    if(quantity(header.number)!==head||!WORD.test(header.hash)||(receipt&&header.hash.toLowerCase()!==receipt.blockHash.toLowerCase()))throw new Error('Noncanonical execution header');
    const pools=[];
    if(receipt) {
      const addresses=[...new Set(receipt.logs.filter(l=>[SWAP_V2,SWAP_V3].includes(l.topics?.[0]?.toLowerCase())).map(l=>l.address.toLowerCase()))];
      if(addresses.length>8)throw new Error('Receipt exceeds the eight-pool analysis bound');
      for(const address of addresses) {const pool=await discoverPool(address,tag,urls,sources,true);if(!pool)throw new Error('Unresolved Swap emitter');pools.push(pool);}
    } else {
      const pool=await discoverPool(identifier,tag,urls,sources);if(!pool)return null;pools.push(pool);
    }
    let from=receipt?head:Math.max(0,head-requested+1),window=head-from+1;
    const analyses=[];
    for(const pool of pools) {
      const topic=pool.version==='v2'?SWAP_V2:SWAP_V3;
      let logs;
      if(receipt) logs=receipt.logs.filter(l=>l.address.toLowerCase()===pool.address&&l.topics?.[0]?.toLowerCase()===topic);
      else for(;;) {
        try {logs=await readLogs({address:pool.address,topics:[topic],fromBlock:'0x'+from.toString(16),toBlock:tag});break;}
        catch(e) {
          if(window<=8||!/429|too many|range|limit|response.*size/i.test(e.message))throw e;
          if(/429/.test(e.message))await new Promise(r=>setTimeout(r,1500));
          window=Math.max(8,Math.floor(window/3));from=Math.max(0,head-window+1);
        }
      }
      const n=normalizeSwaps(logs,pool.address,pool.version,from,head);
      const m=swapMetrics(n.events,pool.tokens);
      analyses.push({...pool,...m,coverage:{received_logs:n.received,eligible_unique_logs:n.eligible,duplicate_logs_removed:n.duplicates,
        invalid_logs_excluded:n.invalid,removed_logs_excluded:n.removed,omitted_by_cap:n.omitted,
        complete_requested_range:(receipt!==null||window===requested)&&!n.invalid&&!n.removed&&!n.omitted,
        selection:n.omitted?'chronologically_sorted_tail':'all_valid_unique_events',block_boundaries:'inclusive'},
        source_filter:receipt?{transactionHash:identifier,address:pool.address,topic}:{address:pool.address,topics:[topic],fromBlock:'0x'+from.toString(16),toBlock:tag},
        trade_samples:n.events.slice(-12).map(e=>({...e,input:e.input.map(String),output:e.output.map(String)}))});
    }
    const end=await read('eth_getBlockByNumber',[tag,false]);if(end.hash?.toLowerCase()!==header.hash.toLowerCase())throw new Error('Execution head reorganized during read');
    const count=analyses.reduce((sum,p)=>sum+p.swaps,0);
    const summary=`${subject} on ${deps.chainName(chain)}: ${count} observed ${analyses.some(p=>p.coverage.omitted_by_cap)?'sampled ':''}Swap events across ${analyses.length} ABI-compatible pools ${receipt?'in the supplied transaction':`in inclusive blocks ${from}-${head}`}. Wash trading is inconclusive: caller/recipient concentration and bidirectional swaps do not establish common beneficial ownership or artificial volume; wash volume is not measured.`;
    return {intent:'WASH_TRADING_DETECTION_GENERAL',subject,verdict:'inconclusive',wash_volume_pct:null,wash_volume_status:'not_measured',summary,
      chain,chain_id:deps.CHAINS[chain].id,subject_type:receipt?'transaction':'pool',verified:false,
      swaps:count,window_blocks:window,requested_window_blocks:requested,from_block:from,head_block:head,head_block_hash:header.hash.toLowerCase(),
      signals:analyses.map(p=>({type:'executed_swap_records',pool:p.address,swaps:p.swaps,token0_to_token1_swaps:p.token0_to_token1_swaps,
        token1_to_token0_swaps:p.token1_to_token0_swaps,distinct_callers:p.distinct_callers,distinct_recipients:p.distinct_recipients,
        recipient_output_share_pct_by_asset:p.assets.map(a=>({address:a.address,share_pct:a.top_recipient_output_share_pct})),
        scope:'Execution event measurements; addresses are not beneficial owners and concentration is not a wash-volume percentage.'})),
      pools:analyses,sources,source:'Pinned public execution headers, pool factory calls and Swap events',
      finality_scope:'Canonical execution header checked before/after read; no consensus/finality/ownership proof.',as_of:new Date().toISOString()};
  }
  return async(path,q)=> {
    const subject=q.get('subject')||deps.rawFrom(path,q,'/washtrade','token','address','contract');
    let input,normalized=new URLSearchParams(q);
    try {
      if(!subject)throw new Error('Name one token, pool, address or transaction identifier');
      const text=[subject,q.get('question'),q.get('query'),q.get('token'),q.get('address'),q.get('contract')].filter(Boolean).join(' ');
      const ids=[...new Set((text.match(/0x[0-9a-f]+/gi)||[]).map(s=>s.toLowerCase()))];
      if(ids.length>1||ids.some(s=>!ADDR.test(s)&&!WORD.test(s)))throw new Error('Name exactly one full EVM address or bytes32 identifier');
      if(/\b(solana|bitcoin|bsc|bnb|avalanche|sepolia)\b/i.test(text))throw new Error('Unsupported chain for this route');
      const chainText=washChainText(text);
       const mentions=Object.keys(PUBLIC).filter(c=>new RegExp(`\\b${c}\\b`,'i').test(chainText));
      if(mentions.length>1)throw new Error('Name exactly one chain');
      const explicit=washExplicitChain(q,deps.resolveChain);
      const selected=explicit||deps.resolveChain(chainText);
      const bare=/^0x(?:[0-9a-f]{40}|[0-9a-f]{64})$/i.test(subject.trim());
      const chain=selected||(bare?'ethereum':null);
      if(!Object.hasOwn(PUBLIC,chain))return transfer(path,q);
      if(explicit&&mentions.length&&mentions[0]!==chain)throw new Error('Conflicting chain and subject');
      input={subject,chain,identifier:ids[0]||null,requested:washWindow(q),
        chain_resolution:selected?'explicit_or_subject':'unspecified_bare_identifier_default_ethereum'};
      for(const name of ['token','address','contract']) if(q.has(name)&&q.get(name)!==subject) {
        const extra=deps.resolveToken(q.get(name),chain);
        if(!extra||extra.address.toLowerCase()!==input.identifier)throw new Error('Conflicting token and subject');
      }
      normalized.set('subject',subject);normalized.set('chain',chain);
    } catch(e) {return deps.json({intent:'WASH_TRADING_DETECTION_GENERAL',subject:subject||null,error:'invalid_subject',summary:e.message,verified:false},422);}
    if(!input.identifier||standard.has(input.chain+':'+input.identifier))return transfer(path,normalized);
    try {
      const key=input.chain+':'+input.identifier+':'+input.requested;
      const hit=memo.get(key);
      const body=hit&&Date.now()-hit.at<10000?hit.body:await inspect(input);
      if(body==null)return transfer(path,normalized);
      if(!hit||body!==hit.body) {if(memo.size>=128)memo.delete(memo.keys().next().value);memo.set(key,{at:Date.now(),body});}
      return deps.json({...body,subject:input.subject,chain_resolution:input.chain_resolution},200,10);
    } catch(e) {return deps.json({intent:'WASH_TRADING_DETECTION_GENERAL',subject:input.subject,chain:input.chain,verdict:'inconclusive',
      wash_volume_pct:null,wash_volume_status:'unavailable',verified:false,error:'evidence_unavailable',summary:'Public execution evidence was unavailable or inconsistent; no wash-trading assessment was made.',detail:String(e.message).slice(0,500)},502);}
  };
}
