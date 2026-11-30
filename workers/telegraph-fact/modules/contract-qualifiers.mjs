// Literal lexical cues only: neither legal conditions nor exception scope is
// inferred. Audited against fetched FAR 52.232-25, 52.203-13 and 52.244-6.
// The containing paragraph remains authoritative, including prefix negation,
// trailing lists and citations. A cue can occur in quoted or descriptive text.
const QUALIFIER_CUES = /\b(?:if|unless|except|provided that|subject to|to the maximum extent practicable|does not apply|do not apply|notwithstanding)\b/gi;

function span(quote, start, end) {
  return {text: quote.slice(start, end), start, end,
    offset_unit: "UTF-16 code units within quote"};
}

export function contractQualifierMentions(quote) {
  return [...quote.matchAll(QUALIFIER_CUES)].map(match => ({
    cue: span(quote, match.index, match.index + match[0].length),
    remainder: span(quote, match.index, quote.length),
    interpretation: "Literal qualifier cue and paragraph suffix, not a resolved condition or exception. Read the whole paragraph and adjacent clauses; legal scope and applicability are not assessed."
  }));
}
