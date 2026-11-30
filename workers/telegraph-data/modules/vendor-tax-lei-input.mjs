// Only a terminal explicitly labelled LEI in caller prose is split from a
// vendor tax question. This supplies no identifier existence or identity fact.
export function taxQuestionLei(raw, explicitName, explicitLei) {
  const text=String(raw || '').trim(), name=String(explicitName || '').trim();
  const lei=explicitLei==null ? null : String(explicitLei).trim().toUpperCase();
  const unchanged={raw:text, name:explicitName, lei};
  const command=/^(?:please\s+)?(?:verify|check|screen|validate|is|does)\s+(?:(?:the\s+)?vendor\s+)?/i;
  // Canonical names are literal. Only an actual question/command wrapper makes
  // the same value caller prose; a legal name mentioning LEI stays untouched.
  if (name && name===text && !command.test(text)) return unchanged;
  const suffix=/\s+(?:and\s+|with\s+)?(?:LEI|Legal\s+Entity\s+Identifier)\s*[:=]?\s*([A-Z0-9]{18}\d{2})[\s.!?]*$/i;
  const match=text.match(suffix);
  if (!match) {
    if (/\s+(?:and|with)\s+(?:LEI|Legal\s+Entity\s+Identifier)\b/i.test(text)) {
      return {error:'Use one terminal labelled 20-character LEI or a separate lei parameter',code:'invalid_params'};
    }
    return unchanged;
  }
  const prefix=text.slice(0,match.index).trim();
  // A second labelled LEI must not be silently ignored while taking the last.
  if (/\b(?:LEI|Legal\s+Entity\s+Identifier)\s*[:=]?\s*[A-Z0-9]{18}\d{2}\b/i.test(prefix)) {
    return {error:'Supply only one LEI per vendor tax question',code:'invalid_params'};
  }
  const embedded=match[1].toUpperCase();
  if (lei && lei!==embedded) return {error:'The question LEI conflicts with the lei parameter',code:'invalid_params'};
  return {raw:prefix, name:name===text ? prefix : explicitName, lei:embedded,
    provenance:{basis:'terminal_explicit_labelled_lei',original_identifier:match[1],
      scope:'Caller input only; GLEIF/national records separately establish the identity association'}};
}
