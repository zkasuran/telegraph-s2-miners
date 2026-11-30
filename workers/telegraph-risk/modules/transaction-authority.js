// Factual issuer controls, bound to reviewed runtime/implementation fingerprints.
// Uses the existing bounded/paced RPC reader. No LLM, transaction, or KV writes.
import definitions from './transaction-authority-data.js';

const ZERO = '0x' + '0'.repeat(40);
const WORD = /^0x[0-9a-fA-F]{64}$/;
const memory = new Map();
const pending = new Map();
const sha = async value => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value.toLowerCase())))].map(b => b.toString(16).padStart(2, '0')).join('');
const addressWord = value => value.slice(2).toLowerCase().padStart(64, '0');

function conciseSummary(base, level, control) {
  if (!base.block_number) return base.summary;
  const verdict = level ? level[0] + level.slice(1).toLowerCase() + ' risk' : base.verdict;
  const tests = base.transfer_tests || [];
  const corroborated = tests.filter(test => test.corroborated);
  const adverse = corroborated.filter(test => ['reverted', 'returned_false'].includes(test.status));
  const quote = base.reference_quote;
  const quoteText = quote?.status === 'completed' ?
    `${quote.reference_amount_is_user_supplied ? 'supplied' : 'reference'} ${quote.reference_amount} ${quote.reference_quote_symbol} ${quote.trade_side} quote has ${quote.fee_inclusive_price_impact_percent}% fee-inclusive reserve-spot shortfall` : 'quote unavailable';
  const poolText = base.pool_weth_balance_eth !== null ? `${base.pool_weth_balance_eth} WETH in this pool` : 'pool balance unavailable';
  const token = base.token?.symbol || base.token?.address || 'the supplied token';
  return `${verdict} on this limited Ethereum mainnet/Uniswap V2 screen for ${token} at block ${base.block_number}: ${corroborated.length} of ${tests.length} sampled bidirectional transfers corroborated, ${adverse.length} failures; ${poolText}; ${quoteText}. Controls: ${control}; this is not overall transaction safety, a full audit or an executed swap, and amount-specific approvals, taxes, other pools/chains and buyer-specific sanctions remain outside this screen [https://eth.blockscout.com/address/${base.token.address}].`;
}

function decode(value, type) {
  if (!WORD.test(value || '')) throw new Error('Authority view returned malformed ABI data');
  if (type === 'address') {
    if (!/^0x0{24}/i.test(value)) throw new Error('Authority view returned a noncanonical address');
    return '0x' + value.slice(-40).toLowerCase();
  }
  if (type === 'bool') {
    if (![0n, 1n].includes(BigInt(value))) throw new Error('Authority view returned a noncanonical bool');
    return BigInt(value) === 1n;
  }
  return BigInt(value).toString();
}

async function inspect(base, definition, rpcBatch, deadline) {
  const token = base.token.address.toLowerCase(), block = '0x' + BigInt(base.block_number).toString(16);
  const sources = [], observations = [];
  const head = base.sources.find(source => Array.isArray(source.request) && source.request.some(item => item.method === 'eth_chainId'));
  const primary = head?.url;
  if (!primary) throw new Error('Pinned-block primary provider is missing');
  const endpoints = [primary, ...['https://rpc.mevblocker.io', 'https://ethereum-rpc.publicnode.com'].filter(url => url !== primary)];
  const calls = [
    {method: 'eth_chainId', params: []},
    {method: 'eth_getCode', params: [token, block]},
    ...Object.values(definition.fields).map(field => ({to: token, data: field.selector + (field.argument === 'pair' ? addressWord(base.pair) : '')})),
    ...(definition.implementation ? [
      {method: 'eth_getStorageAt', params: [token, definition.implementation.slot, block]},
      {method: 'eth_getStorageAt', params: [token, definition.admin_slot, block]},
      {method: 'eth_getCode', params: [definition.implementation.address, block]}
    ] : [])
  ];
  async function readProvider(endpoint) {
    const results = [];
    // The deployed RPC transport and its live-proven two-call bound are reused.
    for (let i = 0; i < calls.length; i += 2) {
      results.push(...await rpcBatch(calls.slice(i, i + 2), block, deadline, sources, endpoint));
    }
    if (results.some(item => item.error || typeof item.result !== 'string')) throw new Error('Authority RPC view is unavailable');
    if (BigInt(results[0].result) !== 1n) throw new Error('Authority provider is not Ethereum mainnet');
    if (await sha(results[1].result) !== definition.runtime_code_sha256) throw new Error('Token runtime differs from reviewed authority source; no current power assertion');
    if (definition.implementation) {
      const offset = 2 + Object.keys(definition.fields).length;
      if (decode(results[offset].result, 'address') !== definition.implementation.address ||
          await sha(results[offset + 2].result) !== definition.implementation.runtime_code_sha256) {
        throw new Error('Proxy implementation changed or its code does not match the reviewed source');
      }
    }
    return results;
  }
  const first = await readProvider(primary);
  let second, independentEndpoint, failure;
  for (const endpoint of endpoints.slice(1)) {
    try { second = await readProvider(endpoint); independentEndpoint = endpoint; break; }
    catch (error) {
      failure = error;
      // Disagreement and fingerprint/identity failures are evidence, not reasons
      // to shop for a provider that agrees with the desired answer.
      if (/differs|changed|not Ethereum/.test(String(error))) throw error;
      if (deadline - Date.now() < 2000) break;
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }
  if (!second) throw failure || new Error('Independent authority corroboration unavailable');
  if (first.some((item, i) => item.result.toLowerCase() !== second[i].result.toLowerCase())) throw new Error('Independent authority/code observations disagree');
  const values = {};
  Object.entries(definition.fields).forEach(([name, field], i) => {
    values[name] = decode(first[i + 2].result, field.type);
    observations.push({name, signature: field.signature, value: values[name],
      request: {method: 'eth_call', params: [calls[i + 2], block]},
      primary_response: first[i + 2], independent_response: second[i + 2]});
  });
  if (definition.implementation) {
    const offset = 2 + Object.keys(definition.fields).length;
    values.proxy_implementation = decode(first[offset].result, 'address');
    values.proxy_admin = decode(first[offset + 1].result, 'address');
  }
  const mutableTransferControls = definition.kind === 'usdt' ? values.owner !== ZERO :
    definition.kind === 'usdc' ? [values.owner, values.pauser, values.blacklister, values.proxy_admin].some(value => value !== ZERO) :
    definition.kind === 'pepe' ? values.owner !== ZERO : false;
  const activeRestriction = values.paused === true || values.pool_blacklisted === true;
  return {status: 'completed', token, block_number: base.block_number,
    runtime_code_sha256: definition.runtime_code_sha256, implementation: definition.implementation || null,
    runtime_and_views_independently_corroborated: true, providers: [primary, independentEndpoint],
    values, observations, powers: definition.powers, mutable_transfer_controls: mutableTransferControls,
    active_restriction: activeRestriction, source_kind: 'verified_contract_interface_and_public_rpc',
    sources: [definition.source, ...(definition.implementation_source ? [definition.implementation_source] : []), ...sources],
    limitations: ['Reviewed named entrypoints and live authority views, not a full source audit or proof of safety',
      'A nonzero authority address establishes a configured role, not proof of key access, malicious use or a future action',
      'No buyer address was supplied; pool blacklist status does not clear the buyer or other accounts']};
}

async function getAuthority(base, definition, rpcBatch, deadline) {
  const key = base.token.address.toLowerCase() + '/' + base.block_number + '/' + definition.runtime_code_sha256 +
    '/' + (definition.implementation?.address || 'direct') + '/' + (definition.implementation?.runtime_code_sha256 || 'direct');
  const hit = memory.get(key);
  if (hit && hit.until > Date.now()) return hit.value;
  if (pending.has(key)) return pending.get(key);
  const task = (async () => {
    const cache = globalThis.caches?.default;
    const cacheKey = new Request('https://telegraph-risk.margyn.workers.dev/_tx-authority/v1/' + key);
    if (cache) {
      try {
        const response = await cache.match(cacheKey);
        if (response) {
          const item = await response.json();
          if (Date.now() < item.until && item.value.status === 'completed' &&
              item.value.runtime_and_views_independently_corroborated &&
              item.value.block_number === base.block_number &&
              item.value.runtime_code_sha256 === definition.runtime_code_sha256) {
            if (memory.size >= 64) memory.clear();
            memory.set(key, item);
            return item.value;
          }
        }
      } catch { /* Loss of short-lived cache is a miss, never clean evidence. */ }
    }
    const value = await inspect(base, definition, rpcBatch, deadline);
    const item = {value, until: Date.now() + 60000};
    if (memory.size >= 64) memory.clear();
    memory.set(key, item);
    if (cache) {
      try {
        // Cloudflare Cache API; no KV binding or namespace is used.
        await cache.put(cacheKey, new Response(JSON.stringify(item), {
          headers: {'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60'}
        }));
      } catch { /* In-memory caching still serves the same pinned-block evidence. */ }
    }
    return value;
  })();
  pending.set(key, task);
  try { return await task; } finally { pending.delete(key); }
}

export async function addAuthorityEvidence(base, rpcBatch, deadline) {
  const token = base.token?.address?.toLowerCase(), definition = definitions[token];
  if (!definition || !base.block_number || !base.pair || base.status === 'abstained') {
    const summary = conciseSummary(base, base.risk_level, 'authority interface unreviewed, which does not imply absence of controls');
    return {...base, summary, answer: summary, token_authority: {status: 'unreviewed', reason: 'No reviewed runtime-bound authority interface is available; absence of coverage is not absence of controls'}};
  }
  let authority;
  try { authority = await getAuthority(base, definition, rpcBatch, deadline); }
  catch (error) {
    // Preserve the original narrow technical screen, with explicit non-coverage.
    const summary = conciseSummary(base, base.risk_level, 'current independent authority coverage unavailable or mismatched, not cleared');
    return {...base, summary, answer: summary, token_authority: {status: 'unavailable', reason: String(error).slice(0, 180)},
      not_checked: [...base.not_checked, 'Current token authority state: independent source unavailable or mismatched']};
  }
  const values = authority.values;
  const signals = [...base.signals, ...authority.powers.map(power => 'Reviewed token controls: ' + power)];
  for (const [name, value] of Object.entries(values)) signals.push(`Token authority ${name}: ${value}; pinned-block results agree on two independent providers`);
  const exposure = authority.mutable_transfer_controls;
  const level = base.risk_level === 'HIGH' || authority.active_restriction ? 'HIGH' : base.risk_level === 'LOW' && exposure ? 'MEDIUM' : base.risk_level;
  const verdict = level ? level[0] + level.slice(1).toLowerCase() + ' risk' : base.verdict;
  const reason = authority.active_restriction ? 'a live transfer pause or pool-blacklist restriction is independently confirmed' :
    exposure ? 'configured token authorities can change transfer restrictions or execution logic; this is control exposure, not an accusation of fraud' :
    definition.kind === 'pepe' && values.owner === ZERO ? 'owner() is the zero address, so the reviewed owner-only blacklist/rule setters have no normal-account caller; existing restrictions are not assumed absent' :
    'the reviewed authority interfaces and current views are disclosed below; absence of a named entrypoint is not a full security audit';
  const summary = conciseSummary(base, level, reason);
  return {...base, technical_risk_level: base.risk_level, risk_level: level, verdict, summary, answer: summary,
    risk_score: level === 'HIGH' ? 1 : level === 'MEDIUM' ? 0.5 : level === 'LOW' ? 0 : null,
    risk_score_method: 'Disclosed ordinal screen index, not a probability: HIGH/1 for original adverse transfer/liquidity/quote evidence or an independently confirmed pause/pool-blacklist; MEDIUM/0.5 when the complete original screen is LOW but runtime-bound reviewed authority views show configured mutable transfer controls; LOW/0 only for the original complete technical screen without those observed controls. Unknown interfaces are explicitly unreviewed and do not imply safety.',
    method: 'public_token_execution_and_authority_screen_v1', signals, token_authority: authority,
    assessment_scope: base.assessment_scope + '; reviewed named token-control interfaces with runtime/implementation-bound, same-block independent RPC corroboration',
    sources: [...base.sources, ...authority.sources]};
}
