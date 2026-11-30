// Deterministic public-specification checks. Request claims are never verified facts.
import data from './credit-model-data.js';
import { creditRuleEvidence } from './credit-rules.js';
import { creditBandEvidence } from './credit-bands.js';
import { creditProfileEvidence } from './credit-profile.js';
import { creditMortgageEvidence } from './credit-mortgage.js';
import { creditVerificationEvidence } from './credit-verification.js';

const creditWords = /\b(?:FICO|Vantage\s*Score|credit\s+scores?|borrower|bureau)\b/i;
const modelPattern = /\b(FICO|Vantage\s*Score)(?:\s+(Auto|Bankcard|base))?\s*(Score\s*)?((?:version|v)\s*)?(\d+(?:\.\d+)?(?:\s*T)?)?\b/gi;

function modelsIn(text) {
  const matches = [...text.matchAll(modelPattern)];
  return matches.map(m => {
    const family = /^FICO$/i.test(m[1]) ? 'FICO' : 'VantageScore';
    let type = m[2]?.toLowerCase() || (family === 'FICO' ? null : 'generic');
    if (!type && /\bbase\s*$/i.test(text.slice(Math.max(0,m.index-10),m.index))) type = 'base';
    // An unmarked three-digit value after the literal FICO "Score" word is
    // a claim, not a named version. Explicit version syntax stays a version.
    const claim = family === 'FICO' && type && m[3] && !m[4] && /^\d{3}(?:\.\d+)?$/.test(m[5] || '') ? m[5] : null;
    const span = claim ? m[0].slice(0, -claim.length - m[3].length) : m[0];
    const version = (!claim && m[5]?.replace(/\s/g,'').toUpperCase()) || null;
    let range = null, documented = false;
    if (family === 'FICO') {
      // Do not infer an industry's score type merely from a loan purpose.
      if (version && !type) type = 'base';
      documented = version ? (data.fico_versions[type] || []).includes(version) : type !== null;
      if (documented) range = data.ranges[type === 'base' ? 'fico_base' : 'fico_industry'];
    } else {
      documented = type === 'generic' && ['1','1.0','2','2.0','3','3.0','4','4.0'].includes(version);
      if (documented) range = data.ranges[Number(version) <= 2 ? 'vantage_legacy' : 'vantage_modern'];
    }
    return {family, type, version, range, documented, input_span: [m.index,m.index+span.length], input_text:span};
  });
}

function exactScoreToken(text, index, token) {
  const head=text.slice(0,index), tail=text.slice(index+token.length);
  // The decimal matcher may stop early or find the tail of an unsupported
  // number. Check its original boundaries before converting it to a value.
  if (/[\p{L}\p{N}\p{M}_.+−-]$/u.test(head) || /(?:\d,|[<>≤≥~≈]\s*=?)\s*$/.test(head)) return false;
  if (/^[\p{L}\p{N}\p{M}_]|^\.[\p{L}\p{N}_.]/u.test(tail)) return false;
  if (/^\s*(?:[+%<>≤≥~≈]|percent\b|USD\b|dollars\b|,\s*\d|[-–—/]\s*[+−-]?\d|to\s+[+−-]?\d|(?:or|and)\s+(?:[+−-]?\d|more\b|less\b|higher\b|lower\b|greater\b|fewer\b)|at\s+(?:least|most)\b)/i.test(tail)) return false;
  return Number.isFinite(Number(token));
}

function scoresIn(text, models) {
  // Mask model version tokens so 'Score 8' cannot become a claimed score of 8.
  const chars = text.split('');
  for (const m of models) for (let i=m.input_span[0]; i<m.input_span[1]; i++) chars[i]=' ';
  const masked = chars.join('');
  const numeric = '([+-]?\\d+(?:\\.\\d+)?)';
  const found=[];
  const add=(match, offset=0) => {
    const token=match[1];
    if (!exactScoreToken(text,offset+match.index+match[0].indexOf(token),token)) return false;
    found.push({value:Number(token),input_text:match[0].trim()});
    return true;
  };
  const patterns=[new RegExp('\\b(?:credit\\s+)?score\\s*(?:(?:of|is|was|equals|:|=)\\s*)?'+numeric,'gi'),
    new RegExp('\\b'+numeric+'\\s+(?:credit\\s+)?score\\b','gi')];
  for (const pattern of patterns) for (const m of masked.matchAll(pattern)) {
    if (!add(m)) return null;
  }
  for (const m of models) {
    const head=text.slice(0,m.input_span[0]);
    const preceding=head.match(/(?:^|\s)([+-]?\d+(?:\.\d+)?)\s*$/);
    if (preceding && /\d\s*(?:or|and|,|[-–—/]|to)\s*[+-]?\d+(?:\.\d+)?\s*$/i.test(head)) return null;
    if (preceding && !add(preceding)) return null;
    const tail=text.slice(m.input_span[1]);
    const direct=tail.match(/^\s*(?:of|is|was|equals|:|=)\s*([+-]?\d+(?:\.\d+)?)(?!\d)/i);
    if (direct && !add(direct,m.input_span[1])) return null;
  }
  const unique=[...new Map(found.map(s=>[s.value,s])).values()];
  return unique.length===1 ? unique[0] : null;
}

export function assessCreditModel(subject) {
  const text=subject.normalize('NFKC').replace(/[®™Θ]/g,'');
  const profile=creditProfileEvidence(text);
  const mortgage=creditMortgageEvidence(text);
  if (!creditWords.test(subject) && !profile) return null;
  const models=modelsIn(text);
  const unique=[...new Map(models.map(m=>[[m.family,m.type,m.version].join(':'),m])).values()];
  const verification=creditVerificationEvidence(text,unique);
  let verdict='Insufficient information', status='model_unknown', rangeCheck=null;
  let explanation='The scoring model and version are not unambiguously documented here; no universal credit-score range or borrower score is assumed.';
  const sources=[];
  let score=null, model=null;
  if (unique.length===1) {
    model=unique[0];
    sources.push(data.sources[model.family==='FICO'?'fico_versions':'experian_good']);
    if (model.family==='FICO') sources.push(data.sources.experian_good);
    if (model.documented && model.range) {
      const label=[model.family, model.type==='generic'||model.type==='base'?'':model.type, 'Score',model.version || '(version unspecified)'].filter(Boolean).join(' ').replace('VantageScore Score','VantageScore');
      const [low,high]=model.range;
      const spec=`${label} has a published ${low}-${high} score range.`;
      const hasRangeRequest=/\brange\b/i.test(text);
      score=hasRangeRequest?null:scoresIn(text,models);
      if (score && !/\b(?:not|never|no|less|more|above|below|between|least|most)\b/i.test(text)) {
        rangeCheck=score.value>=low && score.value<=high;
        verdict=rangeCheck?'Insufficient information':'Inconsistent';
        status=rangeCheck?'within_model_range_unverified':'outside_model_range';
        explanation=`The request-stated score ${score.value} is ${rangeCheck?'within':'outside'} that range; ${rangeCheck?'range compatibility does not establish that the score is genuine':'it cannot be a score on that stated scale'}. `+spec;
      } else {
        status='model_reference'; explanation=spec+' A range or model check cannot establish a particular consumer score.';
      }
      // Legacy scales have only the retained bureau source; disclose that limit.
      if (model.family==='VantageScore' && Number(model.version)<=2) explanation+=' This legacy range is documented by Experian; no independent second specification was retrieved.';
    } else explanation=`The requested ${model.family} model/type/version is not covered by the retained public specifications. That absence does not prove the model is nonexistent or the score is false; supply the issuer's specification.`;
  } else if (unique.length>1) {
    status='ambiguous_models';
    explanation='Multiple model/version references are present; no single score range is assigned or scores across models equated. Supply one exact model and a separately identified score.';
  }
  const rules=unique.length===1 ? creditRuleEvidence(text,model) : null;
  if (rules) {
    // Relevant sourced rules precede generic limits, so a factual answer is not
    // buried behind an unrelated range. The score-verification verdict is kept.
    explanation=rules.explanation+' '+explanation;
    if (rangeCheck===null) status='model_rule_reference';
    for (const source of rules.sources) {
      const index=sources.findIndex(existing=>existing.url===source.url);
      if (index<0) sources.push(source); else sources[index]=source;
    }
  }
  const uncertainScore=/\b(?:not|never|no|less|more|above|below|between|least|most)\b/i.test(text);
  const bandScore = unique.length===1 && !/\brange\b/i.test(text) && !uncertainScore
    ? (score || scoresIn(text,models)) : null;
  const bands=unique.length===1 ? creditBandEvidence(text,model,bandScore) : null;
  if (bands) {
    if (bands.evidence.classification && !score) score=bandScore;
    if (rangeCheck===null) status='model_band_reference';
    explanation=bands.explanation+' '+explanation;
    for (const source of bands.sources) {
      const index=sources.findIndex(existing=>existing.url===source.url);
      if (index<0) sources.push(source); else sources[index]=source;
    }
  }
  if (profile) {
    explanation=profile.explanation+' '+explanation;
    if (unique.length===0) status='public_profile_reference';
    for (const source of profile.sources) {
      const index=sources.findIndex(existing=>existing.url===source.url);
      if (index<0) sources.push(source); else sources[index]=source;
    }
  }
  if (mortgage) {
    explanation=mortgage.explanation+' '+explanation;
    status='public_mortgage_procedure_reference';
    for (const source of mortgage.sources) {
      const index=sources.findIndex(existing=>existing.url===source.url);
      if (index<0) sources.push(source); else sources[index]=source;
    }
  }
  if (verification) {
    // A public-rule question has a sourced answer even without a consumer file.
    // Retain any actual score-range consistency result for mixed claims.
    const referenceOnly=rangeCheck===null && !/\brange\b/i.test(text) && !rules && !bands && !profile && !mortgage;
    explanation=verification.explanation+(referenceOnly?'':' '+explanation);
    if (referenceOnly) {
      status='public_credit_verification_reference';
      sources.length=0;
    }
    for (const source of verification.sources) {
      const index=sources.findIndex(existing=>existing.url===source.url);
      if (index<0) sources.push(source); else sources[index]=source;
    }
  }
  const summary=(status==='public_credit_verification_reference'?'':`${verdict}. `)+`${explanation} This is a public model-specification consistency check, not a bureau confirmation; no borrower score or creditworthiness was verified.`;
  return {intent:'CREDIT_SCORE_VERIFY_GENERAL',subject,verdict,status,method:'public_credit_model_specification',
    summary,answer:summary,credit_score:null,credit_score_verified:false,credit_rating:null,
    claimed_score:score?.value ?? null,claimed_score_source:score?'unverified request text':null,
    score_model:model,model_range_consistent:rangeCheck,models_mentioned:unique,
    identity_record_found:false,...(rules ? {credit_rule_evidence:rules.evidence} : {}),
    ...(bands ? {credit_band_evidence:bands.evidence} : {}),
    ...(profile ? {credit_profile_evidence:profile.evidence} : {}),
    ...(mortgage ? {credit_mortgage_evidence:mortgage.evidence} : {}),
    ...(verification ? {credit_verification_evidence:verification.evidence} : {}),sources,as_of:new Date().toISOString()};
}
