// Caller syntax only. SIREN is a nine-digit Sirene legal-unit identifier;
// GLEIF's public RA000189 authority record supplies the registry association.
// Neither syntax nor a GLEIF association establishes current VAT registration.
export function vendorRegistrationInput(text) {
  if (/^(['"])(.*)\1$/s.test(text) || /^“(.*)”$/s.test(text)) return {name:text, registration:null};
  // A bare word SIREN can itself be part of a legal name. Only an identifier
  // shaped clause or an explicit "with SIREN" clause invokes this parser.
  if (!/\b(?:French\s+)?SIREN\s*[:=]?\s*\d|\bwith\s+(?:French\s+)?SIREN\b/i.test(text)) return {name:text, registration:null};
  const label = /\b(?:French\s+)?SIREN\b/gi;
  const labels = [...text.matchAll(label)];
  if (!labels.length) return {name:text, registration:null};
  const suffix = text.match(/^(.*?)\s+(?:with\s+)?(?:French\s+)?SIREN\s*[:=]?\s*(\d{3}(?:[ \t]?\d{3}){2})$/i);
  if (labels.length !== 1 || !suffix || !suffix[1].trim()) return {
    error:'Use one terminal French SIREN with nine digits and a vendor name; other identifiers must not be silently discarded',
    code:'invalid_params'};
  return {name:suffix[1].trim(), registration:{scheme:'SIREN',authority:'RA000189',
    number:suffix[2].replace(/[ \t]/g,''),supplied:suffix[2],
    origin:'Caller-supplied Sirene identifier; exact GLEIF authority/identifier and current-name association required'}};
}
