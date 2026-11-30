// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// Public-source VAT verification. No model calls, fabricated fallback booleans,
// or inference from sanctions / LEI status. Source attribution accompanies data.
import { verifyFinnishVat } from './vat-finland.mjs';
import { verifyPolishVat } from './vat-poland.mjs';
import { identityNameKey } from './vendor-identity.mjs';
import { taxQuestionSubject } from './vendor-tax-question.mjs';
const BRREG = "https://data.brreg.no/enhetsregisteret/api/enheter";
const BRREG_SUB = "https://data.brreg.no/enhetsregisteret/api/underenheter";
const SUB_LIMIT = 128 * 1024;
const SUB_TIMEOUT_MS = 4500;
const UA = "zkasuran-telegraph-datawire-vat/2.0 (public registry verification; zkasuran@gmail.com)";
const CACHE = new Map();
const MAX_CACHE = 128;
// Whole-question extraction accepts the same Norwegian digit separators as
// direct VAT and explicitly labelled organization-number inputs. Require all
// nine digits and reject a separated continuation instead of validating a
// truncated identifier. Formatting never supplies a registration verdict.
const VAT_TOKEN = /\b(NO\s*\d(?:[\s.\-]*\d){8}(?![\s.\-]*\d)(?:\s*MVA)?|FI\s*\d{7}[\s-]*\d|PL(?:[\s-]*\d){10}(?![\s-]*\d)|(?:AT|BE|BG|HR|CY|CZ|DK|EE|FI|FR|DE|EL|HU|IE|IT|LV|LT|LU|MT|NL|PL|PT|RO|SK|SI|ES|SE|XI)(?=[A-Z0-9]*\d)[A-Z0-9]{4,14})\b/gi;
// Allow one explicit display label in the dedicated VAT parameter. Limit this
// alias to the already supported Norwegian domestic identifier. Do not remove
// arbitrary words or turn a name, an unlabelled number or a code into VAT proof.
function labelledVatNumber(value) {
  if (typeof value !== 'string' || value.length > 256) return null;
  const match = /^VAT[ \t]+(?:number|identifier)[ \t]*:[ \t]*(NO[ \t]*[0-9](?:[ \t.\-]*[0-9]){8}(?:[ \t]*MVA)?)$/i.exec(value.trim());
  return match ? match[1] : null;
}
const vatKey = value => (labelledVatNumber(value) || polishNipIdentifier(value)?.lookup_identifier || finnishBusinessIdentifier(value)?.lookup_identifier || norwegianOrganizationIdentifier(value)?.lookup_identifier || String(value)).normalize('NFKC').toUpperCase()
  .replace(/[\s.\-]/g, '').replace(/^(NO\d{9})MVA$/, '$1');
const invalidInput = error => ({error, code:'invalid_params'});

// MF/KAS search accepts NIP, not a KRS, REGON or an arbitrary bare number.
// MF/KAS documents this scheme as NIP without an English country qualifier.
// Accept that explicit scheme label as well as the existing English labels;
// a bare number, KRS or REGON is still not a NIP. The national-source lookup,
// not the label or number's shape, establishes domestic VAT registration.
const POLISH_NIP_LABEL = '\\b(?:(?:Polish\\s+)?NIP|Polish\\s+tax\\s+identification\\s+number)\\b\\s*[:=]?\\s*';
function polishNipIdentifier(value) {
  const text = String(value || '');
  const labels = [...text.matchAll(new RegExp(POLISH_NIP_LABEL, 'gi'))];
  if (!labels.length) return null;
  if (labels.length !== 1) return invalidInput('Supply only one Polish NIP per vendor request');
  const label = labels[0];
  const tail = text.slice(label.index + label[0].length);
  const number = tail.match(/^(\d(?:[\s-]*\d){9})(?![\s-]*\d)(?=[\s.!?]*$)/);
  if (!number) return invalidInput('Polish NIP must contain exactly ten digits, at the end of the identifier or vendor question');
  const nip = number[1].replace(/[\s-]/g, '');
  return {label_index:label.index, original_identifier:number[1], nip, lookup_identifier:'PL' + nip};
}

function polishNipInput(text, name, vat, prose) {
  const inQuestion = prose ? polishNipIdentifier(text) : null;
  const inParameter = vat == null ? null : polishNipIdentifier(vat);
  if (!inQuestion && !inParameter) return null;
  if (inQuestion?.error) return inQuestion;
  if (inParameter?.error) return inParameter;
  if (inParameter && String(vat).slice(0, inParameter.label_index).trim()) {
    return invalidInput('vat_number must contain only one labelled Polish NIP');
  }
  const identifier = inQuestion || inParameter;
  const lookup = identifier.lookup_identifier;
  if ((inQuestion && inParameter && inQuestion.lookup_identifier !== inParameter.lookup_identifier) ||
      (vat != null && vatKey(vat) !== lookup) ||
      (prose && [...text.matchAll(VAT_TOKEN)].some(m => vatKey(m[0]) !== lookup)) ||
      (prose && (new RegExp(FINNISH_BUSINESS_LABEL, 'i').test(text) ||
        new RegExp(NORWEGIAN_ORG_LABEL, 'i').test(text)))) {
    return invalidInput('The Polish NIP conflicts with another tax identifier');
  }
  const named = String(name || '').trim();
  let vendor = named;
  if (inQuestion) {
    const parsed = text.slice(0, inQuestion.label_index)
      .replace(/^(?:please\s+)?(?:verify|check|screen|validate)\s+(?:(?:the\s+)?vendor\s+)?/i, '')
      .replace(/\s+with\s*$/i, '').replace(/[\s,;:]+$/, '').trim()
      .replace(/^(['"])(.*)\1$/s, '$2').replace(/^“(.*)”$/s, '$1').trim();
    if (named && named !== text.trim() && identityNameKey(named) !== identityNameKey(parsed)) {
      return invalidInput('The question vendor conflicts with the name parameter');
    }
    vendor = named && named !== text.trim() ? named : parsed;
  }
  if (!vendor) return invalidInput('Supply a vendor name with the Polish NIP');
  return {vendor, vat_number:vat == null ? 'Polish NIP ' + identifier.original_identifier : String(vat).trim(),
    lookup_vat_number:lookup, input_provenance:{
      basis:'explicit_polish_nip', original_identifier:identifier.original_identifier,
      identifier_scheme:'Polish NIP', jurisdiction:'PL', nip:identifier.nip,
      lookup_identifier:lookup,
      transformation:'Remove whitespace and hyphens from the caller-labelled Polish NIP; prepend PL for the existing MF/KAS domestic VAT lookup',
      scope:'Caller-supplied tax identifier only; MF/KAS separately establishes domestic VAT registration, not NIP allocation or VIES cross-border validity'}};
}

// YTJ defines Business ID as seven digits, dash, control digit; Vero defines
// FI VAT notation by removing that dash and adding FI. Neither shape nor the
// conversion proves VAT liability. The unchanged PRH validator establishes it.
// YTJ names this same identifier Y-tunnus in Finnish. Accept that explicit
// scheme label (including typographic hyphens), never an unlabelled number.
// Only the label changes: PRH still supplies every validity/name/address fact.
const FINNISH_BUSINESS_LABEL = '\\b(?:Finnish\\s+(?:business\\s+(?:ID|identity\\s+code)|Y[-\\u2010\\u2011]tunnus)|Y[-\\u2010\\u2011]tunnus)\\b\\s*[:=]?\\s*';
function finnishBusinessIdentifier(value) {
  const text = String(value || '');
  const labels = [...text.matchAll(new RegExp(FINNISH_BUSINESS_LABEL, 'gi'))];
  if (!labels.length) return null;
  if (labels.length !== 1) return invalidInput('Supply only one Finnish Business ID per vendor request');
  const label = labels[0];
  const tail = text.slice(label.index + label[0].length);
  const number = tail.match(/^(\d{7}\s*-\s*\d)(?=[\s.!?]*$)/);
  if (!number) return invalidInput('Finnish Business ID must contain seven digits, a dash and one control digit, at the end of the identifier or question');
  const businessId = number[1].replace(/\s/g, '');
  return {label_index:label.index, original_identifier:number[1], business_id:businessId,
    lookup_identifier:'FI' + businessId.replace('-', '')};
}

function finnishBusinessInput(text, name, vat, prose) {
  const inQuestion = prose ? finnishBusinessIdentifier(text) : null;
  const inParameter = vat == null ? null : finnishBusinessIdentifier(vat);
  if (!inQuestion && !inParameter) return null;
  if (inQuestion?.error) return inQuestion;
  if (inParameter?.error) return inParameter;
  // A canonical identifier field must contain only the labelled identifier.
  if (inParameter && String(vat).slice(0, inParameter.label_index).trim()) {
    return invalidInput('vat_number must contain only one labelled Finnish Business ID');
  }
  const identifier = inQuestion || inParameter;
  const lookup = identifier.lookup_identifier;
  if ((inQuestion && inParameter && inQuestion.lookup_identifier !== inParameter.lookup_identifier) ||
      (vat != null && vatKey(vat) !== lookup) ||
      (prose && [...text.matchAll(VAT_TOKEN)].some(m => vatKey(m[0]) !== lookup)) ||
      (prose && (new RegExp(NORWEGIAN_ORG_LABEL, 'i').test(text) || new RegExp(POLISH_NIP_LABEL, 'i').test(text)))) {
    return invalidInput('The Finnish Business ID conflicts with another tax identifier');
  }
  const named = String(name || '').trim();
  let vendor = named;
  if (inQuestion) {
    const parsed = text.slice(0, inQuestion.label_index)
      .replace(/^(?:please\s+)?(?:verify|check|screen|validate)\s+(?:(?:the\s+)?vendor\s+)?/i, '')
      .replace(/\s+with\s*$/i, '').replace(/[\s,;:]+$/, '').trim()
      .replace(/^(['"])(.*)\1$/s, '$2').replace(/^“(.*)”$/s, '$1').trim();
    if (named && named !== text.trim() && identityNameKey(named) !== identityNameKey(parsed)) {
      return invalidInput('The question vendor conflicts with the name parameter');
    }
    vendor = named && named !== text.trim() ? named : parsed;
  }
  if (!vendor) return invalidInput('Supply a vendor name with the Finnish Business ID');
  return {vendor, vat_number:vat == null ? 'Finnish Business ID ' + identifier.original_identifier : String(vat).trim(),
    lookup_vat_number:lookup, input_provenance:{
      basis:'explicit_finnish_business_id', original_identifier:identifier.original_identifier,
      identifier_scheme:'Finnish Business ID', jurisdiction:'FI', business_id:identifier.business_id,
      lookup_identifier:lookup,
      transformation:'Remove the dash and whitespace from the caller-labelled Finnish Business ID; prepend FI for the existing PRH domestic VAT lookup',
      scope:'Caller-supplied business identifier only; PRH/YTJ Tax Administration entries separately establish VAT liability'}};
}

// An organization number is not itself proof of VAT membership. Only the
// explicitly named Norwegian identifier scheme permits this input conversion;
// the same BRREG lookup below still supplies the literal VAT-register boolean.
// BRREG calls the same nine-digit scheme organisasjonsnummer in Norwegian.
// Recognize that explicit label; the number still needs the BRREG VAT lookup.
const NORWEGIAN_ORG_LABEL = '\\b(?:Norwegian\\s+(?:organization|organisation)\\s+number|(?:Norwegian\\s+)?organisasjonsnummer)\\b\\s*[:=]?\\s*';
function norwegianOrganizationIdentifier(value) {
  const text = String(value || '');
  const labels = [...text.matchAll(new RegExp(NORWEGIAN_ORG_LABEL, 'gi'))];
  if (!labels.length) return null;
  if (labels.length !== 1) return invalidInput('Supply only one Norwegian organization number per vendor request');
  const label = labels[0];
  const tail = text.slice(label.index + label[0].length);
  const number = tail.match(/^(\d(?:[\s.-]*\d){8})(?![\s.-]*\d)(?=[\s.!?]*$)/);
  if (!number) return invalidInput('Norwegian organization number must contain exactly nine digits, at the end of the identifier or vendor question');
  const digits = number[1].replace(/[\s.-]/g, '');
  return {label_index:label.index, original_identifier:number[1], lookup_identifier:'NO' + digits};
}

function norwegianOrganizationInput(text, name, vat, prose) {
  const inQuestion = prose ? norwegianOrganizationIdentifier(text) : null;
  const inParameter = vat == null ? null : norwegianOrganizationIdentifier(vat);
  if (!inQuestion && !inParameter) return null;
  if (inQuestion?.error) return inQuestion;
  if (inParameter?.error) return inParameter;
  if (inParameter && String(vat).slice(0, inParameter.label_index).trim()) {
    return invalidInput('vat_number must contain only one labelled Norwegian organization number');
  }
  const identifier = inQuestion || inParameter;
  const lookup = identifier.lookup_identifier;
  if ((inQuestion && inParameter && inQuestion.lookup_identifier !== inParameter.lookup_identifier) ||
      (vat != null && vatKey(vat) !== lookup) ||
      (prose && [...text.matchAll(VAT_TOKEN)].some(m => vatKey(m[0]) !== lookup)) ||
      (prose && (new RegExp(FINNISH_BUSINESS_LABEL, 'i').test(text) || new RegExp(POLISH_NIP_LABEL, 'i').test(text)))) {
    return invalidInput('The Norwegian organization number conflicts with another VAT identifier');
  }
  const named = String(name || '').trim();
  let vendor = named;
  if (inQuestion) {
    const parsed = text.slice(0, inQuestion.label_index)
      .replace(/^(?:please\s+)?(?:verify|check|screen|validate)\s+(?:(?:the\s+)?vendor\s+)?/i, '')
      .replace(/\s+with\s*$/i, '').replace(/[\s,;:]+$/, '').trim()
      .replace(/^(['"])(.*)\1$/s, '$2').replace(/^“(.*)”$/s, '$1').trim();
    if (named && named !== text.trim() && identityNameKey(named) !== identityNameKey(parsed)) {
      return invalidInput('The question vendor conflicts with the name parameter');
    }
    vendor = named && named !== text.trim() ? named : parsed;
  }
  if (!vendor) return invalidInput('Supply a vendor name with the Norwegian organization number');
  return {vendor, vat_number:vat == null ? lookup : String(vat).trim(), lookup_vat_number:lookup, input_provenance:{
    basis:'explicit_norwegian_organization_number', original_identifier:identifier.original_identifier,
    identifier_scheme:'Norwegian organization number', jurisdiction:'NO',
    lookup_identifier:lookup,
    transformation:'Remove digit separators from the caller-labelled nine-digit Norwegian organization number; prepend NO for the registry lookup',
    scope:'Caller-supplied organization identifier only; VAT registration established separately by Brønnøysundregistrene'}};
}

// URLSearchParams.get selects only the first repeated value. Validate every
// value before native/canonical dispatch so aliases cannot select different
// vendors and conflicting repeated identifiers cannot be silently discarded.
// This checks caller inputs only; it establishes no registry or tax fact.
export function vendorQueryError(query) {
  const groups = [
    {keys:['vendor','name','company'], normalize:identityNameKey, label:'vendor names'},
    {keys:['vat_number'], normalize:vatKey, label:'VAT identifiers'},
    {keys:['lei'], normalize:value => value.trim().toUpperCase(), label:'LEIs'}
  ];
  for (const {keys, normalize, label} of groups) {
    const values = keys.flatMap(key => query.getAll(key)).filter(value => value.trim());
    if (values.some(value => value.length > 4096)) return invalidInput('Vendor input exceeds 4096 characters');
    if (new Set(values.map(normalize)).size > 1) {
      return invalidInput(`Conflicting ${label} in query parameters; supply one unambiguous vendor request`);
    }
  }
  return null;
}

function questionVendor(text, match) {
  return text.slice(0, match.index)
    .replace(/^(?:please\s+)?(?:verify|check|screen|validate)\s+(?:(?:the\s+)?vendor\s+)?/i, '')
    .replace(/[\s,;:(-]*(?:with\s+)?(?:VAT(?:\s+number)?|tax(?:\s+(?:identifier|number))?|registration(?:\s+number)?)[\s:=-]*$/i, '')
    .replace(/[\s,;:(]+$/, '').trim()
    .replace(/^(['"])(.*)\1$/s, '$2').replace(/^“(.*)”$/s, '$1').trim();
}

export function vatInput(raw, name, vat) {
  const text = String(raw || "");
  if ([raw, name, vat].some(v => v != null && String(v).length > 4096)) {
    return invalidInput('Vendor input exceeds 4096 characters');
  }
  // The registered whole-question input also permits bounded interrogative
  // forms. Resolve the subject before comparing canonical fields, otherwise
  // "Is vendor" becomes part of the name and a consistent request is rejected.
  // Explicit canonical vendor names stay literal unless the value itself is a
  // complete recognized question. Both name and identifier contradictions still
  // decline before any source request; the national source supplies all facts.
  const labelled = labelledVatNumber(vat);
  const labelLookup = labelled ? {lookup_vat_number:labelled} : {};
  const question = taxQuestionSubject(text, [...text.matchAll(VAT_TOKEN)]);
  if (question) {
    const named = String(name || '').trim();
    if (named && named !== text.trim() && identityNameKey(named) !== identityNameKey(question.vendor)) {
      return invalidInput('The question vendor conflicts with the name parameter');
    }
    if (vat != null && vatKey(vat) !== vatKey(question.vat_number)) {
      return invalidInput('The question VAT identifier conflicts with the vat_number parameter');
    }
    return {vendor:named && named !== text.trim() ? named : question.vendor,
      vat_number:vat == null ? question.vat_number : String(vat).trim(), ...labelLookup,
      input_provenance:{basis:question.form, identifier_origin:'Caller-supplied country-prefixed tax identifier',
        scope:'Bounded caller question parsing only; the national register separately establishes VAT registration and legal name'}};
  }
  // Keep recognized commands consistent with the native name/LEI and country
  // parsers. "Screen" is caller prose too; it never supplies a tax verdict.
  // A canonical vendor parameter is a literal legal name, not a question.
  // Check a separate question (or explicit command wrapper) for contradictions
  // before giving precedence to vat_number. Never silently select one of two IDs.
  const prose = vat == null || text.trim() !== String(name || '').trim() ||
    /^(?:please\s+)?(?:verify|check|screen|validate)\s+(?:the\s+)?vendor\s+/i.test(text);
  // A literal explicit company name is never scanned for a country-labelled
  // number unless it is a vendor command; separate whole questions are prose.
  const labelledProse = text.trim() !== String(name || '').trim() ||
    /^(?:please\s+)?(?:verify|check|screen|validate)\s+(?:the\s+)?vendor\s+/i.test(text);
  const polish = polishNipInput(text, name, vat, labelledProse);
  if (polish) return polish;
  const business = finnishBusinessInput(text, name, vat, labelledProse);
  if (business) return business;
  const organization = norwegianOrganizationInput(text, name, vat, labelledProse);
  if (organization) return organization;
  const matches = prose ? [...text.matchAll(VAT_TOKEN)] : [];
  const identifiers = new Set(matches.map(m => vatKey(m[0])));
  if (identifiers.size > 1) return invalidInput('Supply only one VAT identifier per vendor request');
  // A separate question may not name a different vendor from the canonical
  // field, even if both give the same tax number. Match the existing labelled
  // identifier paths: reject ambiguous caller inputs before any registry IO.
  const named = String(name || '').trim();
  if (matches.length && named && named !== text.trim() &&
      identityNameKey(named) !== identityNameKey(questionVendor(text, matches[0]))) {
    return invalidInput('The question vendor conflicts with the name parameter');
  }
  if (vat !== null && vat !== undefined) {
    if (matches.length && vatKey(matches[0][0]) !== vatKey(vat)) {
      return invalidInput('The question VAT identifier conflicts with the vat_number parameter');
    }
    return { vendor: String(name || text).trim(), vat_number: String(vat).trim(), ...labelLookup,
      ...(labelled ? {input_provenance:{basis:'explicit_vat_parameter_label', original_identifier:String(vat).trim(),
        lookup_identifier:labelled, scope:'Caller syntax only; the public register establishes VAT validity'}} : {}) };
  }
  // Only explicit country-prefixed tax identifiers: never mistake a bare ticker,
  // LEI, phone number or arbitrary prose for a VAT number.
  const match = matches[0];
  if (!match) return null;
  // Explicit names stay literal. In prose, remove only a complete quotation
  // wrapper, never a quote belonging to a legal name such as 'BANK ...' S.A.
  const vendor = named && !named.includes(match[0]) ? named : questionVendor(text, match);
  return { vendor, vat_number: match[0] };
}

function response(body, status = 200) {
  return { body, status };
}

async function readSubRecord(r) {
  if (!r.body || Number(r.headers.get('content-length')) > SUB_LIMIT) throw new Error('Invalid sub-entity response size');
  const reader = r.body.getReader(), bytes = new Uint8Array(SUB_LIMIT);
  let count = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (count + value.byteLength > SUB_LIMIT) {
        await reader.cancel();
        throw new Error('Sub-entity response exceeds the permitted size');
      }
      bytes.set(value, count);
      count += value.byteLength;
    }
  } finally { reader.releaseLock(); }
  return JSON.parse(new TextDecoder('utf-8', { fatal:true }).decode(bytes.subarray(0, count)));
}

async function read(url) {
  const hit = CACHE.get(url);
  if (hit && Date.now() - hit.at < 60_000) return hit;
  // No failure caching, no stale-if-error and no parallel requests to upstreams.
  const sub = url.startsWith(BRREG_SUB + '/');
  const r = await fetch(url, { headers: { accept: "application/json", "user-agent": UA },
    signal: AbortSignal.timeout(sub ? SUB_TIMEOUT_MS : 7000), redirect: "manual" });
  const observed_at = new Date().toISOString();
  const data = r.status === 404 ? null : r.ok ? (sub ? await readSubRecord(r) : await r.json()) : undefined;
  if (data === undefined) throw new Error(`Upstream HTTP ${r.status}`);
  const value = { data, status: r.status, observed_at, at: Date.now() };
  if (r.ok) {
    if (CACHE.size >= MAX_CACHE) CACHE.delete(CACHE.keys().next().value);
    CACHE.set(url, value);
  }
  return value;
}

import { rejectGermanVatInput } from './vat-germany-format.mjs';

export async function verifyVat(input, readNorwegian = read) {
  if (input.error) return response({intent:'VENDOR_VERIFY_GENERAL',
    error:input.error, code:input.code}, 400);
  const { vendor, vat_number } = input;
  const base = { intent: "VENDOR_VERIFY_GENERAL", vendor, vat_number,
    registered_name: null, registered_address: null, identity_match: null,
    ...(input.input_provenance ? {input_provenance:input.input_provenance} : {}) };
  if (!vendor || !vat_number || vendor.length > 256 || vat_number.length > 256) {
    return response({ ...base, error: "vendor and vat_number are required, each at most 256 characters", code: "invalid_params" }, 400);
  }
  const malformedGerman = rejectGermanVatInput(input);
  if (malformedGerman) return malformedGerman;
  const vat = (input.lookup_vat_number || vat_number).normalize("NFKC").toUpperCase().replace(/[\s.\-]/g, "");
  if (/^FI\d{8}$/.test(vat)) return verifyFinnishVat(base, vat, read);
  if (/^PL\d{10}$/.test(vat)) return verifyPolishVat(base, vat);
  const no = vat.match(/^NO(\d{9})(MVA)?$/);
  if (!no) {
    return response({ ...base, error: "Supported tax identifiers: Norway (NO + 9-digit organization number, optional MVA); Finland (FI + 8-digit Business ID without dash); Poland (PL + 10-digit NIP). Domestic VAT registration only. No reusable validation source is configured for this jurisdiction or format", code: "unsupported_identifier" }, 422);
  }
  const url = `${BRREG}/${no[1]}`;
  let attempted = url;
  try {
    const source = await readNorwegian(url);
    const data = source.data;
    const evidence = { source: url, checked_at: source.observed_at,
      as_of: source.observed_at, normalized_vat_number: vat,
      sanctions_checked: false };
    const attribution = "Contains data under the Norwegian Licence for Open Government Data (NLOD 2.0) distributed by Brønnøysundregistrene; VAT flag, legal name and business address selected and reformatted.";
    if (source.status === 404) {
      attempted = `${BRREG_SUB}/${no[1]}`;
      const sub = await readNorwegian(attempted);
      const scope = { ...evidence, source:attempted, checked_at:sub.observed_at, as_of:sub.observed_at,
        primary_registry_lookup:{ source:url, status:404 },
        attribution:'Contains data under the Norwegian Licence for Open Government Data (NLOD 2.0) distributed by Brønnøysundregistrene; registry fields selected and reformatted.' };
      if (sub.status === 404) {
        return response({ ...base, ...scope, valid:false, vat_valid:false, found:false, verdict:'Invalid',
          summary:`${vat_number}: neither an organization nor a sub-entity record for this number was found in Brønnøysundregistrene. VAT validity is not sanctions clearance.` });
      }
      const unit = sub.data;
      if (sub.status !== 200 || unit?.organisasjonsnummer !== no[1] ||
          typeof unit.registrertIMvaregisteret !== 'boolean' || typeof unit.navn !== 'string' ||
          !unit.navn.trim() || unit.navn.length > 256 || typeof unit.overordnetEnhet !== 'string' ||
          !/^\d{9}$/.test(unit.overordnetEnhet) || unit.overordnetEnhet === no[1] || unit.slettedato != null) {
        throw new Error('Sub-entity registry response lacks a current exact identifier, parent, name or VAT boolean');
      }
      const valid = unit.registrertIMvaregisteret;
      return response({ ...base, ...scope, valid, vat_valid:valid, found:true, registered_in_vat:valid,
        registered_name:unit.navn, registration_number:no[1], parent_registration_number:unit.overordnetEnhet,
        registry_record_type:'sub_entity', validation_scope:'Domestic VAT flag on the exact sub-entity record only; no parent VAT, legal-entity identity or legal clearance inferred',
        verdict:valid ? 'Valid VAT number' : 'Not VAT registered',
        field_provenance:{ valid:{ source:attempted, path:'registrertIMvaregisteret' },
          registered_name:{ source:attempted, path:'navn' }, parent_registration_number:{ source:attempted, path:'overordnetEnhet' } },
        summary:`${vat_number} is ${valid ? 'VAT registered' : 'not VAT registered'} on the exact Brønnøysundregistrene sub-entity record for ${unit.navn}. This does not establish the parent's VAT status, vendor legal identity or invoice eligibility. No sanctions check was performed.` });
    }
    if (data?.organisasjonsnummer !== no[1] || typeof data?.registrertIMvaregisteret !== "boolean" || typeof data?.navn !== "string") {
      throw new Error("Registry response lacks a matching identifier, legal name or VAT boolean");
    }
    const valid = data.registrertIMvaregisteret;
    const a = data.forretningsadresse;
    const address = a ? [...(a.adresse || []), [a.postnummer, a.poststed].filter(Boolean).join(" "), a.land].filter(Boolean).join(", ") : null;
    const identity_match = identityNameKey(vendor) === identityNameKey(data.navn);
    return response({ ...base, ...evidence, valid, vat_valid: valid, found: true,
      registered_name: data.navn, legal_name: data.navn, registered_address: address,
      identity_match, identity_name_basis: "current_primary_legal_name_nfc_case_whitespace",
      identity_match_scope: "Name-string equivalence only; not legal-entity identity clearance",
      registration_number: data.organisasjonsnummer,
      registered_in_vat: valid, attribution, verdict: valid ? "Valid VAT number" : "Not VAT registered",
      field_provenance: { valid: { source: url, path: "registrertIMvaregisteret" },
        registered_name: { source: url, path: "navn" }, registered_address: { source: url, path: "forretningsadresse", transformation: "address lines, postal code and city, country" } },
      summary: `${vat_number} is ${valid ? "VAT registered" : "not VAT registered"} in Brønnøysundregistrene for ${data.navn}${address ? `, ${address}` : ""}. ${identity_match ? "The supplied vendor name matches the registered name." : "The supplied vendor name does not exactly match the registered name; identifier validity does not establish this vendor's identity."} No sanctions check was performed.` });
  } catch (e) {
    CACHE.delete(attempted);
    return response({ ...base, source: attempted, error: "The registry could not complete VAT validation; no validity boolean is asserted", code: "upstream_unavailable", detail: String(e.message).slice(0, 160) }, 503);
  }
}
