// Bounded parsing of caller questions only. No answer, identifier allocation,
// legal-name equivalence or VAT-registration fact is inferred from this grammar.
export function taxQuestionSubject(text, matches) {
  if (matches.length !== 1) return null;
  const match = matches[0];
  const before = text.slice(0, match.index).trim();
  const after = text.slice(match.index + match[0].length).trim();
  const label = '(?:VAT(?:\\s+(?:number|identifier))?|tax\\s+(?:number|identifier))';
  let name = null, form = null;
  const subject = before.match(new RegExp('^is\\s+(?:the\\s+)?(?:vendor\\s+)?(.+?)\\s+(?:with\\s+)?' + label + '\\s*[:=]?$', 'i'));
  if (subject && /^(?:currently\s+)?(?:valid|registered|VAT[- ]registered)[?!.]*$/i.test(after)) {
    name = subject[1]; form = 'subject_identifier_validity_question';
  }
  const have = before.match(new RegExp('^does\\s+(?:the\\s+)?(?:vendor\\s+)?(.+?)\\s+have\\s+(?:a\\s+)?valid\\s+' + label + '\\s*[:=]?$', 'i'));
  if (have && /^[?!.]*$/.test(after)) {
    name = have[1]; form = 'subject_has_valid_identifier_question';
  }
  if (new RegExp('^is\\s+(?:the\\s+)?' + label + '\\s*[:=]?$', 'i').test(before)) {
    const owner = after.match(/^(?:currently\s+)?(?:valid|registered|VAT[- ]registered)\s+for\s+(?:the\s+)?(?:vendor\s+)?(.+?)[?!]*$/i);
    if (owner) {name = owner[1]; form = 'identifier_validity_for_subject_question';}
    // "Is VAT number X for COMPANY valid?" is the same bounded question with
    // the owner before the verdict word. Preserve its literal name rather
    // than fall through to command extraction, which incorrectly yields "Is".
    const ownerBeforeValidity = after.match(/^for\s+(?:the\s+)?(?:vendor\s+)?(.+?)\s+(?:currently\s+)?(?:valid|registered|VAT[- ]registered)[?!.]*$/i);
    if (ownerBeforeValidity) {name = ownerBeforeValidity[1]; form = 'identifier_for_subject_validity_question';}
  }
  if (!name) return null;
  // Only complete enclosing quotes are prose. Interior legal-name punctuation,
  // equals signs, numeric names and diacritics remain literal.
  name = name.trim().replace(/^(['"])(.*)\1$/s, '$2').replace(/^“(.*)”$/s, '$1').trim();
  if (!name) return null;
  return {vendor:name, vat_number:match[0], form};
}
