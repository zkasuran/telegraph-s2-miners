// Audited transaction route; legacy.js is the byte-exact downloaded deployed module.
import legacy from "./legacy.js";
import { parseCanonical, isFinalizedObservation, PROOF_VERSION } from "./finality.mjs";
import { createRecentHeads } from './recent-heads.mjs';

const NETWORKS = {
  // ZKsync Era mainnet: MIT viem metadata and independently matched official/dRPC
  // ledger records. Pubdata is included in receipt gas accounting; no OP L1 fee.
  zksync: { id: 324, symbol: "ETH", rpcs: ["https://mainnet.era.zksync.io", "https://zksync.drpc.org"] },
  // Unichain mainnet: viem MIT metadata and two independently fetched operators.
  // Receipt L1 data fees use the existing OP-stack accounting/unknown rules.
  unichain: { id: 130, symbol: "ETH", rpcs: ["https://mainnet.unichain.org", "https://unichain-rpc.publicnode.com"] },
  // Sonic mainnet metadata: viem MIT. Official and PublicNode transaction,
  // receipt and canonical block records independently agreed in g44 evidence.
  sonic: { id: 146, symbol: "S", rpcs: ["https://sonic-rpc.publicnode.com", "https://rpc.soniclabs.com"] },
  // Linea mainnet: MIT viem metadata and Apache-2.0 official documentation.
  // Both public operators matched transaction, receipt and canonical block.
  // Its effective gas price accounts for L1 data costs; no OP-style fee added.
  linea: { id: 59144, symbol: "ETH", rpcs: ["https://linea-rpc.publicnode.com", "https://rpc.linea.build"] },
  // Official network metadata and independently agreeing official/PublicNode
  // transaction, receipt, L1-fee and canonical block readings; native ETH.
  scroll: { id: 534352, symbol: "ETH", rpcs: ["https://scroll-rpc.publicnode.com", "https://rpc.scroll.io"] },
  // Gnosis mainnet: public chain metadata, native xDAI (18 decimals), and two
  // operators independently checked for transaction/receipt/canonical inclusion.
  gnosis: { id: 100, symbol: "xDAI", rpcs: ["https://rpc.gnosischain.com", "https://gnosis-rpc.publicnode.com"] },
  bsc: { id: 56, symbol: "BNB", rpcs: ["https://bsc-rpc.publicnode.com", "https://bsc-dataseed.bnbchain.org"] },
  avalanche: { id: 43114, symbol: "AVAX", rpcs: ["https://avalanche-c-chain-rpc.publicnode.com", "https://avalanche.drpc.org"] },
  // Blast and dRPC independently returned this chain's archive transaction,
  // receipt and canonical membership. Prefer that available pair before the
  // rate-limited/pruned fallbacks; retain every existing integrity check.
  ethereum: { id: 1, symbol: "ETH", rpcs: ["https://eth-mainnet.public.blastapi.io", "https://eth.drpc.org", "https://gateway.tenderly.co/public/mainnet", "https://1rpc.io/eth", "https://rpc.flashbots.net"] },
  base: { id: 8453, symbol: "ETH", rpcs: ["https://base-mainnet.public.blastapi.io", "https://1rpc.io/base", "https://base.drpc.org", "https://gateway.tenderly.co/public/base", "https://mainnet.base.org"] },
  // The previous pair returned HTTP429 from the live worker. The independently
  // checked dRPC operator supports these bounded three-call batches; retain
  // both original providers and all transaction/receipt/canonical checks.
  arbitrum: { id: 42161, symbol: "ETH", rpcs: ["https://arbitrum.drpc.org", "https://gateway.tenderly.co/public/arbitrum", "https://arb1.arbitrum.io/rpc"] },
  // PublicNode's transaction lookup succeeds but archive receipts now require
  // a personal token. Two transaction observations must not hide the available
  // independent receipt pair. Retain PublicNode as a transaction fallback.
  optimism: { id: 10, symbol: "ETH", rpcs: ["https://optimism.drpc.org", "https://mainnet.optimism.io", "https://gateway.tenderly.co/public/optimism", "https://1rpc.io/op", "https://optimism-rpc.publicnode.com"] },
  polygon: { id: 137, symbol: "POL", rpcs: ["https://gateway.tenderly.co/public/polygon", "https://1rpc.io/matic", "https://polygon.drpc.org"] },
  sepolia: { id: 11155111, symbol: "ETH", rpcs: ["https://ethereum-sepolia-rpc.publicnode.com", "https://gateway.tenderly.co/public/sepolia"] },
  // Both leading providers returned matching transactions, receipts and canonical
  // blocks from the live worker. dRPC's free-plan receipt timeouts and the official
  // endpoint's HTTP 429 remain fallbacks, with the existing observed backoff.
  "base-sepolia": { id: 84532, symbol: "ETH", rpcs: ["https://base-sepolia-rpc.publicnode.com", "https://gateway.tenderly.co/public/base-sepolia", "https://base-sepolia.drpc.org", "https://sepolia.base.org"] },
  // Mainnet identity/native denomination: MIT viem metadata. Official Forno
  // and PublicNode independently matched txs, receipts and canonical blocks.
  // Celo feeCurrency is separate from transaction.value (always native CELO).
  celo: { id: 42220, symbol: "CELO", rpcs: ["https://forno.celo.org", "https://celo-rpc.publicnode.com"] }
};
const ALIASES = {
  "celo mainnet": "celo", "celo network": "celo",
  "zksync era": "zksync", "zksync era mainnet": "zksync", "zksync mainnet": "zksync", "zksync-era": "zksync",
  "unichain mainnet": "unichain", "unichain network": "unichain",
  "sonic mainnet": "sonic", "sonic network": "sonic",
  "linea mainnet": "linea", "linea network": "linea",
  "scroll mainnet": "scroll", "scroll network": "scroll",
  "gnosis chain": "gnosis", "gnosis mainnet": "gnosis",
  "bnb smart chain": "bsc", "binance smart chain": "bsc", bnb: "bsc",
  "avalanche c-chain": "avalanche", "avalanche c chain": "avalanche", avax: "avalanche",
  eth: "ethereum", ether: "ethereum", mainnet: "ethereum", "ethereum mainnet": "ethereum", l1: "ethereum",
  "base mainnet": "base", basechain: "base", arb: "arbitrum", "arbitrum one": "arbitrum",
  op: "optimism", "op mainnet": "optimism", "optimism mainnet": "optimism",
  matic: "polygon", pol: "polygon", "polygon pos": "polygon", "polygon mainnet": "polygon",
  "ethereum sepolia": "sepolia", "base sepolia": "base-sepolia", basesepolia: "base-sepolia"
};
const UA = "Telegraph-S2-ChainWire/2.0 (public read-only transaction lookup)";
const TRANSFER = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const COOLDOWNS = new Map();
const FINALIZED_CACHE = new Map();
const CANONICAL_BLOCKS = new Map();
const CACHE_UPGRADE_ATTEMPTS = new Map();
const CACHE_TTL_MS = 600000;
const KV_PREFIX = "tx-finalized-v2:";
class LookupError extends Error {
  constructor(code, message, status = 502, evidence = []) { super(message); this.code = code; this.status = status; this.evidence = evidence; }
}
// Source as_of may predate this request on a finalized-cache hit. Serve time
// is an actual observation on both fresh and cached replies, never source time.
const response = (body, status = 200) => new Response(JSON.stringify({ ...body, served_at: new Date().toISOString() }), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "access-control-allow-origin": "*" }
});
function chainName(raw) {
  if (raw == null || String(raw).trim() === "") return null;
  const s = String(raw).trim().toLowerCase().replace(/[_+]/g, " ");
  if (NETWORKS[s]) return s;
  if (ALIASES[s]) return ALIASES[s];
  const id = /^(?:eip155:)?(\d+)$/.exec(s);
  if (id) return Object.keys(NETWORKS).find((k) => NETWORKS[k].id === Number(id[1])) || null;
  return null;
}
function units(raw, decimals = 18) {
  const n = BigInt(raw), scale = 10n ** BigInt(decimals);
  const tail = (n % scale).toString().padStart(decimals, "0").replace(/0+$/, "");
  return (n / scale).toString() + (tail ? "." + tail : "");
}
function integer(hex) {
  if (hex == null) return null;
  if (typeof hex !== 'string' || !/^0x(?:0|[1-9a-f][0-9a-f]*)$/i.test(hex))
    throw new LookupError('invalid_rpc_value', 'RPC returned a malformed hexadecimal quantity');
  const n = Number(BigInt(hex));
  if (!Number.isSafeInteger(n)) throw new LookupError("invalid_rpc_value", "RPC returned an unsafe integer");
  return n;
}
function normalize(v) {
  if (v == null) return null;
  if (typeof v === "string" && /^0x[0-9a-f]+$/i.test(v)) return BigInt(v).toString();
  return typeof v === "string" ? v.toLowerCase() : v;
}
function fingerprint(snapshot, includeReceipt = true) {
  const tx = snapshot.tx, r = snapshot.receipt;
  return JSON.stringify({
    chain_id: snapshot.chain_id,
     tx: tx == null ? null : Object.fromEntries(["hash", "from", "to", "value", "input", "blockNumber", "blockHash", "transactionIndex"].map((k) => [k, normalize(tx[k])])),
     ...(snapshot.chain_id===42220 && tx ? {celo_fee_selector:[normalize(tx.type),normalize(tx.feeCurrency),normalize(tx.gatewayFee)]} : {}),
    receipt: !includeReceipt || r == null ? null : Object.fromEntries(["transactionHash", "blockNumber", "blockHash", "transactionIndex", "gasUsed", "effectiveGasPrice", "contractAddress"].map((k) => [k, normalize(r[k])])),
    logs: !includeReceipt || r == null ? null : (r.logs || []).map((l) => [normalize(l.address), (l.topics || []).map(normalize), normalize(l.data)])
  });
}
export function fieldState(object, key) {
  return !object || !Object.hasOwn(object,key) ? 'missing' : object[key]===null ? 'null' : 'value';
}
const RECEIPT_FIELDS=['transactionHash','blockNumber','blockHash','transactionIndex','from','to',
  'gasUsed','effectiveGasPrice','contractAddress','root','status','logs','l1Fee','blobGasUsed','blobGasPrice'];
export function hasCurrentCacheSchema(body) {
  // Older persisted v2 results predate these source-presence distinctions.
  // Processed values cannot establish whether an original RPC field was absent
  // or explicitly null. Re-read rather than inventing that distinction.
  const states=new Set(['missing','null','value']);
  // Refresh old Optimism finalized results once under the receipt-capable
  // source policy. A newly disclosed single-source fallback remains admissible;
  // unavailable upstreams must not create a repeated cache-upgrade retry loop.
  return (body?.chain!=='optimism' || body.provenance?.lookup_policy==='op-archive-receipts-v1') &&
    typeof body?.status_basis==='string' && body.status_basis.length>0 &&
    states.has(body.to_field_state) && Object.hasOwn(body,'contract_creation_requested') &&
    (body.to_field_state==='missing' ? body.contract_creation_requested===null :
      typeof body.contract_creation_requested==='boolean') &&
    body.receipt_field_states!=null && RECEIPT_FIELDS.every(key=>states.has(body.receipt_field_states[key]));
}
const NULLABLE_RECEIPT_FIELDS=new Set(['to','contractAddress']);
function knownReceiptField(receipt,key) {
  return Object.hasOwn(receipt,key) && (receipt[key]!=null || NULLABLE_RECEIPT_FIELDS.has(key));
}
function receiptValue(receipt,key) {
  // Logs are byte strings: leading zeroes in data/topics are significant.
  return key==='logs' ? receipt.logs.map(l=>[l.address.toLowerCase(),l.topics.map(t=>t.toLowerCase()),l.data.toLowerCase()])
    : normalize(receipt[key]);
}
export function reconcileReceipts(snapshots, chain) {
  const receipts=snapshots.filter(s=>s.receipt!=null);
  if (!receipts.length) return {receipt:null,receipt_field_sources:{}};
  const merged={}, sources={};
  const historical=chain==='ethereum' && integer(snapshots[0].tx?.blockNumber)!=null && integer(snapshots[0].tx.blockNumber)<4370000;
  const rooted=receipts.some(s=>s.receipt.root!=null);
  for (const key of RECEIPT_FIELDS) {
    const known=receipts.filter(s=>knownReceiptField(s.receipt,key));
    if (!known.length) {
      // Preserve explicit null as unavailable, not an empty list or numeric zero.
      if (receipts.some(s=>fieldState(s.receipt,key)==='null')) merged[key]=null;
      continue;
    }
    const first=known[0];
    if (known.some(s=>JSON.stringify(receiptValue(s.receipt,key))!==JSON.stringify(receiptValue(first.receipt,key))) &&
        !(key==='status' && (historical || rooted)))
      throw new LookupError('source_disagreement','Independent RPC providers disagree on receipt '+key);
    merged[key]=first.receipt[key];
    sources[key]=known.map(s=>s.url);
  }
  // Retain chain-specific fields from the selected source without inventing a cross-check.
  return {receipt:{...receipts[0].receipt,...merged},receipt_field_sources:sources};
}
function validateReceipt(receipt) {
  if (!receipt || typeof receipt!=='object' || Array.isArray(receipt)) throw new Error('RPC receipt is not an object');
  for (const key of ['status','blockNumber','transactionIndex','gasUsed','effectiveGasPrice','l1Fee','blobGasUsed','blobGasPrice']) {
    if (receipt[key]!=null && (typeof receipt[key]!=='string' || !/^0x(?:0|[1-9a-f][0-9a-f]*)$/i.test(receipt[key])))
      throw new Error('RPC receipt has invalid '+key);
  }
  if (receipt.status!=null && !['0x0','0x1'].includes(receipt.status)) throw new Error('RPC receipt has invalid status');
  if (receipt.root!=null && !/^0x[0-9a-f]{64}$/i.test(receipt.root)) throw new Error('RPC receipt has invalid state root');
  for (const key of ['from','to','contractAddress']) {
    if (receipt[key]!=null && !/^0x[0-9a-f]{40}$/i.test(receipt[key])) throw new Error('RPC receipt has invalid '+key);
  }
  if (receipt.logs!=null && (!Array.isArray(receipt.logs) || receipt.logs.some(l=>
      !l || typeof l!=='object' || !/^0x[0-9a-f]{40}$/i.test(l.address || '') ||
      !Array.isArray(l.topics) || l.topics.some(t=>!/^0x[0-9a-f]{64}$/i.test(t)) ||
      !/^0x(?:[0-9a-f]{2})*$/i.test(l.data || '')))) throw new Error('RPC receipt has invalid logs');
}
async function rpcData(url, body, timeout) {
  // Flashbots explicitly does not support batches. Keep one overall deadline
  // and sequential requests; do not multiply provider load with retries.
  const signal = AbortSignal.timeout(timeout);
  async function send(payload) {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json", "user-agent": UA },
      body: JSON.stringify(payload), signal });
    if (!res.ok) {
      const error=new Error(`HTTP ${res.status}`);
      const retry=res.headers.get("retry-after");
      const retryMs=retry == null ? 0 : /^\d+$/.test(retry) ? Number(retry)*1000 : Date.parse(retry)-Date.now();
      const reset=Number(res.headers.get("x-tdly-egress-reset-timestamp"));
      error.backoff_ms=Math.max(30000,Number.isFinite(retryMs) ? retryMs : 0,Number.isFinite(reset) ? reset-Date.now() : 0);
      throw error;
    }
    return res.json();
  }
  if (url === 'https://rpc.flashbots.net') {
    const data = [];
    for (const item of body) {
      if (data.length) await sleep(100);
      const result = await send(item);
      if (!result || Array.isArray(result) || result.jsonrpc !== '2.0' || result.id !== item.id)
        throw new Error('RPC returned an invalid response id or envelope');
      if (result.error && /rate|quota|capacity|limit/i.test(result.error.message || '')) {
        const error = new Error(result.error.message);
        error.backoff_ms = 300000;
        throw error;
      }
      data.push(result);
    }
    return data;
  }
  return send(body);
}
async function rpcBatch(url, hash, chain) {
  const started = Date.now();
  const body = [
    ["eth_getTransactionByHash", [hash]], ["eth_getTransactionReceipt", [hash]],
    ["eth_chainId", []]
  ].map(([method, params], i) => ({ jsonrpc: "2.0", id: i + 1, method, params }));
  const data = await rpcData(url, body, 3500);
  if (!Array.isArray(data)) {
    const error = new Error(data?.error?.message || "RPC did not return a batch");
    if (/quota|daily|limit exceeded|usage limit/i.test(error.message)) error.backoff_ms = 86400000;
    throw error;
  }
  const byId = new Map(data.map((x) => [x.id, x]));
  if (byId.size !== data.length) throw new Error("RPC returned duplicate batch ids");
  for (const id of [1, 3]) {
    const r = byId.get(id);
    if (!r || !Object.hasOwn(r, "result") || r.error) throw new Error(r?.error?.message || "RPC result missing");
  }
  const tx = byId.get(1).result;
  const receiptResult = byId.get(2);
  const receiptError = receiptResult?.error?.message || (!receiptResult || !Object.hasOwn(receiptResult,"result") ? "RPC receipt result missing" : null);
  const receipt = receiptError ? null : receiptResult.result;
  const chainId = integer(byId.get(3).result);
  if (chainId !== NETWORKS[chain].id) throw new Error("RPC chain id mismatch");
  if (tx!==null && (!tx || typeof tx!=='object' || Array.isArray(tx))) throw new Error('RPC transaction result is not an object or null');
  if (tx && (tx.hash?.toLowerCase() !== hash || tx.value == null || !/^0x[0-9a-f]{40}$/i.test(tx.from || '') ||
      !Object.hasOwn(tx,'blockNumber'))) throw new Error("RPC transaction identity/value/inclusion missing");
  if (tx?.to!=null && !/^0x[0-9a-f]{40}$/i.test(tx.to)) throw new Error('RPC transaction has invalid recipient');
  if (chain==='celo' && tx) {
    if (tx.feeCurrency!=null && !/^0x[0-9a-f]{40}$/i.test(tx.feeCurrency)) throw new Error('RPC transaction has invalid fee currency');
    if (tx.gatewayFee!=null) integer(tx.gatewayFee);
  }
  if (receipt!==null) validateReceipt(receipt);
  if (receipt && (!tx || receipt.transactionHash?.toLowerCase() !== hash ||
    normalize(receipt.blockNumber) !== normalize(tx.blockNumber) || normalize(receipt.blockHash) !== normalize(tx.blockHash) ||
    normalize(receipt.transactionIndex) !== normalize(tx.transactionIndex))) throw new Error("RPC receipt disagrees with transaction");
  if (receipt && tx.blockNumber == null) throw new Error("Pending transaction has a mined receipt");
  for (const key of ['from','to']) {
    if (receipt && Object.hasOwn(receipt,key) && Object.hasOwn(tx,key) && normalize(receipt[key])!==normalize(tx[key]))
      throw new Error('RPC receipt disagrees with transaction '+key);
  }
  const headResult = byId.get(4);
  const head = headResult && !headResult.error && headResult.result != null ? integer(headResult.result) : null;
  if (tx?.blockNumber != null && head != null && integer(tx.blockNumber) > head) throw new Error("RPC head is behind transaction");
  return { tx, receipt, receipt_error: receiptError, chain_id: chainId, head, url, checked_at: new Date().toISOString(), latency_ms: Date.now() - started };
}
async function verified(chain, hash) {
  const good = [], evidence = [];
  for (const url of NETWORKS[chain].rpcs) {
    if (evidence.length) await sleep(100);
    const previous = COOLDOWNS.get(url);
    if (previous && Date.now() - previous.at < previous.duration) {
      evidence.push({url,ok:false,skipped:"backoff after observed provider failure",error:previous.error,checked_at:previous.checked_at});
      continue;
    }
    try {
      const result = await rpcBatch(url, hash, chain);
      COOLDOWNS.delete(url);
      good.push(result);
      evidence.push({ url, checked_at: result.checked_at, latency_ms: result.latency_ms, ok: true, transaction_available:result.tx != null, receipt_available:result.receipt != null, ...(result.receipt_error ? {receipt_error:result.receipt_error} : {}) });
      if (good.length === 2) {
        // A null lookup means that provider has no record, not proof that a
        // positive, identity-checked transaction is fictitious. Preserve the
        // positive reading, try another source, and disclose any single-source
        // result rather than asserting corroboration.
        if ((good[0].tx == null) !== (good[1].tx == null)) {
          good.splice(good.findIndex((x)=>x.tx == null),1);
          continue;
        }
        if (fingerprint(good[0],false) !== fingerprint(good[1],false)) throw new LookupError("source_disagreement", "Independent RPC providers disagree on transaction facts", 502, evidence);
        if (good[0].tx?.nonce != null && good[1].tx?.nonce != null && normalize(good[0].tx.nonce) !== normalize(good[1].tx.nonce)) throw new LookupError("source_disagreement","Independent RPC providers disagree on nonce",502,evidence);
        const receiptCount = good.filter((x)=>x.receipt != null).length;
        let reconciled;
        try {reconciled=reconcileReceipts(good,chain);}
        catch (e) {e.evidence=evidence;throw e;}
        const checkedFields=['hash','from','to','value','input','blockNumber','blockHash'].filter(key=>
          good.every(s=>s.tx && Object.hasOwn(s.tx,key) && (s.tx[key]!=null || key==='to')));
        return { ...(good.find((x)=>x.receipt != null) || good[0]), ...reconciled,cross_checked_transaction_fields:checkedFields,
          head: good.map((x) => x.head).filter((x) => x != null).reduce((a,b) => Math.min(a,b), Infinity), evidence, receipt_count:receiptCount, verified: true };
      }
    } catch (e) {
      if (e instanceof LookupError) throw e;
      const error=String(e.message).slice(0,180), checked_at=new Date().toISOString();
      evidence.push({ url, ok: false, error, checked_at });
      // Capacity/transport failures receive backoff; historical per-request
      // archive restrictions do not disable fresh queries to the same service.
      if (/429|capacity|timeout|aborted|fetch failed|quota|daily|limit exceeded|usage limit/i.test(error)) COOLDOWNS.set(url,{at:Date.now(),duration:e.backoff_ms || 30000,error,checked_at});
    }
  }
  if (good.length === 1 && good[0].tx != null) {
    return {...good[0],...reconcileReceipts(good,chain),evidence,receipt_count:good[0].receipt == null ? 0 : 1,transaction_count:1,verified:false};
  }
  throw new LookupError("upstream_unavailable", "No transaction result or independently corroborated absence was available", 502, evidence);
}
function transfers(logs) {
  return (logs || []).flatMap((l) => {
    const t = l.topics || [];
    if (t[0]?.toLowerCase() !== TRANSFER || !/^0x[0-9a-f]{40}$/i.test(l.address)) return [];
    const addr = (topic) => "0x" + topic.slice(-40).toLowerCase();
    if (t.length === 3 && /^0x[0-9a-f]{64}$/i.test(l.data || "")) return [{
      event: "Transfer", standard: "ERC20-compatible", contract: l.address, from: addr(t[1]), to: addr(t[2]), amount_raw: BigInt(l.data).toString(),
      decimals: null, symbol: null, log_index: integer(l.logIndex)
    }];
    if (t.length === 4 && /^0x[0-9a-f]{64}$/i.test(t[3])) return [{
      event: "Transfer", standard: "ERC721-compatible", contract: l.address, from: addr(t[1]), to: addr(t[2]), token_id: BigInt(t[3]).toString(), log_index: integer(l.logIndex)
    }];
    return [];
  });
}
async function canonical(chain, body) {
  if (body.block_number==null) return body;
  const expected={tx_hash:body.tx_hash,block_number:body.block_number,block_hash:body.block_hash,
    transaction_index:body.transaction_index ?? null};
  const urls=[...new Set([...(body.source || []),...NETWORKS[chain].rpcs])];
  const good=[], attempts=[];
  for (const url of urls) {
    if (!NETWORKS[chain].rpcs.includes(url)) continue;
    const backoff=COOLDOWNS.get(url);
    if (backoff && Date.now()-backoff.at<backoff.duration) {
      attempts.push({url,ok:false,skipped:'observed provider backoff',error:backoff.error}); continue;
    }
    const key=chain+':'+url+':'+body.block_hash;
    let cached=CANONICAL_BLOCKS.get(key);
    if (cached && Date.now()-cached.at>CACHE_TTL_MS) {CANONICAL_BLOCKS.delete(key);cached=null;}
    try {
      let data=cached?.data, checked_at=cached?.checked_at;
      if (!data) {
        await sleep(100);
        data=await rpcData(url,[
            {jsonrpc:'2.0',id:1,method:'eth_getBlockByNumber',params:['0x'+body.block_number.toString(16),false]},
            {jsonrpc:'2.0',id:2,method:'eth_blockNumber',params:[]},
            {jsonrpc:'2.0',id:3,method:'eth_getBlockByNumber',params:['finalized',false]}
          ],2000);
        checked_at=new Date().toISOString();
      }
      const observation={url,ok:true,checked_at,...parseCanonical(data,expected),
        ...(cached ? {block_cache:true} : {})};
      if (good.length && ['block_hash','transaction_index','timestamp'].some(k=>observation[k]!==good[0][k])) {
        throw new LookupError('source_disagreement','Canonical block providers disagree',502,attempts);
      }
      good.push(observation); attempts.push(observation);
      COOLDOWNS.delete(url);
      if (observation.finalized===true && !cached) {
        CANONICAL_BLOCKS.set(key,{at:Date.now(),checked_at,data});
        while (CANONICAL_BLOCKS.size>16) CANONICAL_BLOCKS.delete(CANONICAL_BLOCKS.keys().next().value);
      }
      if (good.length===2) break;
    } catch (e) {
      if (e.code==='source_disagreement') throw new LookupError(e.code,e.message,502,attempts);
      const error=String(e.message).slice(0,180), checked_at=new Date().toISOString();
      attempts.push({url,ok:false,error,checked_at});
      if (/429|capacity|timeout|aborted|fetch failed|quota|daily|limit exceeded|usage limit/i.test(error)) {
        COOLDOWNS.set(url,{at:Date.now(),duration:e.backoff_ms || 30000,error,checked_at});
      }
    }
  }
  if (!good.length) throw new LookupError('canonical_inclusion_unavailable','Canonical block membership could not be verified',502,attempts);
  const finalized=good.every(s=>s.finalized===true) ? true : good.some(s=>s.finalized===false) ? false : null;
  const head=good.map(s=>s.head).filter(n=>n!=null);
  const headSource=good.filter(s=>s.head!=null).sort((a,b)=>a.head-b.head)[0];
  return {...body,canonical:true,transaction_index:good[0].transaction_index,timestamp:good[0].timestamp,finalized,
    finalized_at_source_read:finalized===true ? Math.min(...good.map(s=>s.finalized_number)) : null,
    confirmations:head.length ? Math.min(...head)-body.block_number+1 : null,
    confirmations_as_of:headSource?.checked_at ?? null,
    provenance:{...body.provenance,finality:{version:PROOF_VERSION,chain,tx_hash:body.tx_hash,
      block_number:body.block_number,block_hash:body.block_hash,transaction_index:good[0].transaction_index,
      verification:good.length===2 ? 'two-rpc-canonical-membership' : 'single-rpc-canonical-membership',
      sources:good,attempts}}};
}
export function inclusionObservation(body, error, historical=false) {
  // A fetched transaction/receipt still establishes its observed inclusion.
  // A failed additional block read cannot establish current canonicality or
  // finality. Attribute the original observation and never cache it as finalized.
  const p=body.provenance;
  return {...body,canonical:null,finalized:null,finalized_at_source_read:null,confirmations:null,
    status_basis:'RPC inclusion observed at '+body.as_of+'; current canonicality and finality unverified',
    summary:`At source read ${body.as_of}, transaction ${body.tx_hash} on ${body.chain} was included in block ${body.block_number}. Execution status ${body.execution_status} refers to that receipt observation. Current canonical membership and finality could not be rechecked.`,
    served_at:new Date().toISOString(),provenance:{...p,
      ...(historical ? {cache:{storage:'Cloudflare KV',policy:'historical-observation-only',source_checked_at:body.as_of}} : {}),
      finality:{version:PROOF_VERSION,verification:'canonical-revalidation-unavailable',
        error:error.code || 'upstream_unavailable',attempts:error.evidence || [],sources:[]}}};
}
export async function render(chain, hash, s) {
  const c = NETWORKS[chain], tx = s.tx, r = s.receipt;
  const provenance = { verification: s.verified ? s.receipt_count === 2 ? "transaction-rpc-agreement-receipt-fields-checked-where-present" : "transaction-rpc-agreement" : "single-rpc-reading-cross-check-unavailable", transaction_sources:s.transaction_count || 2, receipt_sources:s.receipt_count, receipt_field_sources:s.receipt_field_sources || {}, cross_checked_transaction_fields:s.cross_checked_transaction_fields || [], sources: s.evidence, checked_at: new Date().toISOString() };
  if (chain==='optimism') provenance.lookup_policy='op-archive-receipts-v1';
  const common = { intent: "ONCHAIN_TX_LOOKUP_GENERAL", hash, tx_hash: hash, chain, chain_id: c.id, symbol: c.symbol, provenance, source: s.evidence.filter((x) => x.ok && (tx == null || x.transaction_available)).map((x) => x.url), as_of: provenance.checked_at };
  if (!tx) return { ...common, found: false, status: "not_found", block_number: null, from: null, to: null, value_eth: null, confidence: 0.95,
    summary: `Transaction ${hash} was not found by two independent RPC providers on ${chain}; this is not proof of absence on other chains.` };
  const block = integer(tx.blockNumber);
  // Byzantium activated on Ethereum at block 4,370,000 (ethereum.org/history).
  // Earlier receipts contain a state root, not an execution-status bit.
  const historical = chain === "ethereum" && block != null && block < 4370000;
  const execution = !r ? block == null ? "pending" : "unknown_receipt_unavailable" : historical || r.root != null ? "unknown_pre_byzantium" : r.status == null ? "unknown_missing_status" : integer(r.status) === 1 ? "success" : integer(r.status) === 0 ? "reverted" : "unknown";
  if (r?.status != null && ![0,1].includes(integer(r.status))) throw new LookupError("invalid_receipt_status", "RPC returned an unrecognized execution status");
  const status = block == null ? "pending" : execution === "reverted" ? "reverted" : "confirmed";
  const exact = units(tx.value), call = tx.input == null ? null : tx.input !== "0x";
  const out = { ...common, found: true, status, execution_status: execution, from: tx.from, to: tx.to ?? null,
    to_field_state:fieldState(tx,'to'), contract_creation_requested:fieldState(tx,'to')==='missing' ? null : tx.to===null,
    receipt_field_states:Object.fromEntries(RECEIPT_FIELDS.map(key=>[key,fieldState(r,key)])),
    value: Number(exact), value_eth: Number(exact), value_exact: exact, value_wei: BigInt(tx.value).toString(),
    value_semantics: "Transaction-requested native value; execution and Transfer events are reported separately, and reverted value is not an executed transfer.",
     nonce: integer(tx.type) === 126 ? integer(r?.depositNonce) : integer(tx.nonce), block_number: block, block_hash: tx.blockHash ?? null,
     transaction_index:integer(tx.transactionIndex), canonical:null, finalized:null,
     status_basis:block == null ? 'unmined RPC transaction' : execution === 'reverted' ? 'mined receipt status 0' : 'mined inclusion; execution outcome reported separately',
    confirmations: block != null && Number.isFinite(s.head) ? Math.max(0, s.head - block + 1) : null,
    contract_call: call, method_selector: call && tx.input.length >= 10 ? tx.input.slice(0,10) : null,
    input: tx.input ?? null, confidence: s.verified && s.receipt_count === 2 ? 0.98 : 0.9 };
  if (!r) {
    out.summary = block == null ? `Transaction ${hash} on ${chain} is pending; sender ${tx.from}, recipient ${tx.to === null ? "contract creation" : tx.to ?? "unknown"}, requested native value ${exact} ${c.symbol}. No mined block or completed transfer is asserted.`
      : `Block ${block} on ${chain}: transaction ${hash} is included, read from ${provenance.transaction_sources} RPC provider(s). Its receipt is unavailable, so execution success and effects are unknown.`;
    return out;
  }
  out.gas_used = integer(r.gasUsed);
  out.contract_created = r.contractAddress ?? null;
  const gasPriceHex = r.effectiveGasPrice ?? tx.gasPrice;
  const gasPrice = gasPriceHex == null ? null : BigInt(gasPriceHex);
  out.effective_gas_price_wei = gasPrice?.toString() ?? null;
  out.gas_price_gwei = gasPrice == null ? null : Number(units(gasPrice,9));
  const executionFee = gasPrice == null || r.gasUsed == null ? null : BigInt(r.gasUsed) * gasPrice;
  out.execution_fee_wei = executionFee?.toString() ?? null;
  out.l1_fee_wei = r.l1Fee == null ? null : BigInt(r.l1Fee).toString();
  out.blob_fee_wei = r.blobGasUsed == null || r.blobGasPrice == null ? null : (BigInt(r.blobGasUsed) * BigInt(r.blobGasPrice)).toString();
  const opStack = ["base","optimism","base-sepolia","unichain"].includes(chain), deposit = integer(tx.type) === 126;
   // Scroll also charges the actual receipt's L1 data fee. Its absence is not
   // zero. Preserve the existing OP-stack deposit exemption only on OP chains.
   const l1DataFeeChain = opStack || chain === "scroll";
   out.fee_complete = executionFee != null && (!l1DataFeeChain || (opStack && deposit) || r.l1Fee != null) && (integer(tx.type) !== 3 || out.blob_fee_wei != null);
  const knownFee = executionFee == null ? null : executionFee + BigInt(out.l1_fee_wei ?? "0") + BigInt(out.blob_fee_wei ?? "0");
  out.fee_wei = out.fee_complete ? knownFee.toString() : null;
  out.fee = out.fee_complete ? Number(units(knownFee)) : null;
  out.known_fee_components_wei = knownFee?.toString() ?? null;
  if (chain==='celo') {
    out.transaction_type=integer(tx.type);
    out.fee_currency=tx.feeCurrency?.toLowerCase() ?? null;
    out.fee_currency_basis='transaction feeCurrency; omitted or null means native CELO, not the zero address';
    out.effective_gas_price_raw=gasPrice?.toString() ?? null;
    out.execution_fee_raw=executionFee?.toString() ?? null;
    out.gateway_fee_raw=tx.gatewayFee==null ? null : BigInt(tx.gatewayFee).toString();
    // CIP-64 prices can refer to an adapter, not the underlying token's
    // smallest units. Preserve exact accounting components, never invent
    // token decimals, conversion rates or a native-CELO fee for them.
    // Legacy gateway charges and future nonzero L1 fees also make the old
    // simple native calculation insufficient; report an incomplete fee.
    const tokenFee=out.fee_currency!==null;
    const extraFee=tx.gatewayFee!=null && BigInt(tx.gatewayFee)!==0n;
    const nonzeroL1=r.l1Fee!=null && BigInt(r.l1Fee)!==0n;
    out.fee_semantics=tokenFee
      ? 'Gas-used times effective gas price is in feeCurrency accounting units; adapter conversion and final token debit are not established. Native CELO fee is not asserted.'
      : 'Receipt gas-used times effective gas price in native CELO smallest units; legacy gateway fees and nonzero extra charges are not silently included.';
    if (tokenFee || extraFee || nonzeroL1) {
      out.fee_complete=false;out.fee_wei=null;out.fee=null;
    }
    if (tokenFee) {
      out.effective_gas_price_wei=null;out.gas_price_gwei=null;
      out.execution_fee_wei=null;out.known_fee_components_wei=null;
      out.l1_fee_wei=null;out.blob_fee_wei=null;
    }
  }
  out.logs = Array.isArray(r.logs) ? r.logs : null;
  out.transfers = out.logs===null ? null : transfers(out.logs);
  out.token_transfers = out.transfers===null ? null : out.transfers.length;
  out.timestamp = null;
  const effect = execution === "reverted" ? "Execution reverted; requested native value is not an executed transfer."
    : execution === "unknown_pre_byzantium" ? "This transaction predates execution-status flags or has a state-root receipt; gateway success flags do not establish execution success."
    : out.contract_created ? `Contract created at ${out.contract_created}.`
    : call ? out.token_transfers==null ? 'Calldata is present; receipt logs are unavailable, so event counts are unknown.' : `Contract call with ${out.token_transfers} Transfer events; event amounts are raw integers without assumed decimals.`
    : call===null ? 'Transaction calldata is unavailable.' : "An empty-calldata transaction; recipient account code was not inspected.";
  out.summary = `Block ${block} on ${chain}: transaction ${hash} is ${status}. Sender ${tx.from}; recipient ${tx.to === null ? "contract creation" : tx.to ?? "unknown"}; transaction native value ${exact} ${c.symbol}. ${effect}`;
  out.readings = `block_number ${block}; status ${status}; tx_hash ${hash}; from ${tx.from}; to ${tx.to ?? "null"}; value_eth ${exact}; gas_used ${out.gas_used}; execution_status ${execution}.`;
  return out;
}
async function answer(chain, hash, snapshot, env, ctx) {
  let body = await render(chain,hash,snapshot);
  try {body=await canonical(chain,body);}
  catch (e) {
    if (e.code==='source_disagreement') throw e;
    body=inclusionObservation(body,e);
  }
  // Fresh canonical reads also have source-time confirmations. Keep that
  // observation distinct from later head refreshes on finalized-cache hits.
  body={...body,confirmations_at_source_read:body.confirmations};
  // Only finalized positive facts are memoized. Head-dependent confirmations
  // are not returned as current on a cache hit; original evidence times remain.
  if (isFinalizedObservation(body) && body.found && ["confirmed","reverted"].includes(body.status) &&
      !["unknown_receipt_unavailable","unknown_missing_status"].includes(body.execution_status) &&
      body.receipt_field_states.logs==='value' && body.to_field_state!=='missing' &&
      new TextEncoder().encode(JSON.stringify(body)).length <= 131072) {
    const key=chain+":"+hash;
    FINALIZED_CACHE.delete(key);
    FINALIZED_CACHE.set(key,{at:Date.now(),body});
    while (FINALIZED_CACHE.size>64) FINALIZED_CACHE.delete(FINALIZED_CACHE.keys().next().value);
    // Existing KV remains read-only. Finalized observations use bounded isolate memory;
    // a fresh answer must never spend the account's shared KV write quota.
  }
  return body;
}
// Cached finalized inclusion is immutable, but confirmations depend on a head
// read. Refresh only that field from the existing, previously verified sources;
// never turn the old cached count into a current observation.
function validateHead(data,chain,body) {
  if (!Array.isArray(data) || data.length!==2) throw new Error('Head read did not return two RPC results');
  const ids=new Map(data.map(row=>[row.id,row]));
  if (ids.size!==2) throw new Error('Head read has duplicate result ids');
  for (const row of data) if (row.error) throw new Error(row.error.message || 'Head read RPC error');
  if (integer(ids.get(1)?.result)!==NETWORKS[chain].id) throw new Error('Head read chain id mismatch');
  const header=ids.get(2)?.result, head=integer(header?.number);
  const checkpoint=Math.max(body.block_number,...body.provenance.finality.sources.map(s=>s.finalized_number));
  if (head==null || head<checkpoint || !/^0x[0-9a-f]{64}$/i.test(header?.hash || '')) throw new Error('Head read is behind finalized inclusion or malformed');
  return {head,block_hash:header.hash};
}
const recentHead=createRecentHeads(url=>rpcData(url,[
  {jsonrpc:'2.0',id:1,method:'eth_chainId',params:[]},
  {jsonrpc:'2.0',id:2,method:'eth_getBlockByNumber',params:['latest',false]}
],2000),validateHead);
export async function refreshCachedConfirmations(chain, body) {
  const observations=[];
  for (const url of [...new Set(body.source || [])]) {
    if (!NETWORKS[chain]?.rpcs.includes(url)) continue;
    const backoff=COOLDOWNS.get(url);
    if (backoff && Date.now()-backoff.at<backoff.duration) {
      observations.push({url,ok:false,skipped:'observed provider backoff'}); continue;
    }
    if (observations.length) await sleep(100);
    try {
      observations.push({url,ok:true,...await recentHead(chain,url,body)});
      COOLDOWNS.delete(url);
    } catch (e) {
      const error=String(e.message).slice(0,180), checked_at=new Date().toISOString();
      observations.push({url,ok:false,error,checked_at});
      if (/429|capacity|timeout|aborted|fetch failed|quota|daily|limit exceeded|usage limit/i.test(error)) {
        COOLDOWNS.set(url,{at:Date.now(),duration:e.backoff_ms || 30000,error,checked_at});
      }
    }
    if (observations.filter(s=>s.ok).length===2) break;
  }
  const good=observations.filter(s=>s.ok);
  const headSource=good.slice().sort((a,b)=>a.head-b.head)[0];
  return {...body,confirmations:good.length ? Math.min(...good.map(s=>s.head))-body.block_number+1 : null,
    confirmations_as_of:headSource?.checked_at ?? null,
    provenance:{...body.provenance,confirmations:{basis:'minimum of timestamped provider heads; cached heads are admitted only below five seconds of age; finalized inclusion remains attributed to its original reading',
      verification:good.length===2 ? 'two-independent-provider-heads' : good.length===1 ? 'single-provider-head' : 'head-unavailable',
      sources:observations}}};
}
async function cached(chain, hash, env) {
  const key=chain+":"+hash, hit=FINALIZED_CACHE.get(key);
  let entry=hit, storage="memory", migration=false;
  if (entry && Date.now()-entry.at>CACHE_TTL_MS) { FINALIZED_CACHE.delete(key); entry=null; }
  if (!entry && env?.HOLDERS) {
    try {
      entry=await env.HOLDERS.get(KV_PREFIX+key,{type:"json"}); storage="Cloudflare KV";
      if (!entry) {entry=await env.HOLDERS.get('tx-finalized-v1:'+key,{type:'json'});migration=!!entry;}
    } catch { entry=null; }
  }
  if (!entry) return null;
  let b=entry.body;
  if (!b || b.tx_hash!==hash || b.chain!==chain || b.chain_id!==NETWORKS[chain].id || b.finalized!==true || !b.found ||
      !["confirmed","reverted"].includes(b.status) || !Number.isSafeInteger(b.block_number) || b.block_number>b.finalized_at_source_read ||
      !Number.isFinite(entry.at) || entry.at>Date.now() || Date.now()-entry.at>604800000 || !Array.isArray(b.source) ||
      !b.source.length || !b.source.every((u)=>NETWORKS[chain].rpcs.includes(u))) return null;
  if (!hasCurrentCacheSchema(b)) return null;
  if (migration) {
    // The older body is evidence, not a finalized-cache hit. Check actual
    // canonical membership before admitting it under the new cache policy.
    try {b=await canonical(chain,b);}
    catch (e) {
      if (e.code==='source_disagreement') throw e;
      return inclusionObservation(b,e,true);
    }
    if (!isFinalizedObservation(b)) return {...b,confirmations:null,served_at:new Date().toISOString(),
      provenance:{...b.provenance,cache:{storage:'Cloudflare KV',policy:'revalidated-nonfinalized-observation',source_checked_at:b.as_of}}};
    b={...b,provenance:{...b.provenance,cache_migration:{from:'v1',canonical_revalidated:true,
      original_fact_checked_at:b.as_of}}};
    entry={at:entry.at,body:b}; // Do not extend the original seven-day lifetime.
    // Migration is an in-memory revalidation, never a persistent KV refresh.
  }
  if (!isFinalizedObservation(b) || !b.provenance.finality.sources.every(s=>NETWORKS[chain].rpcs.includes(s.url))) return null;
  // A historical single-source observation does not acquire corroboration
  // merely because another provider was added. Obtain fresh matching facts.
  // Attempts are bounded and suppressed for ten minutes; KV stays read-only.
  if (chain==='ethereum' && b.provenance?.transaction_sources===1) {
    const last=CACHE_UPGRADE_ATTEMPTS.get(key);
    if (last==null || Date.now()-last>=CACHE_TTL_MS) {
      CACHE_UPGRADE_ATTEMPTS.set(key,Date.now());
      while (CACHE_UPGRADE_ATTEMPTS.size>64) CACHE_UPGRADE_ATTEMPTS.delete(CACHE_UPGRADE_ATTEMPTS.keys().next().value);
      try {
        const fresh=await verified(chain,hash);
        if (fresh.verified===true && fresh.receipt_count===2) {
          const rendered=await render(chain,hash,fresh);
          for (const field of ['tx_hash','block_number','block_hash','transaction_index','from','to','value_wei','input','execution_status','gas_used','fee_wei']) {
            const comparable=value=>field==='input' ? String(value).toLowerCase() : normalize(value);
            if (b[field]!=null && rendered[field]!=null && comparable(b[field])!==comparable(rendered[field]))
              throw new LookupError('source_disagreement','Fresh independent observations disagree with finalized cache '+field,502,fresh.evidence);
          }
          const upgraded=await answer(chain,hash,fresh,env);
          return {...upgraded,served_at:new Date().toISOString(),provenance:{...upgraded.provenance,
            cache_upgrade:{from_storage:storage,previous_source_checked_at:b.as_of,
              previous_transaction_sources:1,basis:'fresh independent transaction and receipt agreement'}}};
        }
      } catch (e) {
        if (e.code==='source_disagreement') throw e;
        // Capacity failures leave the original independently attributed
        // observation intact, with its original timestamp and source count.
      }
    }
  }
  FINALIZED_CACHE.set(key,entry);
  while (FINALIZED_CACHE.size>64) FINALIZED_CACHE.delete(FINALIZED_CACHE.keys().next().value);
  const refreshed=await refreshCachedConfirmations(chain,b);
  return {...refreshed,confirmations_at_source_read:b.confirmations,served_at:new Date().toISOString(),
    provenance:{...refreshed.provenance,cache:{finalized:true,storage,age_seconds:(Date.now()-entry.at)/1000,source_checked_at:b.as_of}}};
}
export async function transaction(request, env, ctx) {
  const url = new URL(request.url), q = url.searchParams;
  let p = Object.fromEntries(q);
  if (request.method === "POST") {
    try { const body = await request.json(); p = { ...p, ...(body.params || body) }; }
    catch { return response({ error: { code:"invalid_json", message:"Expected JSON object" } },400); }
  } else if (request.method !== "GET") return response({ error:{code:"method_not_allowed",message:"Use GET or POST"} },405);
  let path;
  try { path = decodeURIComponent(url.pathname); }
  catch { return response({error:{code:"invalid_path",message:"Malformed path encoding"}},400); }
  const blob = String(p.query || p.question || p.q || p.prompt || "");
  const pathHash = path.startsWith("/tx/") ? path.slice(4) : "";
  const raw = (p.tx_hash ?? p.txHash ?? p.hash ?? p.tx ?? pathHash) || blob;
  const match = String(raw || "").match(/(?:^|[^a-zA-Z0-9])(0x[0-9a-fA-F]{64})(?![a-zA-Z0-9])/);
  if (!match) return response({ error:{code:"invalid_tx_hash",message:"Supply a complete 0x-prefixed 32-byte transaction hash"}, tx_hash:null },400);
  const hash = match[1].toLowerCase();
  const explicit = p.chain ?? p.chain_id ?? p.chainId ?? p.network;
  let chain = chainName(explicit);
  if (explicit != null && String(explicit).trim() !== "" && !chain) return response({error:{code:"unsupported_chain",message:"Unsupported chain; explicit chain is never silently replaced"},chain:explicit,tx_hash:hash,supported_chains:Object.keys(NETWORKS)},400);
  if (!chain && pathHash.includes("/")) chain = chainName(pathHash.split("/")[0]);
  if (!chain) {
    const names = [...Object.keys(NETWORKS),...Object.keys(ALIASES)].sort((a,b) => b.length-a.length);
    const name = names.find((k) => new RegExp(`(^|[^a-z0-9])${k.replace(/[- ]/g,"[-_ ]")}($|[^a-z0-9])`,"i").test(blob));
    if (name) chain = chainName(name);
  }
  try {
    if (chain) {
      const hit=await cached(chain,hash,env);
      if (hit) return response(hit);
      return response(await answer(chain,hash,await verified(chain,hash),env,ctx));
    }
    const failures = [], searched = [];
    for (const name of [...Object.keys(NETWORKS).filter(k=>!['bsc','avalanche','gnosis','scroll','linea','sonic','unichain','zksync','celo'].includes(k)),'bsc','avalanche','gnosis','scroll','linea','sonic','unichain','zksync','celo']) {
      if (searched.length || failures.length) await sleep(100);
      try {
        const s = await verified(name,hash); searched.push(name);
        if (s.tx) return response({ ...await answer(name,hash,s,env,ctx), chain_detection:"first observed RPC match with source coverage disclosed", searched_chains:searched });
      } catch (e) { failures.push({chain:name,code:e.code || "upstream_unavailable",evidence:e.evidence || []}); }
    }
    if (failures.length) throw new LookupError("incomplete_chain_search","No match found, but some chain providers were unavailable",502,failures);
    return response({ intent:"ONCHAIN_TX_LOOKUP_GENERAL",tx_hash:hash,hash,status:"not_found",found:false,block_number:null,searched_chains:searched,
      summary:`Transaction ${hash} was not found on the searched chains by independent RPC providers.`,as_of:new Date().toISOString() });
  } catch (e) {
    return response({ intent:"ONCHAIN_TX_LOOKUP_GENERAL", tx_hash:hash,hash,chain,found:null,status:null,block_number:null,
      error:{code:e.code || "upstream_unavailable",message:String(e.message).slice(0,240)},provenance:{sources:e.evidence || []},as_of:new Date().toISOString() },e.status || 502);
  }
}
export default {
  async fetch(request, env, ctx) {
    const path = new URL(request.url).pathname.replace(/\/+$/, "") || "/";
    if (path === "/tx" || path.startsWith("/tx/")) return transaction(request,env,ctx);
    return legacy.fetch(request, env, ctx);
  }
};
