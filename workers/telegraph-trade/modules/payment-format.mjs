// Copyright (c) 2026 zkasuran. Payment validation glue; MIT.
// IBANtools is Copyright Saša Jovanić, used under its MIT option (notice retained).
import {validateIBAN, countrySpecs, ValidationErrorsIBAN} from './ibantools.mjs';
import ruleText from './original/card_rules.json';
import sourceText from './format-sources.json';
const rules = JSON.parse(ruleText);
const evidence = JSON.parse(sourceText);
const keys = ['card','number','pan','bin','card_number','payment_method','method','question','query','q','text','iban'];

function luhn(digits) {
  let total = 0;
  for (let i=0;i<digits.length;i++) {
    let digit = Number(digits[digits.length-1-i]);
    if (i%2) { digit*=2; if (digit>9) digit-=9; }
    total+=digit;
  }
  return digits.length>0 && total%10===0;
}

function identify(digits) {
  let width=0, matched=[];
  for (const rule of rules) for (const pattern of rule.patterns) {
    const [low,high]=Array.isArray(pattern)?pattern:[pattern,pattern];
    const n=String(low).length;
    if (digits.length<n) continue;
    const head=Number(digits.slice(0,n));
    if (head<low || head>high) continue;
    if (n>width) { width=n; matched=[]; }
    if (n===width && !matched.includes(rule)) matched.push(rule);
  }
  return matched.length===1?matched[0]:null;
}

function base(kind, valid, summary, extra={}) {
  return {intent:'PAYMENT_METHOD_VERIFY_GENERAL', input_kind:kind, found:true,
    network:null, issuing_bank:null, issuing_country:null, card_type:null, valid,
    account_active:null, payment_authorized:null, processor_acceptance:null,
    summary, answer:summary, signal:summary, as_of:new Date().toISOString(), ...extra};
}

function ibanResult(value) {
  const asciiInput=/^[A-Za-z0-9 ]+$/.test(value);
  const iban=value.replace(/ /g,'').toUpperCase();
  const country=iban.slice(0,2);
  const spec=countrySpecs[country];
  const format=asciiInput && /^[A-Z]{2}[0-9]{2}[A-Z0-9]+$/.test(iban);
  // A stale/missing library country specification is unknown, not proof of an invalid account.
  const available=Boolean(spec?.chars && spec?.bban_regexp);
  const result=available && format ? validateIBAN(iban) : null;
  const valid=!format?false:!available?null:result.valid;
  const errors=!format?['MalformedIBAN']:!available?['CountrySpecificationUnavailable']:
    result.errorCodes.map(code=>ValidationErrorsIBAN[code]);
  const checksumValid=result? !result.errorCodes.some(code=>[
    ValidationErrorsIBAN.ChecksumNotNumber,ValidationErrorsIBAN.WrongIBANChecksum].includes(code)):null;
  const summary=(valid===true?'IBAN passes':valid===false?'IBAN fails':'IBAN validity is unknown under')+
    ' the pinned IBANtools 4.5.4 country-format and check-digit rules.'+
    (errors.length?' Checks: '+errors.join(', ')+'.':'')+
    ' These offline checks do not establish account existence, ownership, balance, SEPA eligibility or payment authorization.';
  return base('iban',valid,summary,{country_code:country, length:iban.length,
    length_valid:available?iban.length===spec.chars:null,
    format_valid:available && format?new RegExp(spec.bban_regexp).test(iban.slice(4)):format?null:false,
    checksum_valid:checksumValid, luhn_valid:null, check_digit_algorithm:'IBAN MOD-97-10',
    validation_errors:errors, masked_identifier:country+'**'+ '*'.repeat(Math.max(0,iban.length-8))+iban.slice(-4),
    normalization:['ASCII spaces removed','ASCII letters uppercased'],
    country_spec_available:available, registry_membership_in_pinned_library:spec?.IBANRegistry??null,
    national_checksum_checked:result && Boolean(spec.bban_validation_func),
    validation_scope:'Pinned library format, IBAN check digits, and supported national BBAN checks; not current SWIFT registry certification',
    sources:[evidence.iban.source_url], validation_evidence:evidence.iban});
}

export function paymentFormat(url) {
  const values=[...new Set(keys.flatMap(key=>url.searchParams.getAll(key)).map(v=>v.trim()).filter(Boolean))];
  if (values.length>1 && url.searchParams.has('iban')) return {answer:base('ambiguous',null,'Supply one payment identifier.',{found:false})};
  if (values.length!==1) return null; // existing worker owns ambiguous/missing-input handling
  const subject=values[0];
  if (subject.length>1000 || /[\x00-\x1f]/.test(subject)) return null;
  const explicitIban=url.searchParams.has('iban');
  const ibanTokens=[...subject.matchAll(/(?<![A-Za-z0-9])([A-Za-z]{2}[0-9][A-Za-z0-9][A-Za-z0-9]+)(?![A-Za-z0-9])/g)]
    .map(m=>m[1]);
  if (ibanTokens.length>1) return {answer:base('ambiguous',null,'Supply one payment identifier.',{found:false})};
  if (ibanTokens.length===1 && /\b\d{6,}\b/.test(subject.replace(ibanTokens[0],'')))
    return {answer:base('ambiguous',null,'Supply one payment identifier.',{found:false})};
  if (explicitIban || /^[A-Za-z]{2}[0-9][A-Za-z0-9][A-Za-z0-9 ]+$/.test(subject)) return {answer:ibanResult(subject)};
  if (ibanTokens.length===1) {
    // A second identifier is ambiguous, including a second card number beside an IBAN.
    if (/\b\d{6,}\b/.test(subject.replace(ibanTokens[0],''))) return {answer:base('ambiguous',null,'Supply one payment identifier.',{found:false})};
    return {answer:ibanResult(ibanTokens[0])};
  }
  if (/^\d{6,8}[ -]+\d{6,8}$/.test(subject)) return null;
  let digits;
  if (/^[0-9 -]+$/.test(subject)) {
    if (subject.split(/ +/).filter(token=>/^\d{12,}$/.test(token)).length>1)
      return {answer:base('ambiguous',null,'Supply one payment identifier.',{found:false})};
    digits=subject.replace(/[ -]/g,'');
  } else {
    const tokens=[...subject.matchAll(/(?<![A-Za-z0-9])([0-9][0-9 -]*[0-9])(?![A-Za-z0-9])/g)];
    if (tokens.length!==1) return null;
    digits=tokens[0][1].replace(/[ -]/g,'');
  }
  if (digits.length<=8) return null; // BIN cannot establish the full checksum
  if (digits.length<12) return null; // no sourced ABA checksum implementation
  const checksum=luhn(digits);
  const type=identify(digits);
  const lengthValid=type?type.lengths.includes(digits.length):null;
  const valid=digits.length>19 || !checksum || lengthValid===false ? false : type?true:null;
  const summary=(valid===true?'Card number passes':valid===false?'Card number fails':'Card validity is unknown under')+
    ' the published Braintree network-length rules and strict Luhn check.'+
    ' Luhn '+(checksum?'passes':'fails')+'; length '+digits.length+
    (type?' for '+type.name+' (allowed: '+type.lengths.join(', ')+').':'; network range is not identified.')+
    (type?.name==='UnionPay'?' Some processors accept UnionPay without Luhn; this Boolean reports the strict checksum check, not processor acceptance.':'')+
    ' Offline structural checks do not establish account status or payment authorization.';
  return {pan:digits, answer:base('pan',valid,summary,{luhn_valid:checksum, checksum_valid:checksum,
    length:digits.length,length_valid:lengthValid,structural_network:type?.name??null,
    validation_scope:'Published Braintree length rules with strict Luhn, including UnionPay',
    validation_evidence:evidence.card,sources:[evidence.card.source_url]})};
}

export function mergePaymentFormat(parsed, previous) {
  if (!parsed.pan) return parsed.answer;
  // Preserve published BIN metadata and test markers; replace the structural verdict and prose together.
  const answer={...previous,...parsed.answer};
  for (const key of ['network','scheme','issuing_bank','issuer','issuing_country','country','card_type',
    'bin_found','evidence','source_conflicts','is_test_number','attribution','license','license_url','bin','last4'])
    if (key in previous) answer[key]=previous[key];
  answer.sources=[...new Set([...(previous.sources||[]),...parsed.answer.sources])];
  if (answer.is_test_number) answer.summary+=' This number appears in the inherited published-test-number list; a test marker is not account verification.';
  answer.answer=answer.signal=answer.summary;
  return answer;
}
