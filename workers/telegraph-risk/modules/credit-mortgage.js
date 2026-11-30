// Public Fannie Mae procedure checks, never bureau authentication or underwriting.
import data from './credit-mortgage-data.js';

function readScores(text) {
  const clauses = [...text.matchAll(/\bscores\s*[:=]\s*([^;?!\n]+)/gi)];
  if (!clauses.length) return {borrowers: null, reason: 'No complete borrower-specific score lists were supplied.'};
  const borrowers = [], labels = new Set();
  for (const c of clauses) {
    const raw = c[1].split(/\.(?!\d)/)[0].trim();
    if (!/^\d+(?:\s*,\s*\d+){1,2}$/.test(raw)) {
      return {borrowers: null, reason: 'Use exactly two or three integer scores per borrower; fractional, missing, alternative or malformed score lists are not rounded or completed.'};
    }
    const scores = raw.split(',').map(s => Number(s.trim()));
    if (scores.some(s => !Number.isSafeInteger(s) || s <= 0)) return {borrowers:null, reason:'A score list contains an invalid numeric input.'};
    const label = text.slice(Math.max(0, c.index - 60), c.index).match(/\bborrower\s+(\d+|[a-z])\s*(?:has\s*)?$/i)?.[1]?.toLowerCase();
    if (label && labels.has(label)) return {borrowers:null, reason:'A borrower has more than one score list; resolve the conflicting inputs.'};
    if (label) labels.add(label);
    borrowers.push(scores);
  }
  if (borrowers.length > 8) return {borrowers:null, reason:'At most eight separate borrower lists are supported.'};
  if (borrowers.length > 1 && labels.size !== borrowers.length) return {borrowers:null, reason:'Label each borrower separately before combining multiple lists.'};
  const missing = /\b(?:missing|unavailable|unknown)\b|\b(?:no|without|does\s+not\s+have)\s+(?:a\s+)?credit\s+score\b/i.test(text);
  const named = new Set([...text.matchAll(/\bborrower\s+(\d+|[a-z])\b/gi)].map(m => m[1].toLowerCase()));
  if (named.size > borrowers.length && !missing) return {borrowers:null, reason:'Not every named borrower has a separate score list.'};
  if (/\b(?:not|approximately|about|estimated|hypothetically)\b/i.test(text)) return {borrowers:null, reason:'Negated or approximate scores are not treated as exact inputs.'};
  return {borrowers, missing, reason:null};
}

export function creditMortgageEvidence(text) {
  if (!/\bFannie\s+Mae\b/i.test(text) || !/\bcredit\s+scores?\b/i.test(text) ||
      !/\b(?:representative|median|selected|selection|select|round\w*|middle|lower|different\s+(?:credit\s+)?score\s+models?|manual\s+underwriting)\b/i.test(text)) return null;
  const sources=[data.sources.fannie_selection, data.sources.fannie_requirements, data.sources.experian_mortgage];
  const evidence={scope:'Fannie Mae Selling Guide B3-5.1-02 (2026-04-22), not a universal mortgage or bureau rule',
    input_source:'Unverified request text', borrower_scores:null, selected_scores:null,
    representative_score:null, exact_average_median:null, published_example_average:null,
    rounded_average_median:null, rounding_rule_verified:false, borrower_scores_verified:false,
    eligibility_verified:false, selection_rule:'Lower of two; middle of three, retaining ties; lowest selected score across borrowers',
    average_scope:'Certain manually underwritten transactions only; not the representative score used for pricing',
    missing_scores_policy:'Representative score uses the scored borrowers; no average or eligibility conclusion is inferred for an unscored borrower',
    same_model_required:true, calculation_status:'reference_only'};
  const parsed=readScores(text);
  let explanation='Fannie Mae selects the lower of two or the middle of three scores for each borrower, including ties, then the lowest selected borrower score as the loan representative score. The average median score is a separate eligibility measure for certain manually underwritten transactions, not a replacement for the representative pricing score.';
  if (/\b(?:round\w*|641\.5)\b/i.test(text)) {
    explanation+=' In its published two-borrower example, the selected scores are 590 and 693: their exact average is 641.5 and the guide displays 642. That example does not establish a universal bureau rounding rule.';
    evidence.rounding_example={selected_scores:[590,693], exact_average:641.5, published_average:642, source_url:data.sources.fannie_selection.url};
  }
  const mixedModels=/\bFICO\b/i.test(text) && /\bVantage\s*Score\b/i.test(text);
  if (mixedModels || /\bdifferent\s+(?:credit\s+)?score\s+models?\b/i.test(text)) {
    explanation+=' Fannie Mae requires the same credit-score model for all borrowers on one loan; mixed models are not combined here.';
    evidence.calculation_status='model_compatibility_unverified';
  } else if (parsed.borrowers) {
    const borrowers=parsed.borrowers;
    // Apply a range only when the supplied model is explicitly supported. The
    // selection procedure alone must never invent a model or its score scale.
    const baseFico=/\bclassic\s+FICO\b/i.test(text) || /\bFICO\s+(?:base\s+)?Score\s+(?:10T|10|9|8|5|4|2)(?![\w.])/i.test(text);
    const vantage=/\bVantage\s*Score\s*(?:3(?:\.0)?|4(?:\.0)?)(?![\w.])/i.test(text);
    const range=baseFico||vantage ? [300,850] : null;
    if (range && borrowers.flat().some(s => s<range[0] || s>range[1])) {
      evidence.calculation_status='outside_explicit_model_range';
      explanation+=' A supplied score is outside the explicitly stated model\'s 300-850 range; no representative or average score is calculated.';
    } else {
      const selected=borrowers.map(scores => [...scores].sort((a,b)=>a-b)[scores.length===2?0:1]);
      evidence.borrower_scores=borrowers; evidence.selected_scores=selected;
      evidence.representative_score=Math.min(...selected);
      evidence.calculation_status='conditional_arithmetic_only';
      explanation=`Using only the request-stated lists, the selected scores are ${selected.join(', ')} and the representative score is ${evidence.representative_score}. `+explanation;
      if (selected.length>1 && !parsed.missing) {
        const total=selected.reduce((a,b)=>a+b,0);
        if (!Number.isSafeInteger(total)) {
          evidence.calculation_status='average_precision_unverifiable';
          explanation+=' The selected-score total exceeds exact supported integer arithmetic; no average is reported.';
          explanation+=' Source: '+data.sources.fannie_selection.url;
          return {evidence,explanation,sources};
        }
        evidence.exact_average_median=total/selected.length;
        const example=data.examples.find(e => e.average!==null &&
          JSON.stringify([...e.selected].sort((a,b)=>a-b))===JSON.stringify([...selected].sort((a,b)=>a-b)));
        // Only apply the rounding observed in a retained publisher example.
        // Other fractional averages are preserved, with no invented rounding.
        if (example) {
          evidence.published_example_average=example.published_average;
          evidence.rounded_average_median=example.published_average;
        }
        explanation+=` The exact average of the selected scores is ${evidence.exact_average_median}`+
          (example ? `; Fannie Mae's matching published example displays ${example.published_average}.` : '; no independently documented rounding rule is applied.');
      }
    }
  } else if (/\bscores\s*[:=]|\b(?:missing|unavailable|unknown)\b/i.test(text)) {
    evidence.calculation_status='inputs_unverifiable';
    explanation+=' '+parsed.reason;
  }
  if (parsed.missing || /\b(?:missing|without|does\s+not\s+have)\b/i.test(text)) {
    explanation+=' If a borrower has no score, the representative score uses the other borrowers\' scores; missing bureau inputs do not support verification of the average, the borrower\'s score or loan eligibility.';
  }
  explanation+=' Source: '+data.sources.fannie_selection.url;
  return {evidence, explanation, sources};
}
