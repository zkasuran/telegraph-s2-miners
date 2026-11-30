// Parse caller inputs only; GLEIF/national sources still establish every fact.
// Rebased from the g20 candidate onto the freshly downloaded g22 deployment.
import { identityNameKey } from './vendor-identity.mjs';
import { vendorCountry } from './vendor-countries.mjs';
import { vendorRegistrationInput } from './vendor-registration-input.mjs';
const ID = '[A-Z0-9]{18}\\d{2}';
const EXACT = new RegExp('^' + ID + '$', 'i');
const LABEL = '(?:LEI|Legal Entity Identifier)';
const ONLY = new RegExp('^' + LABEL + '\\s*[:=]?\\s*(' + ID + ')$', 'i');
const WITH = new RegExp('^(.+?)\\s+(?:with\\s+)?' + LABEL + '\\s*[:=]?\\s*(' + ID + ')$', 'i');
const PAREN = new RegExp('^(.+?)\\s+\\(' + LABEL + '\\s*[:=]?\\s*(' + ID + ')\\)$', 'i');
const bad = error => ({error, code:'invalid_params'});

export function vendorRegistrationScope(raw) {
  const text = String(raw || '').trim();
  const command = /^(?:please\s+)?(?:verify|check|screen|validate)\s+(?:(?:the\s+)?vendor\s+)?/i;
  if (!command.test(text)) return {raw:text, jurisdiction:null};
  const subject = text.replace(command, '').replace(/[?!]+$/, '').trim();
  // A quote enclosing the entire subject denotes a literal name.
  if (/^(['"])(.*)\1$/s.test(subject) || /^“(.*)”$/s.test(subject)) return {raw:text, jurisdiction:null};
  const clause = subject.match(/\s+registered\s+in\s+(.+?)\.?$/i);
  if (!clause) return {raw:text, jurisdiction:null};
  const jurisdiction = vendorCountry(clause[1]);
  if (!jurisdiction) return {raw:text, jurisdiction:null,
    error:'Unsupported or ambiguous registration-country clause; use an exact GLEIF country name or ISO alpha-2 code',code:'invalid_params'};
  return {raw:text.replace(/[?!]+$/, '').trim().slice(0, -clause[0].length).trim(), jurisdiction};
}

export function vendorIdentityInput(raw, explicitName, explicitLei) {
  if ([raw, explicitName, explicitLei].some(v => v != null && String(v).length > 4096)) {
    return bad('Vendor input exceeds 4096 characters');
  }
  let name = String(explicitName || raw || '').trim();
  const original = name;
  let lei = explicitLei == null || explicitLei === '' ? null : String(explicitLei).trim().toUpperCase();
  if (lei && !EXACT.test(lei)) return bad('lei must be one 20-character Legal Entity Identifier');
  const command = explicitName
    ? /^(?:please\s+)?(?:verify|check|screen|validate)\s+(?:the\s+)?vendor\s+/i
    : /^(?:please\s+)?(?:verify|check|screen|validate)\s+(?:(?:the\s+)?vendor\s+)?/i;
  const wrapped = command.test(name);
  if (wrapped) name = name.replace(command,'').replace(/[?!]+$/,'').trim();
  // A literal name is not prose unless it has a recognized vendor command.
  const prose = !explicitName || wrapped;
  // Only a terminal registration-country clause in a recognized command is
  // scope, never a country word embedded in a literal company name. GLEIF
   // supplies the country-name/code vocabulary, supplemented by the exact
   // World Bank Open Data name/iso2Code pair for United Kingdom. Scope is not VAT
  // validation and does not remove same-name ambiguity. A Polish name alone
  // still needs a GLEIF identity and the existing KRS/MF association; this
  // parser supplies only the caller's country constraint, never that evidence.
  // A quoted whole legal name remains literal, including any such words.
  let jurisdiction = null;
  if (wrapped) {
    const scoped = vendorRegistrationScope(original);
    if (scoped.error) return bad(scoped.error);
    jurisdiction = scoped.jurisdiction;
    if (jurisdiction) name = scoped.raw.replace(command,'').trim();
  }
  let registration = null;
  if (prose) {
    const registered = vendorRegistrationInput(name);
    if (registered.error) return bad(registered.error);
    name = registered.name; registration = registered.registration;
  }
  let embedded = null, basis = wrapped ? 'command_legal_name' : 'literal_legal_name';
  if (EXACT.test(name)) {
    embedded = name.toUpperCase(); name = ''; basis = 'literal_lei';
  } else if (prose) {
    const ids = [...name.matchAll(new RegExp('\\b(' + ID + ')\\b','gi'))].map(m=>m[1].toUpperCase());
    if (ids.length > 1) return bad('Supply only one LEI per vendor request');
    const only = name.match(ONLY), suffix = name.match(PAREN) || name.match(WITH);
    if (only) {
      embedded = only[1].toUpperCase(); name = ''; basis = 'labelled_lei';
    } else if (suffix) {
      embedded = suffix[2].toUpperCase(); name = suffix[1].trim(); basis = 'legal_name_and_labelled_lei';
    } else if (ids.length) {
      return bad('Use name with LEI <identifier>, name (LEI: <identifier>), or a separate lei parameter');
    }
  }
  if (embedded && lei && embedded !== lei) return bad('The question LEI conflicts with the lei parameter');
  lei = lei || embedded;
  // Strip balanced outer prose quotation only; preserve legal-name punctuation.
  if (wrapped) name = name.replace(/^(['"])(.*)\1$/s,'$2').replace(/^“(.*)”$/s,'$1').trim();
  if (!name && !lei && original) return bad('No vendor name or LEI remained after input parsing');
  // An explicit name must not hide contradictory identifiers/names in a question.
  if (explicitName && raw && String(raw).trim() !== String(explicitName).trim()) {
    const other = vendorIdentityInput(raw, null, lei);
    if (other.error) return other;
    if (name && other.name && identityNameKey(name) !== identityNameKey(other.name)) {
      return bad('The question vendor conflicts with the name parameter');
    }
    if (lei && other.lei && lei !== other.lei) return bad('Conflicting vendor LEIs');
    if (jurisdiction && other.jurisdiction && jurisdiction !== other.jurisdiction) {
      return bad('Conflicting vendor registration countries');
    }
    if (registration && other.registration && (registration.authority !== other.registration.authority || registration.number !== other.registration.number)) {
      return bad('Conflicting vendor registration identifiers');
    }
    lei = lei || other.lei;
    jurisdiction = jurisdiction || other.jurisdiction;
    registration = registration || other.registration;
  }
  return {name, lei, jurisdiction, registration, provenance:{basis, name, lei, name_supplied:Boolean(name),
    ...(registration ? {registration_identifier:registration} : {}),
    ...(jurisdiction ? {requested_registration_country:jurisdiction,
      country_origin:'Terminal registered-in clause in the caller vendor command; not inferred from the legal name. Country vocabulary: GLEIF CC0; exact United Kingdom/GB name pair: World Bank Open Data, CC BY 4.0, https://api.worldbank.org/v2/country/GB?format=json'} : {}),
    identifier_origin:lei ? 'Supplied by caller; existence and name association checked against GLEIF' : null}};
}
