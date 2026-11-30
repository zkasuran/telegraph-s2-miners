// Deterministic arithmetic over fetched Uniswap V2 state. No model or risk labels.
const WORD = /^0x[0-9a-fA-F]{64}$/;
export const ROUTER = '0x7a250d5630b4cf539739df2c5dacb4c659f2488d';
export const WETH = '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2';
export const USDC = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48';
const word = n => BigInt(n).toString(16).padStart(64, '0');
const addressWord = a => a.slice(2).toLowerCase().padStart(64, '0');
export function formatUnits(value, decimals) {
  const text = BigInt(value).toString().padStart(decimals + 1, '0');
  if (!decimals) return text;
  const fraction = text.slice(-decimals).replace(/0+$/, '');
  return text.slice(0, -decimals) + (fraction ? '.' + fraction : '');
}
export function referenceAmount(quote, decimals) {
  // Disclosed reference amounts, never guesses at the user's transaction size.
  return quote === WETH ? 10n ** BigInt(decimals) / 100n : 10n ** BigInt(decimals);
}
export function quoteCalls(token, quote, pair, amount) {
  return [
    {to: pair, data: '0x0902f1ac'},
    {to: pair, data: '0x0dfe1681'},
    {to: pair, data: '0xd21220a7'},
    {to: ROUTER, data: '0xd06ca61f' + word(amount) + word(64) + word(2) + addressWord(quote) + addressWord(token)}
  ];
}
export function interpretQuote(results, {token, quote, amount, quoteDecimals, tokenDecimals, block, side = 'buy', userSupplied = false, inputUnit}) {
  const [reserves, t0, t1, router] = results;
  if (!/^0x[0-9a-fA-F]{192}$/.test(reserves?.result || '') ||
      !WORD.test(t0?.result || '') || !WORD.test(t1?.result || '')) throw new Error('Recorded pool reserves or token identity unavailable');
  const token0 = '0x' + t0.result.slice(-40).toLowerCase();
  const token1 = '0x' + t1.result.slice(-40).toLowerCase();
  if (token0 === token1 || ![token0, token1].includes(token) || ![token0, token1].includes(quote)) throw new Error('Pool tokens do not match the factory-discovered path');
  const r0 = BigInt('0x' + reserves.result.slice(2, 66)), r1 = BigInt('0x' + reserves.result.slice(66, 130));
  const timestamp = BigInt('0x' + reserves.result.slice(130));
  if (r0 <= 0n || r1 <= 0n || r0 >= 2n ** 112n || r1 >= 2n ** 112n || timestamp >= 2n ** 32n) throw new Error('Pool reserves are empty or malformed');
  const reserveIn = token0 === quote ? r0 : r1, reserveOut = token0 === token ? r0 : r1;
  const raw = router?.result || '';
  if (!/^0x[0-9a-fA-F]{256}$/.test(raw) || BigInt('0x' + raw.slice(2,66)) !== 32n ||
      BigInt('0x' + raw.slice(66,130)) !== 2n || BigInt('0x' + raw.slice(130,194)) !== amount) throw new Error('Router quote unavailable or malformed');
  const output = BigInt('0x' + raw.slice(194));
  const calculated = amount * 997n * reserveOut / (reserveIn * 1000n + amount * 997n);
  if (output <= 0n || output !== calculated) throw new Error('Router output does not agree with recorded-reserve arithmetic');
  // Ratio against the reserve spot rate. Integer output includes the V2 0.3%
  // fee and output rounding. Not a tax measurement or executed swap simulation.
  const scale = 100000000n;
  const loss = (amount * reserveOut - output * reserveIn) * scale / (amount * reserveOut);
  if (loss < 0n || loss > scale) throw new Error('Invalid quote/spot ratio');
  const percent = formatUnits(loss, 6);
  return {status: 'completed', block_number: BigInt(block).toString(), router: ROUTER, path: [quote, token],
    token0, token1, reserve0_base_units: r0.toString(), reserve1_base_units: r1.toString(), reserve_timestamp: timestamp.toString(),
    reserve_in_base_units: reserveIn.toString(), reserve_out_base_units: reserveOut.toString(),
    reference_amount_base_units: amount.toString(), reference_amount: formatUnits(amount, quoteDecimals),
    reference_quote_symbol: inputUnit || (quote === WETH ? 'WETH' : quote === USDC ? 'USDC' : 'token'), reference_amount_is_user_supplied: userSupplied,
    trade_side: side, input_token: quote, output_token: token,
    output_base_units: output.toString(), output_amount: formatUnits(output, tokenDecimals),
    formula_output_base_units: calculated.toString(), router_formula_agree: true,
    fee_inclusive_price_impact_percent: percent, high_reference_impact: loss >= 1000000n,
    high_impact_threshold_percent: '1',
    method: 'Pinned-block getReserves and Router02.getAmountsOut, cross-checked using the published UniswapV2Library 997/1000 constant-product formula',
    amount_policy: `${userSupplied ? 'User-supplied' : 'Reference'} input amount; ${side} direction. A 1% fee-inclusive quote/spot shortfall flags this quote only.`,
    limitations: `Indicative quote, not execution: token taxes, router transferFrom, approvals, MEV and alternative pools are not simulated.${userSupplied ? '' : ' The actual user amount is unspecified.'}`,
    source_code: 'https://github.com/Uniswap/v2-periphery/blob/master/contracts/libraries/UniswapV2Library.sol'};
}
