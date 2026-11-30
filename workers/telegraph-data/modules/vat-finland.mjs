// Official PRH/YTJ records (CC BY 4.0). Domestic VAT registration only.
// Codes and FI-to-Business-ID conversion are from fetched PRH/Vero documentation.
import { identityNameKey } from './vendor-identity.mjs';
import { finnishAuxiliaryMatch, auxiliaryNameBasis, auxiliaryNameScope, auxiliaryNameLabel } from './vendor-finnish-auxiliary.mjs';
const ROOT = 'https://avoindata.prh.fi/opendata-ytj-api/v3/companies';
const INFO = 'https://avoindata.prh.fi/en/info/swagger-ui';
const CODES = 'https://avoindata.prh.fi/opendata-ytj-api/v3/description?code=REK_KDI&lang=EN';
const NAME_CODES = 'https://avoindata.prh.fi/opendata-ytj-api/v3/description?code=TLAJI&lang=EN';
const LIABLE = new Set(['80', '82', '83', '84', '86', '88']);
const KNOWN = new Set([...LIABLE, '85', '87', '99', 'P84', 'V80']);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const CREDIT = 'Contains Finnish Patent and Registration Office (PRH) / Finnish Business Information System (YTJ) data under Creative Commons Attribution 4.0 International. Legal name, address and Tax Administration VAT-register entries selected and reformatted; source: ' + INFO;

function validDate(s) {
  return typeof s === 'string' && DATE.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
}

export function finnishRegistration(company, businessId, today) {
  if (company?.businessId?.value !== businessId || !Array.isArray(company.names) ||
      !Array.isArray(company.registeredEntries) || !validDate(today)) {
    throw new Error('PRH lacks a matching identifier, names, register entries or valid observation date');
  }
  const primary = company.names.filter(n => n.type === '1' && typeof n.name === 'string' && n.name.trim());
  const currentNames = primary.filter(n => n.version === 1 && !n.endDate);
  // A ceased company can have only a former name. Mark it explicitly as historical.
  const formerNames = primary.filter(n => n.version === 1 && validDate(n.endDate) && n.endDate < today);
  const names = currentNames.length ? currentNames : formerNames;
  if (names.length !== 1) throw new Error('PRH legal name is absent or ambiguous');
  const entries = company.registeredEntries.filter(r => r.register === '6' && r.authority === '1');
  for (const r of entries) {
    if (!KNOWN.has(r.type) || !validDate(r.registrationDate) ||
        (r.endDate && (!validDate(r.endDate) || r.endDate < r.registrationDate))) {
      throw new Error('Unrecognized or malformed PRH VAT-register entry');
    }
  }
  const active = entries.filter(r => r.registrationDate <= today && (!r.endDate || r.endDate >= today));
  if (active.some(r => r.type === '99')) throw new Error('PRH reports an incorrect VAT-register line');
  const liable = active.filter(r => LIABLE.has(r.type));
  let valid = null;
  if (liable.length) valid = true;
  else if (!active.length && entries.some(r => LIABLE.has(r.type) && r.endDate && r.endDate < today)) valid = false;
  // Missing data and notification/group-only entries never imply invalid VAT.
  // Type 2 is a registered parallel company name, unlike auxiliary/trading
  // names (3/4) or prior versions. Only dated, current Trade Register records
  // can establish an exact name association with the same Business ID.
  const parallelNames = currentNames.length === 1 ? company.names.filter(n =>
    n.type === '2' && n.version === 1 && n.source === '1' && !n.endDate &&
    typeof n.name === 'string' && n.name.trim() &&
    validDate(n.registrationDate) && n.registrationDate <= today) : [];
  return {valid, legal_name:names[0].name, name_is_current:currentNames.length === 1,
    parallel_names:parallelNames,
    active_entries:active, supporting_entries:liable.length ? liable : entries,
    last_modified:company.lastModified || null};
}

function address(company) {
  const current = company.addresses?.filter(a => !a.endDate) || [];
  const visiting = current.filter(a => a.type === 1);
  const rows = visiting.length ? visiting : current.filter(a => a.type === 2);
  if (rows.length !== 1) return {value:null,type:null};
  const a = rows[0];
  const type = a.type === 1 ? 'visiting' : 'postal';
  if (a.freeAddress) return {value:a.freeAddress.replace(/_/g, ' '),type};
  const city = a.postOffices?.find(p => p.languageCode === '1')?.city || a.postOffices?.[0]?.city;
  const street = [a.street, a.buildingNumber, a.entrance, a.apartmentNumber, a.apartmentIdSuffix].filter(Boolean).join(' ');
  return {value:[a.co ? 'c/o ' + a.co : null, a.postOfficeBox ? 'PO Box ' + a.postOfficeBox : null,
    street, [a.postCode, city].filter(Boolean).join(' '), a.country || 'FI'].filter(Boolean).join(', ') || null,type};
}

export async function verifyFinnishVat(base, vat, read) {
  const digits = vat.slice(2), businessId = digits.slice(0, 7) + '-' + digits[7];
  const url = ROOT + '?' + new URLSearchParams({businessId});
  const scope = 'Finnish domestic VAT-liability registration in PRH/YTJ; not VIES cross-border validity, sanctions or vendor identity clearance';
  try {
    const source = await read(url);
    const data = source.data;
    const evidence = {source:url, checked_at:source.observed_at, as_of:source.observed_at,
      normalized_vat_number:vat, registration_number:businessId, validation_scope:scope,
      sanctions_checked:false, attribution:CREDIT, licence:'CC BY 4.0'};
    if (source.status === 404 || data?.totalResults === 0 && Array.isArray(data.companies) && !data.companies.length) {
      return {status:422, body:{...base, ...evidence, found:false, code:'inconclusive_registry_scope',
        error:'No PRH open-data record. This API excludes private traders and some other entities; absence does not establish invalid VAT'}};
    }
    if (data?.totalResults !== 1 || !Array.isArray(data.companies) || data.companies.length !== 1) {
      throw new Error('PRH returned an incomplete or ambiguous exact-ID result');
    }
    const company = data.companies[0];
    const today = new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Helsinki', year:'numeric', month:'2-digit', day:'2-digit'}).format(new Date(source.observed_at));
    const result = finnishRegistration(company, businessId, today);
    const registeredAddress = address(company);
    const primaryMatch = result.name_is_current && identityNameKey(base.vendor) === identityNameKey(result.legal_name);
    const parallelMatches = result.parallel_names.filter(n => identityNameKey(n.name) === identityNameKey(base.vendor));
    const parallelMatch = !primaryMatch && parallelMatches.length === 1 ? parallelMatches[0] : null;
    const auxiliaryMatch = !primaryMatch && !parallelMatch
      ? finnishAuxiliaryMatch(company,businessId,today,base.vendor) : null;
    const matchedRecord = parallelMatch || auxiliaryMatch;
    const details = {registered_name:result.legal_name, legal_name:result.legal_name,
      registered_address:registeredAddress.value, registered_address_type:registeredAddress.type,
      registered_name_is_current:result.name_is_current,
      identity_match:primaryMatch || Boolean(matchedRecord),
      identity_name_basis:auxiliaryMatch ? auxiliaryNameBasis(auxiliaryMatch.type) : parallelMatch ? 'current_registered_parallel_name_nfc_case_whitespace' : 'current_primary_legal_name_nfc_case_whitespace',
      identity_matched_name:primaryMatch ? result.legal_name : matchedRecord?.name || null,
      identity_name_record:matchedRecord ? {name:matchedRecord.name, type:matchedRecord.type,
        version:matchedRecord.version, registration_date:matchedRecord.registrationDate,
        source_code:matchedRecord.source, source:url, code_dictionary:NAME_CODES,
        ...(auxiliaryMatch ? {jurisdiction:'FI',business_id:businessId,primary_name:result.legal_name,
          observed_at:source.observed_at,scope:auxiliaryNameScope(auxiliaryMatch.type)} : {})} : null,
      identity_match_scope:auxiliaryMatch ? auxiliaryNameScope(auxiliaryMatch.type) : 'Name-string equivalence only; not legal-entity identity clearance',
      ...(auxiliaryMatch ? {review_required:true,primary_legal_name_match:false} : {}),
      upstream_last_modified:result.last_modified, registry_observation_date:today,
      vat_register_entries:result.supporting_entries};
    if (result.valid === null) {
      return {status:422, body:{...base, ...evidence, ...details, found:true, code:'inconclusive_vat_registration',
        error:'The registry does not establish current domestic VAT liability. Notification-only or group entries and absent VAT history are not asserted as a validity boolean'}};
    }
    const label = result.valid ? 'VAT registered' : 'not currently VAT registered';
    return {status:200, body:{...base, ...evidence, ...details, found:true, valid:result.valid,
      vat_valid:result.valid, registered_in_vat:result.valid, verdict:result.valid ? 'Valid VAT number' : 'Not VAT registered',
      summary:`${base.vat_number} is ${label} for ${result.legal_name} in the Finnish PRH/YTJ domestic VAT-liability register as observed ${source.observed_at}. ` +
        (auxiliaryMatch ? `The supplied name exactly matches current PRH ${auxiliaryNameLabel(auxiliaryMatch.type)} ${auxiliaryMatch.name}, registered ${auxiliaryMatch.registrationDate} to Business ID ${businessId} in FI; the primary legal name remains ${result.legal_name}. This limited registered-name association does not establish authorized activities or legal clearance. ` : parallelMatch ? `The supplied vendor name exactly matches the current registered parallel company name ${parallelMatch.name}. ` : details.identity_match ? 'The supplied vendor name exactly matches the current registered name. ' : 'The supplied name is not an exact current registered-name match; identifier validity does not establish this vendor identity. ') +
        'This is not a VIES cross-border validation or a sanctions check.',
      field_provenance:{valid:{source:url, path:'companies.0.registeredEntries',
        transformation:'Tax Administration authority 1 / register 6; explicit VAT-liability codes and Helsinki observation date; ended entries excluded', code_dictionary:CODES},
        registered_name:{source:url,path:'companies.0.names',transformation:'Unique version-1 primary name; former names explicitly marked'},
        registered_address:{source:url,path:'companies.0.addresses',transformation:'Unique current visiting address, otherwise unique current postal address; postal code, city and country; address type retained'}}}};
  } catch (e) {
    return {status:503, body:{...base, source:url, code:'upstream_unavailable',
      error:'PRH could not complete domestic VAT validation; no validity boolean is asserted', detail:String(e.message).slice(0,160)}};
  }
}
