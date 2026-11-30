// Read-only ERC-20 evidence. Executed trades and beneficial ownership are not
// identifiable from Transfer events, so no wash-volume percentage is invented.
const TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const ZERO = '0x0000000000000000000000000000000000000000';
const PUBLIC = {
  ethereum: 'https://ethereum-rpc.publicnode.com', base: 'https://base-rpc.publicnode.com',
  arbitrum: 'https://arbitrum-one-rpc.publicnode.com', optimism: 'https://optimism-rpc.publicnode.com',
  polygon: 'https://polygon-bor-rpc.publicnode.com'
};
const HASH = /^0x[0-9a-f]{64}$/i;
const WORD = /^0x[0-9a-f]{64}$/i;
const QUANTITY = /^0x[0-9a-f]+$/i;

export function normalizeTransferLogs(logs, address, from, to, limit = 2500) {
  if (!Array.isArray(logs)) throw new Error('RPC did not return a log array');
  const unique = new Map();
  let invalid = 0, removed = 0, duplicates = 0;
  for (const log of logs) {
    if (log?.removed === true) { removed++; continue; }
    // Some real RPC/indexer responses pad unused topic slots with null.
    const topics = Array.isArray(log?.topics) ? [...log.topics] : [];
    while (topics.length && topics[topics.length - 1] == null) topics.pop();
    if (!log || topics.length !== 3 || topics[0]?.toLowerCase() !== TOPIC ||
        !topics.slice(1).every(t => WORD.test(t) && /^0x0{24}/i.test(t)) ||
        String(log.address).toLowerCase() !== address.toLowerCase() || !WORD.test(log.data) ||
        !HASH.test(log.blockHash) || !HASH.test(log.transactionHash) ||
        !QUANTITY.test(log.blockNumber) || !QUANTITY.test(log.logIndex) ||
        !QUANTITY.test(log.transactionIndex)) { invalid++; continue; }
    const block = Number(BigInt(log.blockNumber));
    if (!Number.isSafeInteger(block) || block < from || block > to) { invalid++; continue; }
    const normalized = {...log, address: address.toLowerCase(), topics: topics.map(t => t.toLowerCase()),
      data: log.data.toLowerCase(), blockHash: log.blockHash.toLowerCase(),
      transactionHash: log.transactionHash.toLowerCase(), blockNumber: '0x' + BigInt(log.blockNumber).toString(16),
      transactionIndex: '0x' + BigInt(log.transactionIndex).toString(16), logIndex: '0x' + BigInt(log.logIndex).toString(16)};
    const key = `${normalized.blockHash}:${normalized.transactionHash}:${normalized.logIndex}`;
    if (unique.has(key)) {
      const prior = unique.get(key);
      if (JSON.stringify([prior.address, prior.topics, prior.data, prior.blockNumber, prior.transactionIndex]) !==
          JSON.stringify([normalized.address, normalized.topics, normalized.data, normalized.blockNumber, normalized.transactionIndex])) {
        throw new Error('Conflicting payloads for one observed log identity');
      }
      duplicates++;
    } else unique.set(key, normalized);
  }
  const ordered = [...unique.values()].sort((a, b) =>
    Number(BigInt(a.blockNumber) - BigInt(b.blockNumber)) ||
    Number(BigInt(a.transactionIndex) - BigInt(b.transactionIndex)) ||
    Number(BigInt(a.logIndex) - BigInt(b.logIndex)));
  return {logs: ordered.slice(-limit), received: logs.length, eligible: ordered.length,
    duplicates, invalid, removed, omitted: Math.max(0, ordered.length - limit)};
}

export function transferMetrics(logs) {
  const directed = new Map(), senders = new Map(), parties = new Set();
  let total = 0n, self = 0, mintBurn = 0;
  for (const log of logs) {
    const from = '0x' + log.topics[1].slice(-40), to = '0x' + log.topics[2].slice(-40);
    const amount = BigInt(log.data);
    parties.add(from); parties.add(to); total += amount;
    if (from === to) self++;
    if (from === ZERO || to === ZERO) mintBurn++;
    const key = from + '>' + to;
    directed.set(key, (directed.get(key) || 0n) + amount);
    senders.set(from, (senders.get(from) || 0n) + amount);
  }
  let reciprocal = 0, roundTrip = 0n, top = 0n;
  for (const [key, amount] of directed) {
    const [from, to] = key.split('>');
    // Count each unordered pair once. Zero-address mint/burn is not a trade.
    if (from < to && from !== ZERO && to !== ZERO && directed.has(to + '>' + from)) {
      const back = directed.get(to + '>' + from);
      reciprocal++; roundTrip += 2n * (amount < back ? amount : back);
    }
  }
  for (const amount of senders.values()) if (amount > top) top = amount;
  const share = amount => total > 0n ? Number(amount * 10000n / total) / 100 : 0;
  const rt = share(roundTrip), concentration = share(top), selfShare = logs.length ? self / logs.length * 100 : 0;
  // Preserve the registered legacy heuristic as an explicitly uncalibrated
  // index, not as a probability, organic verdict, or measured wash percentage.
  const risk = Math.min(1, 0.5 * Math.min(1, rt / 40) + 0.3 * Math.min(1, concentration / 80) + 0.2 * Math.min(1, selfShare / 20));
  return {transfers: logs.length, unique_addresses: parties.size, reciprocal_pairs: reciprocal,
    self_transfers: self, mint_burn_transfers: mintBurn, round_trip_volume_share_percent: rt,
    top_sender_concentration_percent: concentration, risk_score: Math.round(risk * 10000) / 10000,
    risk_label: risk >= 0.6 ? 'HIGH' : risk >= 0.3 ? 'ELEVATED' : 'LOW',
    total_transfer_amount_raw: total.toString(), reciprocal_transfer_amount_raw: roundTrip.toString(),
    top_sender_amount_raw: top.toString()};
}

async function read(urls, method, params) {
  const errors = [];
  for (const url of urls) {
    try {
      const response = await fetch(url, {method: 'POST', headers: {'content-type': 'application/json',
        'User-Agent': 'zkasuran-wash-evidence/1.0 (public read-only RPC)'},
        body: JSON.stringify({jsonrpc: '2.0', id: 1, method, params}), signal: AbortSignal.timeout(6500)});
      if (!response.ok) {
        const detail = (await response.text()).slice(0, 150);
        throw new Error(`HTTP ${response.status}: ${detail}`);
      }
      const body = await response.json();
      if (body.error) throw new Error(body.error.message || 'RPC error');
      if (!Object.hasOwn(body, 'result') || body.result == null) throw new Error('RPC returned no result');
      return {value: body.result, url};
    } catch (error) { errors.push(`${url}: ${String(error.message).slice(0, 150)}`); }
  }
  throw new Error(`${method}: ${errors.join('; ')}`);
}

export function washChainText(text) {
  // A denomination modifier does not name the Base network. Limit the
  // exception to measurement phrasing so standalone and location labels stay intact.
  return text.replace(/\bbase(?=\s+(?:asset|token|currency)\b)/gi, (word, offset) =>
    /\b(?:by|per|in\s+units\s+of)\s+(?:the\s+)?$/i.test(text.slice(Math.max(0, offset - 32), offset)) ? ' ' : word);
}

export function washExplicitChain(q, resolveChain) {
  const identities = ['chain', 'network'].flatMap(key => q.getAll(key)).filter(Boolean).map(value => resolveChain(value));
  if (identities.some(chain => !chain)) throw new Error('Name a supported EVM chain');
  if (new Set(identities).size > 1) throw new Error('Conflicting chain selectors');
  return identities[0] || null;
}

export function washWindow(q) {
  const values = ['blocks', 'window'].flatMap(key => q.getAll(key));
  if (values.some(value => !/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 600)) {
    throw new Error('blocks must be an integer from 1 to 600');
  }
  const sizes = values.map(Number);
  if (new Set(sizes).size > 1) throw new Error('Conflicting block window selectors');
  return sizes[0] ?? 120;
}

export function createWashRoute(deps) {
  const memo = new Map();
  function inputs(path, q) {
    const subject = q.get('subject') || deps.rawFrom(path, q, '/washtrade', 'token', 'address', 'contract');
    if (!subject || /^\s*(\{.*\}|:?(token|subject|address|query|question))\s*$/i.test(subject)) throw new Error('Name one ERC-20 token and its EVM chain');
    const text = [subject, q.get('question'), q.get('query')].filter(Boolean).join(' ');
    const explicit = washExplicitChain(q, deps.resolveChain);
    const supported = Object.keys(PUBLIC);
    const chainText = washChainText(text);
    const mentions = supported.filter(c => new RegExp(`\\b${c}\\b`, 'i').test(chainText));
    if (/\b(solana|bitcoin|bsc|bnb|avalanche|sepolia)\b/i.test(text)) throw new Error('This route supports only Ethereum, Base, Arbitrum, Optimism and Polygon');
    if (mentions.length > 1) throw new Error('Name exactly one chain');
    const chain = explicit || deps.resolveChain(chainText) || (q.has('subject') ? null : 'ethereum');
    if (!supported.includes(chain)) throw new Error('Name a supported EVM chain');
    if (explicit && mentions.length && mentions[0] !== chain) throw new Error('Conflicting chain and subject');
    const addresses = [...new Set((text.match(/0x[0-9a-f]+/gi) || []).map(a => a.toLowerCase()))];
    if (addresses.some(a => !/^0x[0-9a-f]{40}$/.test(a)) || addresses.length > 1) throw new Error('Name exactly one full token address, not a transaction hash');
    const symbols = ['usdc', 'usdt', 'weth', 'dai'].filter(s => new RegExp(`\\b${s}\\b`, 'i').test(text));
    if (!addresses.length && symbols.length > 1) throw new Error('Name exactly one token');
    const token = deps.resolveToken(q.get('token') || q.get('address') || q.get('contract') || subject, chain);
    if (!token) throw new Error('The named token could not be resolved; no default token was substituted');
    if (addresses.length && addresses[0] !== token.address.toLowerCase()) throw new Error('Conflicting token and subject');
    return {subject, chain, token: {...token, address: token.address.toLowerCase()},
      requested: washWindow(q)};
  }

  async function evidence({chain, token, requested}) {
    const urls = [...new Set([...deps.CHAINS[chain].rpcs, PUBLIC[chain]])];
    const headRead = await read(urls, 'eth_blockNumber', []);
    if (!QUANTITY.test(headRead.value)) throw new Error('Invalid head block quantity');
    const head = Number(BigInt(headRead.value));
    if (!Number.isSafeInteger(head)) throw new Error('Invalid head block');
    let window = requested, logsRead, from;
    for (;;) {
      from = Math.max(0, head - window + 1);
      try {
        logsRead = await read(urls, 'eth_getLogs', [{address: token.address, topics: [TOPIC],
          fromBlock: '0x' + from.toString(16), toBlock: '0x' + head.toString(16)}]);
        break;
      } catch (error) {
        if (window <= 8 || !/HTTP 429|too many|range|response.*(size|large)|limit.*(log|result)|more than.*(log|result)/i.test(error.message)) throw error;
        // A bounded retry at a smaller range reduces request cost; do not
        // silently pretend it covered the full window or retry access denials.
        if (/HTTP 429/.test(error.message)) await new Promise(resolve => setTimeout(resolve, 1500));
        window = Math.max(8, Math.floor(window / 3));
      }
    }
    const normalized = normalizeTransferLogs(logsRead.value, token.address, from, head);
    const metrics = transferMetrics(normalized.logs);
    let symbol = token.symbol;
    if (!symbol) {
      try {
        const result = await read(urls, 'eth_call', [{to: token.address, data: '0x95d89b41'}, '0x' + head.toString(16)]);
        symbol = deps.decodeStringReturn(result.value);
      } catch { /* An unavailable symbol never changes the token or chain. */ }
    }
    const sym = symbol || token.address;
    const scope = normalized.omitted ? `a chronologically sorted tail of ${metrics.transfers} of ${normalized.eligible} unique Transfer events` : `${metrics.transfers} unique Transfer events`;
    const summary = `${sym} on ${deps.chainName(chain)}: ${scope} in inclusive blocks ${from}-${head}; ${metrics.reciprocal_pairs} reciprocal address pairs, ${metrics.self_transfers} self-transfers and ${metrics.round_trip_volume_share_percent}% reciprocal transfer-amount share. Wash trading is inconclusive: Transfer events do not identify executed trades or common beneficial ownership, so wash volume is not measured${window !== requested ? `; only ${window} of ${requested} requested blocks were read` : ''}.`;
    return {intent: 'WASH_TRADING_DETECTION_GENERAL', chain, chain_id: deps.CHAINS[chain].id,
      contract_address: token.address, symbol: sym, window_blocks: head - from + 1,
      requested_window_blocks: requested, from_block: from, head_block: head,
      ...metrics, verdict: 'inconclusive', wash_volume_pct: null, wash_volume_status: 'not_measured',
      verified: false, confidence: 0.9, confidence_basis: 'legacy uncalibrated evidence constant; not wash-verdict probability',
      risk_basis: 'legacy uncalibrated Transfer-pattern index; not a wash-volume percentage or proof of organic trading',
      signals: [{type: 'reciprocal_transfers', count: metrics.reciprocal_pairs, transfer_amount_share_percent: metrics.round_trip_volume_share_percent},
        {type: 'self_transfers', count: metrics.self_transfers}, {type: 'sender_concentration', transfer_amount_share_percent: metrics.top_sender_concentration_percent}],
      coverage: {received_logs: normalized.received, eligible_unique_logs: normalized.eligible,
        duplicate_logs_removed: normalized.duplicates, invalid_logs_excluded: normalized.invalid,
        removed_logs_excluded: normalized.removed, omitted_by_cap: normalized.omitted,
        complete_requested_range: window === requested && normalized.omitted === 0 && normalized.invalid === 0 && normalized.removed === 0,
        selection: normalized.omitted ? 'chronologically_sorted_tail' : 'all_valid_unique_events', block_boundaries: 'inclusive'},
      source: 'eth_getLogs Transfer events over public RPC', source_url: logsRead.url,
      source_filter: {address: token.address, topics: [TOPIC], fromBlock: '0x' + from.toString(16), toBlock: '0x' + head.toString(16)},
      summary, readings: summary, attribution: deps.CREDIT_VERIFY, as_of: new Date().toISOString()};
  }

  return async (path, q) => {
    let input;
    try { input = inputs(path, q); }
    catch (error) { return deps.json({intent: 'WASH_TRADING_DETECTION_GENERAL', subject: q.get('subject') || null,
      error: 'invalid_subject', summary: error.message, verified: false}, 422); }
    const key = `${input.chain}:${input.token.address}:${input.requested}`;
    try {
      const hit = memo.get(key);
      const body = hit && Date.now() - hit.at < 10000 ? hit.body : await evidence(input);
      if (!hit || body !== hit.body) {
        if (memo.size >= 128) memo.delete(memo.keys().next().value);
        memo.set(key, {at: Date.now(), body});
      }
      // Request identity is added after cache retrieval, never cached by token.
      return deps.json({...body, subject: input.subject}, 200, 10);
    } catch (error) {
      return deps.json({intent: 'WASH_TRADING_DETECTION_GENERAL', subject: input.subject,
        chain: input.chain, contract_address: input.token.address, verdict: 'inconclusive',
        wash_volume_pct: null, wash_volume_status: 'unavailable', verified: false,
        error: 'evidence_unavailable', summary: 'Public RPC evidence was unavailable; no wash-trading assessment was made.',
        detail: String(error.message).slice(0, 500)}, 502);
    }
  };
}
