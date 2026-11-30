// Presentation and request-scope checks over independently verified block facts.
// No price feed or averaged index is inferred from a single block.
export const NORMALIZATION_VERSION = '4.11.0';
const DIFF_ONE = 65535n << 208n;
const fail = code => { throw new Error(code); };
// Bitcoin Core bitcoinunits.cpp: BTC=100000000, mBTC=100000, uBTC=100 sats.
// Micro sign and Greek mu are normalized only as complete currency tokens.
export const currencyName = token => ({btc:'BTC', mbtc:'mBTC', ubtc:'uBTC',
  usd:'USD', dollar:'USD', dollars:'USD'})[token.toLowerCase()] || 'sats';
export const satsPerCurrency = currency => ({sats:1n, BTC:100000000n,
  mBTC:100000n, uBTC:100n})[currency];
const periodName = token => ({sec:'second',secs:'second',min:'minute',mins:'minute',
  hr:'hour',hrs:'hour',h:'hour',d:'day',wk:'week',wks:'week'})[token.toLowerCase()]
  || token.toLowerCase().replace(/s$/, '');

// Share bounded currency and grouping normalization with the quotation parser.
export function normalizedHashrateNotation(text) {
  const currency = text.replace(/(?<![\p{L}\p{N}_])[µμ]btc\b/giu, 'uBTC');
  const singular = currency.replace(/\b(giga|tera|peta|exa)hashes\b/gi,
    (_, prefix) => `${prefix}hash`);
  return singular.replace(/\(\s*(th|ph|eh|gh|terahash|petahash|exahash|gigahash)\s*(?:\/\s*(?:s|secs?|seconds?)\b|per\s+(?:secs?|seconds?)\b)\s*\)/gi,
    (_, scale) => `${scale}/s`);
}

export function requestScope(url) {
  const path = url.pathname.replace(/\/+$/, '');
  const questions = ['question', 'query', 'q'].flatMap(k => url.searchParams.getAll(k));
  if (path.startsWith('/hashprice/') && !/^#?\d+$/.test(decodeURIComponent(path.slice(11)))) {
    questions.push(decodeURIComponent(path.slice(11)));
  }
  // Excluded alternatives are not the requested denomination or sampling scope.
  // Excluding transaction fees selects the scheduled subsidy expectation; it is
  // not an exclusion of every instruction that follows the word "without".
  const text = normalizedHashrateNotation(questions.join('; '))
    .replace(/\b(?:excluding|without)\s+(?:the\s+)?transaction\s+fees\b/gi, 'subsidy-only')
    // A decimal point is not a sentence boundary: splitting an excluded numeric
    // quote there would revive its currency/denominator as an active request.
    .split(/[;!?]|(?<!\d)\.|\.(?!\d)|\bbut\b|\binstead\b/i)
    .map(s => s.replace(/\b(?:do\s+not|don't|not|without|avoid|rather\s+than)\b.*$/i, '')).join('; ');
  const subsidyOnly = /\b(?:block[- ]?)?subsidy[- ]only\b|\b(?:only\s+(?:the\s+)?(?:block\s+)?subsidy|(?:block\s+)?subsidy\s+alone)\b/i.test(text);
  if (subsidyOnly && /\b(?:full|total|entire)\s+(?:coinbase|block)\s+reward\b/i.test(text)) fail('conflicting_reward_basis');
  const singleBlock = /\b(?:single[- ]block|block[- ]level)\s+(?:gross\s+)?(?:expected\s+)?(?:hashprice|revenue|expectation)\b/i.test(text);
  const purpose = /\b(?:for|to\s+support|to\s+inform|as\s+(?:an?\s+)?(?:input|reference)\s+(?:for|to))\s+(?:(?:an?|the|our|my)\s+)?(?:fpps(?:\s+payout)?|(?:pool\s+)?payout)\s+(?:audit|reconciliation|accounting|comparison|analysis|report(?:ing)?|backtest)\b/gi;
  const samplingText = singleBlock ? text.replace(purpose, ' ') : text;
  const averaged = /\b(?:averag(?:e|ed|ing)|sma|rolling|lagging|fpps|payout)\b/i.test(samplingText)
    || /\b(?:last|past|trailing)\s+(?:\d+[- ]*(?:hours?|days?|weeks?)|24h|7d)\b/i.test(samplingText)
    || /\b(?:luxor|braiins|hashrate\s+index)\b/i.test(samplingText);
  const units = [];
  const pattern = /(?<![\p{L}\p{N}_])(sats?|satoshis?|mbtc|ubtc|btc|usd|dollars?)\s*(?:\/|per\s+)\s*(th|ph|eh|gh|terahash|petahash|exahash|gigahash)(?:\s*\/\s*(?:s|secs?|seconds?)\b|\s+per\s+(?:secs?|seconds?)\b)?\s*(?:\/|per\s+)\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?|wks?|d|h)\b/giu;
  for (const m of text.matchAll(pattern)) {
    const currency = currencyName(m[1]);
    const scale = ({terahash:'TH', petahash:'PH', exahash:'EH', gigahash:'GH'})[m[2].toLowerCase()] || m[2].toUpperCase();
    units.push({currency, scale, period:periodName(m[3])});
  }
  // Incidental fleet capacity does not select a unit: require one/1/each/per.
  const natural = /\b(?:one|1|each|per)\s+(th|ph|eh|gh|terahash|petahash|exahash|gigahash)(?:\s*\/\s*(?:s|secs?|seconds?)\b|\s+per\s+(?:secs?|seconds?)\b)/gi;
  const denominations = [...text.matchAll(natural)];
  if (denominations.length) {
    const remaining = text.replace(natural, ' ');
    const periods = [...remaining.matchAll(/(?:\b(?:per|each|a)\s+|\/\s*)(seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?|wks?|d|h)\b/gi)]
      .map(m => periodName(m[1]));
    for (const m of remaining.matchAll(/\b(hourly|daily|weekly)\b/gi)) {
      periods.push(({hourly:'hour', daily:'day', weekly:'week'})[m[1].toLowerCase()]);
    }
    const currencies = [...remaining.matchAll(/\b(?:in|how\s+many)\s+(sats?|satoshis?|mbtc|ubtc|btc|usd|dollars?)\b/gi)]
      .map(m => currencyName(m[1]));
    const distinctPeriods = [...new Set(periods)], distinctCurrencies = [...new Set(currencies)];
    if (distinctPeriods.length > 1 || distinctCurrencies.length > 1) fail('multiple_requested_units');
    if (distinctPeriods.length === 1) {
      const currency = distinctCurrencies[0] || units[0]?.currency || 'sats';
      for (const m of denominations) {
        const scale = ({terahash:'TH', petahash:'PH', exahash:'EH', gigahash:'GH'})[m[1].toLowerCase()] || m[1].toUpperCase();
        units.push({currency, scale, period:distinctPeriods[0]});
      }
    }
  }
  const unique = [...new Map(units.map(u => [JSON.stringify(u), u])).values()];
  if (unique.length > 1) fail('multiple_requested_units');
  const explicit = /\bin\s+(mbtc|ubtc|btc)\b/i.exec(text);
  const unit = unique[0] || {currency:explicit ? currencyName(explicit[1]) : 'sats', scale:'PH', period:'day'};
  if (subsidyOnly) unit.reward_basis = 'scheduled_subsidy';
  const usd = unit.currency === 'USD' || /\b(?:in\s+(?:usd|dollars?)|usd[- ](?:denominated|hashprice)|dollar[- ](?:denominated|hashprice))\b|\$/i.test(text);
  return {averaged, usd, unit};
}

function decimal(n, d, places) {
  const power = 10n ** BigInt(places), rounded = (n * power + d / 2n) / d;
  return `${rounded / power}.${(rounded % power).toString().padStart(places, '0')}`;
}

function explanatorySummary(answer, canonical) {
  return `At Bitcoin block ${answer.block_height}, the single-block gross expected hashprice was ${canonical} sats per PH/s per day. `
    + `The verified coinbase paid ${answer.block_reward_sats} satoshis. The scheduled subsidy maximum was ${answer.subsidy_sats} satoshis, `
    + `reported transaction fees were ${answer.fees_sats} satoshis, and ${answer.unclaimed_reward_sats} satoshis were unclaimed. `
    + `The block difficulty was ${answer.difficulty}, implying ${answer.hashrate_eh_s} EH/s at the conventional 600-second target interval. `
    + `Calculation: reward_sats * 86400 * 10^15 / (difficulty * 2^32), rounded half up to six decimal places without intermediate rounding. `
    + `The inputs are that block's own reward and difficulty, not a daily average, pool payout, or USD conversion. `
    + `Mempool block facts were independently checked against Blockstream canonical identity, serialized coinbase transaction and Merkle inclusion proof.`;
}

export function normalizedAnswer(answer, unit) {
  if (answer?.status !== 'ok') return answer;
  if (!Number.isSafeInteger(answer.block_reward_sats) || answer.block_reward_sats <= 0
      || !/^[a-f0-9]{64}$/.test(answer.target_hex || '')
      || answer.verification?.coinbase_serialized_txid_checked !== true
      || answer.verification?.coinbase_merkle_proof_checked !== true) fail('unverified_normalization_inputs');
  const target = BigInt('0x' + answer.target_hex);
  if (target <= 0n || target > DIFF_ONE) fail('invalid_normalization_target');
  const n = BigInt(answer.block_reward_sats) * 86400n * 10n ** 15n * target;
  const d = DIFF_ONE * 2n ** 32n;
  if (Number(decimal(n, d, 6)) !== answer.hashprice_sats_per_ph_day) fail('normalization_value_mismatch');
  const subsidyOnly = unit.reward_basis === 'scheduled_subsidy';
  if (subsidyOnly) {
    const halvings = Math.floor(answer.block_height / 210000);
    const expected = Number(halvings >= 64 ? 0n : 5000000000n >> BigInt(halvings));
    if (!Number.isSafeInteger(answer.subsidy_sats) || answer.subsidy_sats !== expected) fail('unverified_subsidy_inputs');
  }
  const conversion = (currency, scale, period, reward = answer.block_reward_sats) => {
    const seconds = ({second:1n, minute:60n, hour:3600n, day:86400n, week:604800n})[period];
    const hash = ({GH:10n ** 9n, TH:10n ** 12n, PH:10n ** 15n, EH:10n ** 18n})[scale];
    const factor = satsPerCurrency(currency);
    if (!seconds || !hash || !factor) fail('unsupported_requested_unit');
    const numerator = BigInt(reward) * 86400n * 10n ** 15n * target;
    return decimal(numerator * seconds * hash, d * 86400n * 10n ** 15n * factor, currency === 'sats' ? 12 : 18);
  };
  const converted = conversion(unit.currency, unit.scale, unit.period,
    subsidyOnly ? answer.subsidy_sats : answer.block_reward_sats);
  const result = {...answer, summary:explanatorySummary(answer, decimal(n, d, 6))};
  for (const currency of ['sats', 'BTC']) for (const scale of ['GH', 'TH', 'PH', 'EH']) {
    const key = `hashprice_${currency.toLowerCase()}_per_${scale.toLowerCase()}_day`;
    if (key !== 'hashprice_sats_per_ph_day') result[key] = Number(conversion(currency, scale, 'day'));
  }
  const label = `${unit.currency} per ${unit.scale}/s per ${unit.period}`;
  result.hashprice_unit = 'sats per PH/s per day';
  result.requested_hashprice = {value:Number(converted), value_decimal:converted, unit:label,
    rounding:'nearest, half up', computed_from:'verified block_reward_sats and target_hex'};
  if (subsidyOnly) {
    result.requested_hashprice.reward_basis = 'scheduled_subsidy';
    result.requested_hashprice.basis_reward_sats = answer.subsidy_sats;
    result.requested_hashprice.computed_from = 'consensus scheduled subsidy_sats and verified target_hex';
    result.requested_hashprice.basis_source = 'https://raw.githubusercontent.com/bitcoin/bitcoin/v28.0/src/validation.cpp';
    result.requested_hashprice.scope = 'Scheduled subsidy maximum, excluding transaction fees; not an attribution of the actual coinbase payment.';
    result.summary = `Bitcoin block ${answer.block_height}: scheduled subsidy-only expectation ${converted} ${label}, `
      + `using the ${answer.subsidy_sats}-satoshi subsidy maximum and excluding transaction fees. `
      + `This is not an attribution of the actual coinbase payment. The canonical hashprice_sats_per_ph_day field remains the actual gross coinbase expectation. ${result.summary}`;
  }
  if (unit.currency === 'mBTC' || unit.currency === 'uBTC') {
    result.requested_hashprice.satoshis_per_currency_unit = Number(satsPerCurrency(unit.currency));
    result.requested_hashprice.denomination_source = 'https://raw.githubusercontent.com/bitcoin/bitcoin/v28.0/src/qt/bitcoinunits.cpp';
  }
  result.sampling = {method:'single_block_gross_expected_revenue', block_count:1,
    block_height:answer.block_height, block_time:answer.block_time, observation_fetched_at:answer.fetched_at,
    verification_checked_at:answer.verification.checked_at,
    averaging_window:null, projection_seconds:86400, target_block_interval_seconds:600};
  result.normalization_version = NORMALIZATION_VERSION;
  if (!subsidyOnly && (unit.currency !== 'sats' || unit.scale !== 'PH' || unit.period !== 'day')) {
    result.summary = `Bitcoin block ${answer.block_height}: ${converted} ${label} (single-block gross expectation). ${result.summary}`;
  }
  return result;
}
