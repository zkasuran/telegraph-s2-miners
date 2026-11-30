// Parse only explicit, unambiguous trade inputs. No inferred user amount.
const WETH = '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2';
const USDC = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48';

export function parseTrade(subject, token) {
  const actions = new Set((subject.match(/\b(?:buy|purchase|sell|swap)\b/gi) || []).map(a => a.toLowerCase() === 'purchase' ? 'buy' : a.toLowerCase()));
  if (actions.size !== 1 || actions.has('swap')) throw new Error('Specify one buy or sell; a swap without an input/output direction is ambiguous.');
  const side = [...actions][0];
  const quote = token === WETH ? USDC : WETH;
  const buy = [...subject.matchAll(/\b(?:for|spending|with)\s+(\d+(?:\.\d+)?)\s+(WETH|ETH|USDC)\b/gi)];
  const sell = [...subject.matchAll(/\bsell\s+(\d+(?:\.\d+)?)\s+(?:units?\s+of\s+)?(?:ERC[ -]?20\s+)?tokens?\b/gi)];
  if (buy.length + sell.length > 1 || (side === 'buy' && sell.length) || (side === 'sell' && buy.length)) throw new Error('Multiple amounts or an exact-output trade are not supported by this input-amount quote.');
  const match = side === 'buy' ? buy[0] : sell[0];
  // A bound or approximation is not the router's exact amountIn. Do not
  // replace it with either the boundary value or the no-amount reference.
  if (match && /^\s*[,\x28\x5b]?\s*(?:[+~≈]|(?:or\s+(?:less|more|higher|lower|fewer|greater)|at\s+(?:most|least)|maximum|minimum|max|min|approximately|approx|roughly)\b)/i.test(subject.slice(match.index + match[0].length))) {
    throw new Error('A bounded or approximate amount cannot be quoted as an exact input. Supply one exact amount.');
  }
  let remaining = match ? subject.replace(match[0], '') : subject;
  remaining = remaining.replace(/\b0x[0-9a-fA-F]+\b/g, '').replace(/\bERC[ -]?20\b/gi, '').replace(/\bUniswap\s+v?2\b/gi, 'Uniswap');
  if (/\b\d+(?:[.,]\d+)?\b/.test(remaining)) throw new Error('An amount was supplied in an unsupported or ambiguous form; use buy ... for <amount> WETH (USDC for WETH), or sell <amount> ERC-20 token ... .');
  if (buy[0]) {
    const unit = buy[0][2].toUpperCase();
    if ((quote === WETH && !['WETH', 'ETH'].includes(unit)) || (quote === USDC && unit !== 'USDC')) throw new Error('The input currency does not match the factory-discovered quote pool.');
  }
  const amountText = match ? match[1] : null;
  if (amountText && (!/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(amountText) || amountText.length > 80)) throw new Error('Trade amount is malformed or exceeds the supported precision.');
  const plan = {side, quote, amountText, userSupplied: !!match, inputUnit: side === 'sell' ? 'token' : (buy[0]?.[2].toUpperCase() || (quote === WETH ? 'WETH' : 'USDC'))};
  plan.cacheKey = `${token}/${side}/${amountText || 'reference'}/${plan.inputUnit}`;
  return plan;
}

export function tradeAmount(plan, inputDecimals) {
  if (!plan.userSupplied) return plan.side === 'sell' ? 10n ** BigInt(inputDecimals) : plan.quote === WETH ? 10n ** BigInt(inputDecimals) / 100n : 10n ** BigInt(inputDecimals);
  const [whole, fraction = ''] = plan.amountText.split('.');
  if (fraction.length > inputDecimals) throw new Error('Trade amount has more decimal places than the input token supports.');
  const amount = BigInt(whole) * 10n ** BigInt(inputDecimals) + BigInt(fraction.padEnd(inputDecimals, '0') || '0');
  if (amount <= 0n || amount >= 2n ** 256n) throw new Error('Trade amount must be positive and fit uint256.');
  return amount;
}
