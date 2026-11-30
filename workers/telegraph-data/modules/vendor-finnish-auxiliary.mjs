// PRH/YTJ TLAJI codes 3/4 are auxiliary names / their registered translations,
// not primary/parallel legal names. No translation is inferred or generated.
import { identityNameKey } from './vendor-identity.mjs';

export const AUXILIARY_BASIS = 'current_registered_auxiliary_name_nfc_case_whitespace';
export const AUXILIARY_SCOPE = 'Exact current PRH auxiliary company-name association to this Finnish Business ID; not primary legal-name equivalence, activity authorization, globally unique identity or legal clearance';
export const AUXILIARY_TRANSLATION_BASIS = 'current_registered_auxiliary_name_translation_nfc_case_whitespace';
export const AUXILIARY_TRANSLATION_SCOPE = 'Exact current PRH registered translation of an auxiliary company name associated with this Finnish Business ID; not primary legal-name equivalence, an inferred translation or parent-name link, activity authorization, globally unique identity or legal clearance';
export const isFinnishAuxiliaryType = type => type === '3' || type === '4';
export const auxiliaryNameBasis = type => type === '4' ? AUXILIARY_TRANSLATION_BASIS : type === '3' ? AUXILIARY_BASIS : null;
export const auxiliaryNameScope = type => type === '4' ? AUXILIARY_TRANSLATION_SCOPE : type === '3' ? AUXILIARY_SCOPE : null;
export const auxiliaryNameLabel = type => type === '4' ? 'translation of an auxiliary company name' : 'auxiliary company name';

function date(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
}
function current(n,today) {
  return n?.version === 1 && n.source === '1' && !n.endDate &&
    typeof n.name === 'string' && n.name.trim() && date(n.registrationDate) && n.registrationDate <= today;
}
export function finnishAuxiliaryMatch(company,businessId,today,suppliedName) {
  if (!date(today) || !/^\d{7}-\d$/.test(businessId || '') ||
      company?.businessId?.value !== businessId || company.endDate ||
      !Array.isArray(company.names) || company.names.length > 500 ||
      !Array.isArray(company.registeredEntries) || !suppliedName) return null;
  const primary=company.names.filter(n => n.type === '1' && n.version === 1 && !n.endDate);
  if (primary.length !== 1 || !current(primary[0],today)) return null;
  const trade=company.registeredEntries.filter(r => r.register === '1' && r.authority === '2');
  if (!trade.some(r => r.type === '1' && date(r.registrationDate) && r.registrationDate <= today && !r.endDate) ||
      trade.some(r => !date(r.registrationDate) || r.endDate && (!date(r.endDate) || r.endDate < r.registrationDate))) return null;
  // Count even malformed/current competing records before accepting one alias.
  // Code 4 is accepted only as its own exact registered translation record;
  // it never supplies a guessed translation or a link to a particular code 3.
  const matches=company.names.filter(n => !n.endDate && n.version === 1 &&
    identityNameKey(n.name) === identityNameKey(suppliedName));
  if (matches.length !== 1 || !isFinnishAuxiliaryType(matches[0].type) || !current(matches[0],today)) return null;
  return matches[0];
}
