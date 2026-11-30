// Exact arithmetic over fetched and cryptographically checked public facts.
// Quote comparisons are conditional on the explicitly stated rounding rule.
import { normalizedHashrateNotation, currencyName, satsPerCurrency } from './normalization.mjs';
export const AUDIT_VERSION = '6.10.1';
const DIFF_ONE = 65535n << 208n;
const fail = code => { throw new Error(code); };
const periodName = token => ({sec:'second',secs:'second',min:'minute',mins:'minute',
  hr:'hour',hrs:'hour',h:'hour',d:'day',wk:'week',wks:'week'})[token.toLowerCase()]
  || token.toLowerCase().replace(/s$/, '');
const gcd = (a,b) => { while(b) [a,b]=[b,a%b]; return a; };
const fraction = (n,d) => { const g=gcd(n<0n?-n:n,d);return {numerator:String(n/g),denominator:String(d/g)}; };

export function rounded(n,d,places,mode='half_up') {
  if(d<=0n||!Number.isInteger(places)||places<0||places>18)fail('invalid_decimal_rounding');
  const sign=n<0n?'-':'';if(n<0n)n=-n;
  const power=10n**BigInt(places),scaled=n*power,q=scaled/d,r=scaled%d;
  let v=q;
  if(mode==='half_up')v+=2n*r>=d?1n:0n;
  else if(mode==='half_even')v+=2n*r>d||(2n*r===d&&q%2n===1n)?1n:0n;
  else if(mode==='half_down')v+=2n*r>d?1n:0n;
  else if(mode==='away_zero')v+=r?1n:0n;
  else if(mode!=='toward_zero')fail('unsupported_quote_rounding');
  return sign+String(v/power)+(places?'.'+String(v%power).padStart(places,'0'):'');
}

const roundingDescription = mode => ({half_up:'nearest, half up',half_even:'nearest, half even',
  half_down:'nearest, half down',away_zero:'away from zero',toward_zero:'toward zero'})[mode]+'; no intermediate rounding';
const roundingVerb = mode => ({half_up:'rounded half up',half_even:'rounded half even',
  half_down:'rounded half down',away_zero:'rounded away from zero',toward_zero:'truncated toward zero'})[mode];

// Publisher precision and rounding are distinct. Only explicit supported rules
// select a quotation comparison; the canonical contract remains six-place half up.
function quotationRounding(text,places) {
  const modes=[];
   const rule=/\b(?:truncat(?:e|ed|ing|ion)|round(?:ed|ing)?\s+(?:down|towards?\s+zero|up|away\s+from\s+zero)|(?:round(?:ed|ing)?\s+)?half[- ](?:up|even|down|odd)|banker'?s?\s+rounding)\b/gi;
  for(const m of text.matchAll(rule)) {
    const prefix=text.slice(0,m.index);
    if(/\b(?:not|rather\s+than|without|avoid|(?:do\s+not|don't)\s+(?:use|using))\s*$/i.test(prefix))continue;
    if(/half[- ]odd/i.test(m[0]))fail('unsupported_quote_rounding');
    modes.push(/half[- ]even|banker/i.test(m[0])?'half_even':/half[- ]down/i.test(m[0])?'half_down':
      /half[- ]up/i.test(m[0])?'half_up':/\b(?:up|away\s+from\s+zero)$/i.test(m[0])?'away_zero':'toward_zero');
    const suffix=text.slice(m.index+m[0].length);
    const precision=/^\s*(?:,\s*)?(?:to|using)\s+(\d+)\s+decimal\s+places?\b/i.exec(suffix);
    if(precision&&Number(precision[1])!==places)fail('quote_precision_mismatch');
  }
  if(new Set(modes).size>1)fail('conflicting_quote_rounding');
  return modes[0]||'half_up';
}

export function quotedClaim(url) {
  const texts=['question','query','q'].flatMap(k=>url.searchParams.getAll(k));
  if(url.pathname.startsWith('/hashprice/'))texts.push(decodeURIComponent(url.pathname.slice(11)));
  const quotes=[];
  const pattern=/(?<![\w.,])([+-]?(?:\d[\d,.]*|\.\d+)(?:e[+-]?\d+)?)\s*(sats?|satoshis?|mbtc|ubtc|btc)\s*(?:\/|per\s+)\s*(th|ph|eh|gh|terahash|petahash|exahash|gigahash)(?:\s*\/\s*(?:s|secs?|seconds?)\b|\s+per\s+(?:secs?|seconds?)\b)?\s*(?:\/|per\s+)\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?|wks?|d|h)\b/gi;
  for(const raw of texts) {
    const text=normalizedHashrateNotation(raw);
    for(const m of text.matchAll(pattern)) {
      const prefix=text.slice(0,m.index);
      // An explicit exclusion applies before or after the active quotation.
      // Its position must not convert a one-claim request into two claims.
      if(/\b(?:(?:not|rather\s+than|without|avoid)(?:\s+(?:comparing|checking|using))?|(?:do\s+not|don't)\s+(?:compare|check|use|verify))\s*$/i.test(prefix))continue;
      if(!/^(?:0|[1-9]\d*|[1-9]\d{0,2}(?:,\d{3})+)(?:\.\d{1,18})?$/.test(m[1]) || m[1].length>48)fail('unsupported_quote_number');
      const value=m[1].replaceAll(',',''),places=value.includes('.')?value.split('.')[1].length:0;
      const currency=currencyName(m[2]);
      const scale=({terahash:'TH',petahash:'PH',exahash:'EH',gigahash:'GH'})[m[3].toLowerCase()]||m[3].toUpperCase();
      quotes.push({value_decimal:value,decimal_places:places,currency,scale,period:periodName(m[4]),rounding_mode:quotationRounding(text,places)});
    }
  }
  if(quotes.length>1)fail('multiple_quoted_values');
  return quotes[0]||null;
}

export function auditedAnswer(answer,quote=null) {
  if(answer?.status!=='ok')return answer;
  if(!Number.isSafeInteger(answer.block_reward_sats)||answer.block_reward_sats<=0||
     !/^[a-f0-9]{64}$/.test(answer.target_hex||'')||
     answer.verification?.difficulty_from_bits!==true||
     answer.verification?.coinbase_serialized_txid_checked!==true||
     answer.verification?.coinbase_merkle_proof_checked!==true)fail('unverified_calculation_inputs');
  const target=BigInt('0x'+answer.target_hex);
  if(target<=0n||target>DIFF_ONE)fail('invalid_calculation_target');
  const n=BigInt(answer.block_reward_sats)*86400n*10n**15n*target,d=DIFF_ONE*2n**32n;
  const canonical=rounded(n,d,6);
  if(Number(canonical)!==answer.hashprice_sats_per_ph_day)fail('calculation_value_mismatch');
  const result={...answer,calculation_audit:{version:AUDIT_VERSION,
    difficulty_convention:'bdiff = (65535 * 2^208) / target',
    expected_hashes_convention:'difficulty * 2^32 (conventional approximation)',
    value_rational: fraction(n,d),canonical_value_decimal:canonical,
    canonical_decimal_places:6,rounding:'nearest, half up; no intermediate rounding',
    averaging:'single block; projection 86400 seconds, not an elapsed observation window'}};
  if(quote) {
    const subsidyOnly=result.requested_hashprice?.reward_basis==='scheduled_subsidy';
    let basisN=n;
    if(subsidyOnly) {
      const halvings=Math.floor(answer.block_height/210000);
      const expected=Number(halvings>=64?0n:5000000000n>>BigInt(halvings));
      if(!Number.isSafeInteger(answer.subsidy_sats)||answer.subsidy_sats!==expected)fail('unverified_subsidy_inputs');
      basisN=BigInt(answer.subsidy_sats)*86400n*10n**15n*target;
    }
    const seconds=({second:1n,minute:60n,hour:3600n,day:86400n,week:604800n})[quote.period];
    const hashes=({GH:10n**9n,TH:10n**12n,PH:10n**15n,EH:10n**18n})[quote.scale];
    const factor=satsPerCurrency(quote.currency);
    if(!seconds||!hashes||!factor)fail('unsupported_quote_unit');
    const qn=basisN*seconds*hashes,qd=d*86400n*10n**15n*factor;
    const power=10n**BigInt(quote.decimal_places),amount=BigInt(quote.value_decimal.replace('.',''));
    const mode=quote.rounding_mode||'half_up';
    const reference=rounded(qn,qd,quote.decimal_places,mode),difference=amount*qd-qn*power;
    const match=reference===quote.value_decimal;
    result.claim_verification={quoted_value_decimal:quote.value_decimal,
      unit:`${quote.currency} per ${quote.scale}/s per ${quote.period}`,
      reference_value_decimal:reference,quoted_decimal_places:quote.decimal_places,
      comparison:match?'matches_at_quoted_precision':'does_not_match_at_quoted_precision',
      matches_when_reference_rounded:match,rounding:roundingDescription(mode),
      signed_error_decimal:rounded(difference,power*qd,18),
      signed_relative_error_bps_decimal:qn===0n?null:rounded(difference*10000n,power*qn,12),
      scope:subsidyOnly?'Single-block scheduled subsidy maximum excluding transaction fees; not actual coinbase-payment attribution.':'Single-block conventional gross expectation only; publisher rounding/index methodology is not inferred.'};
    if(subsidyOnly)result.claim_verification.reward_basis='scheduled_subsidy';
    result.summary=`Quoted ${quote.value_decimal} ${result.claim_verification.unit} ${match?'matches':'does not match'} the verified single-block ${subsidyOnly?'scheduled subsidy-only ':''}expectation when ${roundingVerb(mode)} to ${quote.decimal_places} decimals (reference ${reference}). ${answer.summary}`;
  }
  return result;
}
