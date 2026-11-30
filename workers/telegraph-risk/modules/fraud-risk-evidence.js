// Public, read-only observations and a disclosed adverse-pattern policy. No model or KV.
import { assessTokenReferenceEvidence } from './transaction-evidence.js';
import { createRpcStartGate } from './transaction-pacing.js';

const CHAINS = {
  ethereum: {id: 1, urls: ['https://eth.drpc.org', 'https://ethereum-rpc.publicnode.com']},
  base: {id: 8453, urls: ['https://base.drpc.org', 'https://base-rpc.publicnode.com']},
  arbitrum: {id: 42161, urls: ['https://arbitrum.drpc.org', 'https://arbitrum-one-rpc.publicnode.com']},
  bsc: {id: 56, urls: ['https://bsc-dataseed.binance.org', 'https://bsc-rpc.publicnode.com']}
};
const IMPL_SLOT = '0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc';
const WORD = /^0x[0-9a-fA-F]{64}$/;
const HEX = /^0x(?:[0-9a-fA-F]{2})*$/;
const memory = new Map(), pending = new Map();
const paceRpc = createRpcStartGate({interval: 1100});
const digest = async value => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))].map(b => b.toString(16).padStart(2, '0')).join('');

function unsupportedChain(subject) {
  return /\bethereum[\s-]*(?:classic|pow|proof[\s-]*of[\s-]*work)\b|\b(?:ETC|ETHW|ethpow|goerli|holesky|hoodi|rinkeby|ropsten|kovan|devnet)\b/i.test(subject);
}

function target(subject) {
  if (unsupportedChain(subject)) return null;
  const addresses = [...new Set((subject.match(/\b0x[0-9a-fA-F]+\b/g) || []).map(a => a.toLowerCase()))];
  if (addresses.length !== 1 || !/^0x[0-9a-f]{40}$/.test(addresses[0])) return null;
  const chains = new Set((subject.match(/\b(?:ethereum|eth|base|arbitrum|arb|bsc|bnb|binance smart chain)\b/gi) || []).map(c => {
    c = c.toLowerCase();
    return ['eth', 'ethereum'].includes(c) ? 'ethereum' : ['arb', 'arbitrum'].includes(c) ? 'arbitrum' : ['bsc', 'bnb', 'binance smart chain'].includes(c) ? 'bsc' : c;
  }));
  if (chains.size !== 1 || /\b(?:sepolia|testnet|polygon|optimism|solana|avalanche|linea|scroll|gnosis|bitcoin|zksync)\b/i.test(subject)) return null;
  const chain = [...chains][0];
  return {chain, address: addresses[0], ...CHAINS[chain]};
}

function baseAnswer(subject, summary, sources = []) {
  return {intent: 'FRAUD_RISK_GENERAL', subject, risk_level: null, risk_score: null, confidence: null,
    verdict: 'Insufficient information', summary, answer: summary, signals: [], sources,
    status: 'abstained', method: 'public_fraud_evidence_v2',
    risk_score_method: 'No general fraud grade or calibrated probability is inferred from identity, list absence, liquidity or successful sample calls. Null is unknown, not LOW or zero.',
    as_of: new Date().toISOString()};
}

const GIFT_CARD_ADVISORY = 'https://www.ice.gov/hsi/news/operations-initiatives/tackling-gift-card-fraud';
function reportedGiftCardDemand(subject) {
  // HSI describes victim-assisted purchases paired with handing over the
  // redemption codes. Our HIGH grade is for that reported pattern only.
  const text = subject.normalize('NFKC').trim();
  if (text.length > 640 || /["“”‘’`<>;\r\n]/u.test(text) ||
      /\b(?:no|not|never|without|denied|declined|refused|warn\w*|avoid\w*|legitimate|unless|except|only|reimburse\w*|training|example|policy|or)\b/i.test(text)) return null;
  // One reported incident, one actor and two linked requests. Keep unrelated
  // mentions, quoted policy text and bare requests to buy cards out of this rule.
  const clauses = text.split(/\s*,?\s+(?:and(?:\s+then)?|then)\s+/iu);
  if (clauses.length !== 2) return null;
  const [payment, disclosure] = clauses;
  const demand = /^(?:(?:assess|rate|evaluate)(?: the)? fraud risk:\s*)?(?:(?:a|an|the)\s+)?(?:caller|seller|buyer|agent|representative|support agent|recruiter|someone)\s+(?:(?:asked|told|required|ordered)\s+(?:me|us|them|the (?:buyer|customer|recipient|victim|applicant))\s+to\s+(?:pay|make a payment)|(?:demanded|requested|required)\s+(?:an?\s+)?payment)\s+(?:by|using|via|with|in)\s+(?:prepaid\s+)?gift[ -]cards?$/iu;
  const share = /^(?:(?:asked|told|required|ordered)\s+(?:me|us|them|the (?:buyer|customer|recipient|victim|applicant))\s+to\s+)?(?:send|share|read out|disclose|provide)\s+(?:(?:me|us|them)\s+)?(?:the\s+)?(?:(?:gift[ -]card|redemption|claim|activation)\s+(?:codes?|pins?)|pins?)(?:\s+to\s+(?:the (?:caller|seller|buyer|agent|representative|recruiter)|them|him|her))?[.!?]?$/iu;
  if (!demand.test(payment) || !share.test(disclosure)) return null;
  const summary = 'HIGH fraud risk if the report is accurate: the payment demand uses gift cards and requires sharing their redemption credentials. HSI documents this warning pattern; no payment or actor was verified.';
  return {...baseAnswer(subject, summary, [{name:'U.S. Homeland Security Investigations', url:GIFT_CARD_ADVISORY,
    scope:'Victim-assisted gift-card fraud advisory; describes the mechanism, not this reported incident.'}]),
    risk_level:'HIGH', verdict:'High fraud risk', status:'assessed_reported_pattern',
    signals:['Reported demand for payment by gift card', 'Reported request to share gift-card redemption credentials'],
    assessment_scope:'Consumer-protection warning based on the supplied account; not a finding of fraud, identity verification or an investigation.',
    assessment_policy:'reported_gift_card_payment_and_redemption_request_v1',
    risk_score_method:'No calibrated probability is inferred. The HIGH grade describes the reported payment pattern only.'};
}

async function batchOnce(url, calls, deadline, sources) {
  // FIFO prevents different subjects arriving together from starting at once.
  // The existing gate also includes queued waits in the evidence deadline.
  await paceRpc(url, deadline);
  const remaining = deadline - Date.now();
  if (remaining <= 0) throw new Error('Public evidence deadline exceeded');
  const request = calls.map((call, index) => ({jsonrpc: '2.0', id: index + 1, ...call}));
  const response = await fetch(url, {method: 'POST', headers: {'Content-Type': 'application/json',
    'User-Agent': 'zkasuran-fraud-evidence/1.0 (bounded public read-only verification)'},
    body: JSON.stringify(request), signal: AbortSignal.timeout(Math.min(4500, remaining))});
  if (!response.ok) {
    const status = response.status;
    try { await response.body?.cancel(); } catch { /* Release the outgoing connection. */ }
    throw new Error(`Public upstream HTTP ${status}`);
  }
  const raw = await response.text();
  if (raw.length > 300000) throw new Error('Oversized public response');
  sources.push({url, request, fetched_at: new Date().toISOString(), body_sha256: await digest(raw),
    license: 'Public blockchain factual observations; read-only JSON-RPC',
    license_url: 'https://ethereum.org/en/developers/docs/apis/json-rpc/'});
  const data = JSON.parse(raw);
  if (!Array.isArray(data) || data.length !== calls.length || new Set(data.map(item => item.id)).size !== calls.length ||
      data.some(item => item.jsonrpc !== '2.0' || !request.some(r => r.id === item.id))) throw new Error('Incomplete or mismatched JSON-RPC batch');
  if (data.some(item => item.error)) throw new Error('RPC did not supply every requested observation');
  return request.map(r => data.find(item => item.id === r.id).result);
}

async function batch(url, calls, deadline, sources) {
  try { return await batchOnce(url, calls, deadline, sources); }
  catch (error) {
    sources.push({url, status: 'unavailable', fetched_at: new Date().toISOString(), error: String(error).slice(0, 160)});
    // One gentle same-provider retry, not an alternate-provider corroboration.
    if (!/HTTP 429/.test(String(error)) || deadline - Date.now() < 6500) throw error;
    await new Promise(resolve => setTimeout(resolve, 2200));
    return batchOnce(url, calls, deadline, sources);
  }
}

async function chainEvidence(subject, t) {
  const sources = [], issues = [], deadline = Date.now() + 14000;
  const facts = {chain: t.chain, chain_id: t.id, address: t.address};
  const urls = t.urls;
  try {
    const [id, block] = await batch(urls[0], [
      {method: 'eth_chainId', params: []}, {method: 'eth_blockNumber', params: []}
    ], deadline, sources);
    if (!/^0x[0-9a-f]+$/i.test(id || '') || Number(BigInt(id)) !== t.id || !/^0x[0-9a-f]+$/i.test(block || '')) throw new Error('Chain identity/block not verified');
    facts.block_number = BigInt(block).toString();
    const calls = [{method: 'eth_getCode', params: [t.address, block]},
      {method: 'eth_getStorageAt', params: [t.address, IMPL_SLOT, block]}];
    const [code, slot] = await batch(urls[0], calls, deadline, sources);
    if (!HEX.test(code || '') || !WORD.test(slot || '')) throw new Error('Malformed code or implementation slot');
    facts.runtime_code_sha256 = await digest(code.toLowerCase());
    facts.runtime_code_hash_encoding = 'SHA-256 of lowercase 0x-prefixed hex text';
    facts.runtime_code_bytes = (code.length - 2) / 2;
    facts.address_kind = code === '0x' ? 'no_deployed_code_at_block' : 'contract';
    facts.eip1967_implementation_slot = slot.toLowerCase();
    // Only the exact standard EIP-1167 runtime is recognized; no opcode heuristic.
    const clone = /^0x363d3d373d3d3d363d73([0-9a-f]{40})5af43d82803e903d91602b57fd5bf3$/i.exec(code);
    facts.eip1167_implementation = clone ? '0x' + clone[1].toLowerCase() : null;
    facts.eip1967_implementation = BigInt(slot) !== 0n && /^0x0{24}[0-9a-f]{40}$/i.test(slot) ? '0x' + slot.slice(-40).toLowerCase() : null;
    const [otherId] = await batch(urls[1], [{method: 'eth_chainId', params: []}], deadline, sources);
    if (!/^0x[0-9a-f]+$/i.test(otherId || '') || Number(BigInt(otherId)) !== t.id) throw new Error('Independent endpoint chain mismatch');
    const [otherCode, otherSlot] = await batch(urls[1], calls, deadline, sources);
    facts.independently_corroborated_code_and_slot = typeof otherCode === 'string' && typeof otherSlot === 'string' &&
      otherCode.toLowerCase() === code.toLowerCase() && otherSlot.toLowerCase() === slot.toLowerCase();
    if (!facts.independently_corroborated_code_and_slot) issues.push('Independent code/slot observations disagree');
  } catch (error) { issues.push(String(error).slice(0, 160)); }
  const implementation = facts.eip1167_implementation || facts.eip1967_implementation;
  const detail = facts.runtime_code_bytes !== undefined
    ? `${t.chain}:${t.address} has ${facts.runtime_code_bytes} bytes of deployed code at block ${facts.block_number}${implementation ? ` and points to implementation ${implementation} (${facts.eip1167_implementation ? 'EIP-1167 minimal proxy' : 'EIP-1967 slot'})` : ''}${facts.independently_corroborated_code_and_slot ? '; code and the implementation slot agree on two independently operated public RPC endpoints' : '; independent corroboration is incomplete'}`
    : `Public-chain observations for ${t.chain}:${t.address} are unavailable`;
  const summary = `${detail} [${urls.join('; ')}]. These identity/control observations do not establish a fraud grade, sellability, sanctions status or absence of fraud; ${issues.length ? 'some reads failed and are disclosed in issues' : 'token trading, control privileges and wallet history remain unassessed'}.`;
  return {...baseAnswer(subject, summary, sources), facts, issues,
    signals: facts.runtime_code_bytes !== undefined ? [detail] : [],
    status: issues.length ? 'partial' : 'evidence_only',
    rpc_pacing_method: 'FIFO per RPC endpoint with starts at least 1.1 seconds apart, including simultaneous subjects; batches at most two read-only calls; one 2.2-second 429 backoff/retry within the 14-second deadline',
    assessment_scope: 'Pinned-block address/code and standard proxy-pointer observations; not a fraud clearance'};
}

// This is our operational warning policy, not an externally supplied fraud label.
// Successful samples, low liquidity, identity and missing evidence never imply LOW.
export function restrictionAssessment(screen) {
  const tests = screen.transfer_tests || [];
  const pair = screen.pair, token = screen.token?.address;
  const address = /^0x[0-9a-f]{40}$/;
  const valid = test => {
    const first = test.rpc_response, second = test.independent_rpc_response;
    if (!test.corroborated || !first?.provider_endpoint || !second?.provider_endpoint ||
        first.provider_endpoint === second.provider_endpoint || test.status !== test.independent_status) return false;
    if (!address.test(test.holder || '') || !address.test(pair || '') || !address.test(token || '') ||
        test.call?.to !== token || !/^\d+$/.test(test.amount_base_units || '') ||
        !/^\d+$/.test(test.balance_base_units || '')) return false;
    const amount = BigInt(test.amount_base_units);
    if (amount <= 0n || amount > BigInt(test.balance_base_units)) return false;
    const from = test.direction === 'holder_to_pool' ? test.holder : pair;
    const to = test.direction === 'holder_to_pool' ? pair : test.holder;
    if (test.from !== from || test.to !== to || test.call.from !== from ||
        test.call.data !== '0xa9059cbb' + to.slice(2).padStart(64, '0') + amount.toString(16).padStart(64, '0')) return false;
    const outcome = response => response.result === '0x' ||
      WORD.test(response.result || '') && BigInt(response.result) === 1n ? 'success' :
      WORD.test(response.result || '') && BigInt(response.result) === 0n ? 'returned_false' :
      response.error && [3, -32000].includes(response.error.code) &&
        /execution reverted/i.test(response.error.message || '') &&
        !/out of gas|timeout|quota|rate limit/i.test(response.error.message || '') ? 'reverted' : 'unavailable';
    return outcome(first) === test.status && outcome(second) === test.status;
  };
  const asymmetric = tests.filter(sell => sell.direction === 'holder_to_pool' &&
    ['reverted', 'returned_false'].includes(sell.status) && valid(sell) && tests.some(buy =>
      buy.direction === 'pool_to_holder' && buy.holder === sell.holder &&
      buy.amount_base_units === sell.amount_base_units && buy.status === 'success' && valid(buy)));
  const holders = [...new Set(asymmetric.map(test => test.holder))];
  const high = holders.length >= 2 && /^\d+$/.test(screen.block_number || '');
  return {risk_level: high ? 'HIGH' : null, policy_id: 'corroborated_asymmetric_transfer_warning_v1',
    qualifying_holders: holders,
    definition: 'HIGH is an operational honeypot-warning grade only when two distinct currently funded holder-to-pool transfer samples fail while their equal-amount reverse samples succeed, with both directions agreeing on two independent RPC providers at one block. This identifies observed asymmetric restrictions, not criminal intent, all-user sellability or a calibrated probability. Otherwise unknown, never LOW.',
    standard_url: 'https://eips.ethereum.org/EIPS/eip-20'};
}

async function tokenEvidence(subject, t) {
  // A reference screen is explicitly not an invented user transaction/order.
  const screen = await assessTokenReferenceEvidence(t.address);
  const assessment = restrictionAssessment(screen);
  const failed = (screen.transfer_tests || []).filter(test => test.direction === 'holder_to_pool' &&
    test.corroborated && ['reverted', 'returned_false'].includes(test.status));
  const passed = (screen.transfer_tests || []).filter(test => test.status === 'success' && test.corroborated);
  const label = screen.token?.symbol || t.address;
  const transfer = failed.length ? `${failed.length} sell-direction holder-to-pool transfer calls failed on two public RPCs at the disclosed sample amounts`
    : passed.length ? `${passed.length} independently corroborated bidirectional holder/pool transfer calls succeeded at the disclosed sample amounts`
    : 'funded-holder transfer corroboration is unavailable';
  const detail = `${label} at Ethereum block ${screen.block_number || 'unavailable'}: ${transfer}${screen.pool_weth_balance_eth !== null && screen.pool_weth_balance_eth !== undefined ? `; its factory-discovered Uniswap V2 pool holds ${screen.pool_weth_balance_eth} WETH` : ''}`;
  const summary = assessment.risk_level
    ? `HIGH risk on the disclosed token-transfer restriction screen: ${detail}; equal-amount reverse calls succeeded for both qualifying holders [https://eth.blockscout.com/address/${t.address}; ${[...new Set((screen.transfer_tests || []).flatMap(test => [test.rpc_response?.provider_endpoint, test.independent_rpc_response?.provider_endpoint]).filter(Boolean))].join('; ')}]. This asymmetric behavior is a honeypot warning for the sampled holders at this block, not proof of fraudulent intent or a full router buy/sell simulation; overall fraud probability remains unknown.`
    : `${detail} [https://eth.blockscout.com/address/${t.address}; ${(screen.sources || []).find(source => source.request)?.url || CHAINS.ethereum.urls[0]}]. ${failed.length ? 'Restrictions were observed but the two-holder asymmetric-warning policy is not established' : 'Successful samples do not establish that all users can sell or that the token is free of fraud'}; the general fraud grade and probability remain unknown.`;
  return {...baseAnswer(subject, summary, screen.sources), risk_level: assessment.risk_level,
    verdict: assessment.risk_level ? 'High risk on the token-transfer restriction screen' : failed.length ? 'Observed transfer restrictions' : 'Insufficient information',
    assessment_policy: assessment,
    status: assessment.risk_level ? 'assessed_adverse_pattern' : screen.status === 'completed' ? 'evidence_only' : 'partial',
    signals: screen.signals || [], issues: screen.issues || [],
    token: screen.token, block_number: screen.block_number, pair: screen.pair,
    pool_weth_balance_wei: screen.pool_weth_balance_wei, pool_weth_balance_eth: screen.pool_weth_balance_eth,
    contract_source_verified: screen.contract_source_verified, transfer_tests: screen.transfer_tests,
    sampled_holder_count: screen.sampled_holder_count,
    transfer_sample_method: screen.transfer_sample_method, reference_quote: screen.reference_quote,
    assessment_scope: 'Honeypot-warning assessment from independently corroborated asymmetric ERC-20 transfer observations at one Ethereum block; liquidity and a reference quote are context, not a standalone fraud grade or an actual purchase',
    not_checked: screen.not_checked, as_of: screen.as_of};
}

async function load(subject) {
  const t = target(subject);
  if (t) return t.chain === 'ethereum' && /\b(?:erc[ -]?20|token)\b/i.test(subject)
    ? tokenEvidence(subject, t) : chainEvidence(subject, t);
  return baseAnswer(subject, 'Insufficient information. Supply one unambiguous Ethereum token or Ethereum/Base/Arbitrum/BSC address with its mainnet chain; other subjects are not assigned an invented fraud grade.');
}

export async function assessFraudRiskEvidence(subject) {
  if (!subject || subject.length > 8000) return baseAnswer(subject, 'Insufficient information. Supply one subject of up to 8000 characters.');
  const warning = reportedGiftCardDemand(subject);
  if (warning) return warning;
  // Validate before cache access so a formerly accepted conflicting chain can
  // never reuse Ethereum-mainnet evidence from the previous parser.
  if (unsupportedChain(subject)) return baseAnswer(subject, 'Insufficient information. The stated chain is not a supported mainnet; no Ethereum-mainnet evidence is substituted.');
  const key = await digest(subject); // Full subject, never a 400-character prefix.
  const hit = memory.get(key);
  if (hit && Date.now() < hit.until) return hit.body;
  if (pending.has(key)) return pending.get(key);
  const work = (async () => {
    const cache = globalThis.caches?.default;
    const cacheKey = new Request('https://telegraph-risk.margyn.workers.dev/_fraud-evidence/v3/' + key);
    if (cache) try {
      const response = await cache.match(cacheKey);
      if (response) {
        const item = await response.json();
        if (Date.now() < item.until) { memory.set(key, item); return item.body; }
      }
    } catch { /* Unavailable cache is a miss. */ }
    let body;
    try { body = await load(subject); }
    catch (error) { body = {...baseAnswer(subject, 'Insufficient information. Public evidence could not be retrieved; no clean or fraudulent verdict is inferred.'), issues: [String(error).slice(0, 160)]}; }
    const ttl = ['evidence_only', 'assessed_adverse_pattern'].includes(body.status) ? 60000 : 10000;
    const item = {body, until: Date.now() + ttl};
    if (memory.size >= 64) memory.clear();
    memory.set(key, item);
    if (cache) try {
      await cache.put(cacheKey, new Response(JSON.stringify(item), {headers: {'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${ttl / 1000}`}}));
    } catch { /* This is Cache API, never Workers KV. */ }
    return body;
  })();
  pending.set(key, work);
  try { return await work; } finally { pending.delete(key); }
}
