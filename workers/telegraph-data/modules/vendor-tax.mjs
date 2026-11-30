// National VAT evidence for resolved name/LEI requests. GLEIF provides the
// registration identifier, never the VAT boolean. Confirm name and ID again
// with the national source before associating its VAT status with this vendor.
import { verifyVat } from './vat.mjs';
import { identityNameKey, resolveVendorIdentity } from './vendor-identity.mjs';
import { enrichPolishNativeVat } from './vendor-tax-poland.mjs';
import { finnishAuxiliaryMatch, isFinnishAuxiliaryType, auxiliaryNameBasis, auxiliaryNameScope, auxiliaryNameLabel } from './vendor-finnish-auxiliary.mjs';

// An explicit LEI can identify a Finnish record whose GLEIF primary name is
// different from a registered parallel name. Confirm the association in PRH;
// never infer aliases, translate names, or select an ambiguous search candidate.
export async function confirmFinnishParallelName(identity, suppliedName, check = verifyVat) {
  if (!identity?.selected || identity.ambiguous || identity.selection_basis !== 'explicit_lei_record' || !suppliedName) return null;
  return checkFinnishName(identity, suppliedName, check);
}

async function checkFinnishName(identity, suppliedName, check) {
  const entity = identity.rec?.attributes?.entity;
  if (entity?.jurisdiction !== 'FI' || entity.registeredAt?.id !== 'RA000188' ||
      !/^\d{7}-\d$/.test(entity.registeredAs || '') ||
      identityNameKey(suppliedName) === identityNameKey(entity.legalName?.name)) return null;
  let result;
  try { result = await check({vendor:suppliedName, vat_number:'FI' + entity.registeredAs.replace('-', '')}); }
  catch { return null; }
  const vat = result?.body;
  if (result?.status !== 200 || typeof vat?.valid !== 'boolean' || vat.found !== true ||
      vat.identity_match !== true || vat.registered_name_is_current !== true ||
      vat.registration_number !== entity.registeredAs ||
      identityNameKey(vat.registered_name) !== identityNameKey(entity.legalName?.name) ||
      !(['2','3','4'].includes(vat.identity_name_record?.type)) ||
      vat.identity_name_basis !== (isFinnishAuxiliaryType(vat.identity_name_record.type) ? auxiliaryNameBasis(vat.identity_name_record.type) : 'current_registered_parallel_name_nfc_case_whitespace') ||
      identityNameKey(vat.identity_matched_name) !== identityNameKey(suppliedName)) return null;
  return {result, evidence:{...vat.identity_name_record,
    basis:vat.identity_name_basis, business_id:vat.registration_number,
    primary_name:vat.registered_name, checked_at:vat.checked_at,
    scope:isFinnishAuxiliaryType(vat.identity_name_record.type) ? auxiliaryNameScope(vat.identity_name_record.type) : 'Exact registered parallel-name association to this Finnish Business ID; not sanctions or legal clearance'}};
}

const PRH = 'https://avoindata.prh.fi/opendata-ytj-api/v3/companies';
function datedName(n, today) {
  const d = n?.registrationDate;
  return n?.version === 1 && n.source === '1' && !n.endDate &&
    typeof n.name === 'string' && n.name.trim() &&
    typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d && d <= today;
}

async function nationalRegisteredName(company, name, primary, suppliedName, source, observed, total, check, primaryGleifLookup=null) {
  const result = await check({vendor:suppliedName,
    vat_number:'FI' + company.businessId.value.replace('-', '')});
  const vat = result?.body;
  const isParallel = name.type === '2';
  const isAuxiliary = isFinnishAuxiliaryType(name.type);
  if (result?.status !== 200 || typeof vat?.valid !== 'boolean' ||
      vat.found !== true || vat.identity_match !== true ||
      vat.registered_name_is_current !== true ||
      vat.registration_number !== company.businessId.value ||
      identityNameKey(vat.registered_name) !== identityNameKey(primary.name) ||
      vat.identity_name_basis !== (isAuxiliary ? auxiliaryNameBasis(name.type) : isParallel
        ? 'current_registered_parallel_name_nfc_case_whitespace'
        : 'current_primary_legal_name_nfc_case_whitespace')) return null;
  if ((isParallel || isAuxiliary) && (vat.identity_name_record?.type !== name.type ||
      vat.identity_name_record.version !== 1 || vat.identity_name_record.source_code !== '1' ||
      vat.identity_name_record.registration_date !== name.registrationDate ||
      identityNameKey(vat.identity_name_record.name) !== identityNameKey(name.name) ||
      identityNameKey(vat.identity_matched_name) !== identityNameKey(suppliedName))) return null;
  return {national_registry:{result, evidence:{
    name:name.name, type:name.type, version:name.version,
    registration_date:name.registrationDate, source_code:name.source,
    business_id:company.businessId.value, primary_name:primary.name,
    name_search_source:source, name_search_observed_at:observed,
    name_search_total:total, name_search_complete:true,
    source:vat.source, checked_at:vat.checked_at,
    ...(primaryGleifLookup ? {primary_gleif_lookup:primaryGleifLookup} : {}),
    identifier_origin:isAuxiliary
      ? `Unique exact current PRH registered ${auxiliaryNameLabel(name.type)} search, rechecked by exact Business ID; not supplied by caller`
      : isParallel
      ? 'Unique exact current PRH registered parallel-name search, rechecked by exact Business ID; not supplied by caller'
      : 'Unique exact current PRH primary-name search, rechecked by exact Business ID; not supplied by caller',
    scope:isAuxiliary ? auxiliaryNameScope(name.type) : 'Finnish registered-name association only; not a globally unique identity, LEI, sanctions or legal clearance'}}};
}

// A full-text GLEIF candidate never establishes an alternative name. For a
// name-only request, independently retrieve the national name index and require
// a complete bounded result, one exact current registered name association,
// a unique current primary name, an exact GLEIF primary identity and an exact-ID
// national recheck. Auxiliary names and their source-published translations
// require allowAuxiliary and retain their limited scope; former names decline.
export async function resolveFinnishParallelName(suppliedName, fetchJson, check = verifyVat, {allowAuxiliary=false}={}) {
  if (!suppliedName || suppliedName.length > 256) return null;
  const source = PRH + '?' + new URLSearchParams({name:suppliedName});
  try {
    const document = await fetchJson(source, 7000);
    const observed = new Date().toISOString();
    const today = new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Helsinki', year:'numeric', month:'2-digit', day:'2-digit'}).format(new Date(observed));
    const rows = document?.companies;
    if (!Array.isArray(rows) || !Number.isInteger(document.totalResults) ||
        !rows.length || rows.length > 100 || document.totalResults !== rows.length ||
        new Set(rows.map(c => c?.businessId?.value)).size !== rows.length ||
        rows.some(c => !/^\d{7}-\d$/.test(c?.businessId?.value || '') || !Array.isArray(c.names))) return null;
    const matches = rows.flatMap(company => company.names.filter(n =>
      (['1','2'].includes(n.type) || allowAuxiliary && isFinnishAuxiliaryType(n.type)) && datedName(n, today) &&
      identityNameKey(n.name) === identityNameKey(suppliedName)).map(name => ({company, name})));
    if (matches.length !== 1) return null;
    const {company, name} = matches[0];
    if (isFinnishAuxiliaryType(name.type) && finnishAuxiliaryMatch(company,company.businessId.value,today,suppliedName) !== name) return null;
    const primary = company.names.filter(n => n.type === '1' && datedName(n, today));
    if (primary.length !== 1) return null;
    if (name.type === '1') {
      // LEI coverage is not universal. A unique current primary name in the
      // complete national search can establish Finnish registered-name/VAT
      // evidence without fabricating a GLEIF record, LEI or global identity.
      return await nationalRegisteredName(company, name, primary[0], suppliedName,
        source, observed, document.totalResults, check);
    }
    const identity = await resolveVendorIdentity(primary[0].name, null, fetchJson);
    // Some companies have no resolved LEI for either registered name. A
    // complete unique PRH parallel-name association still supports domestic
    // VAT evidence. Keep LEI/global identity unknown, and do not use this path
    // to override competing, incomplete or conflicting GLEIF candidates.
    if (identity === null) return await nationalRegisteredName(company, name, primary[0],
      suppliedName, source, observed, document.totalResults, check);
    // A complete GLEIF retrieval consisting solely of *different* Finnish
    // Business IDs does not contradict the independent exact PRH association.
    // Preserve national registration only, including the unrelated candidates;
    // never select or attach their LEIs to this vendor. Missing identifiers,
    // competing exact names and truncated candidate diagnostics still decline.
    if ((name.type === '2' || isFinnishAuxiliaryType(name.type)) && !identity.selected && identity.ambiguous && identity.search_complete &&
        identity.exact_match_count === 0 && identity.match_count === identity.candidates.length &&
        identity.candidates.length > 0 && identity.candidates.every(c =>
          c.jurisdiction === 'FI' && c.registration_authority === 'RA000188' &&
          /^\d{7}-\d$/.test(c.registration_number || '') && c.registration_number !== company.businessId.value &&
          identityNameKey(c.legal_name) !== identityNameKey(primary[0].name))) {
      return await nationalRegisteredName(company,name,primary[0],suppliedName,
        source,observed,document.totalResults,check,{
          status:'unresolved_unrelated_complete_candidates',source:identity.registry_source,
          observed_at:identity.registry_observed_at,search_complete:true,
          candidates:identity.candidates,identity_confirmed:false,
          scope:'These GLEIF candidates have different exact Finnish Business IDs; none is attributed to this PRH vendor'});
    }
    const entity = identity?.rec?.attributes?.entity;
    if (!identity?.selected || identity.ambiguous || !identity.search_complete ||
        entity?.jurisdiction !== 'FI' || entity.registeredAt?.id !== 'RA000188' ||
        entity.registeredAs !== company.businessId.value ||
        identityNameKey(entity.legalName?.name) !== identityNameKey(primary[0].name)) return null;
    const parallelName = await checkFinnishName(identity, suppliedName, check);
    if (!parallelName || parallelName.evidence.registration_date !== name.registrationDate) return null;
    return {identity:{...identity, selection_basis:isFinnishAuxiliaryType(name.type)
        ? name.type === '4' ? 'national_registered_auxiliary_name_translation_then_exact_gleif_identity' : 'national_registered_auxiliary_name_then_exact_gleif_identity'
        : 'national_registered_parallel_name_then_exact_gleif_identity'},
      parallelName:{...parallelName, evidence:{...parallelName.evidence,
        name_search_source:source, name_search_observed_at:observed,
        name_search_total:document.totalResults, name_search_complete:true,
        primary_name_source:identity.registry_source,
        identifier_origin:`Exact current PRH ${isFinnishAuxiliaryType(name.type) ? auxiliaryNameLabel(name.type) : 'parallel company name'} record, corroborated against GLEIF and PRH exact Business ID; not supplied by caller`}}};
  } catch {
    return null; // Failed, incomplete or conflicting sources do not change the original result.
  }
}

export function nationalIdentifier(body) {
  if (!body?.found || body.identity_ambiguous !== false || !body.lei ||
      !body.legal_name || !body.registration_number) return null;
  const id = String(body.registration_number).trim();
  const authority = body.registration_authority;
  if (body.jurisdiction === 'NO' && ['RA000472', 'RA000473'].includes(authority)) {
    const digits = id.replace(/\s+/g, '');
    if (/^\d{9}$/.test(digits)) return {number:digits, vat:'NO' + digits,
      country:'NO', publisher:'Brønnøysundregistrene'};
  }
  if (body.jurisdiction === 'FI' && authority === 'RA000188' && /^\d{7}-\d$/.test(id)) {
    return {number:id, vat:'FI' + id.replace('-', ''), country:'FI', publisher:'PRH/YTJ'};
  }
  return null;
}

export async function enrichNativeVat(body, check = verifyVat) {
  if (body?.jurisdiction === 'PL') return enrichPolishNativeVat(body, check);
  const identifier = nationalIdentifier(body);
  if (!identifier) return body;
  const provenance = {
    identifier_origin:'GLEIF registration identifier; not supplied by caller',
    gleif_source:body.registry_source,
    gleif_observed_at:body.registry_observed_at,
    registration_authority:body.registration_authority,
    registration_number:identifier.number,
    lookup_identifier:identifier.vat,
    identifier_transformation:identifier.country === 'NO'
      ? 'Remove spaces from nine-digit Norwegian organization number; prepend NO'
      : 'Remove dash from Finnish Business ID; prepend FI',
    scope:identifier.country === 'NO'
      ? 'Norwegian domestic VAT registration, independent of sanctions, ownership or legal clearance'
      : 'Finnish domestic VAT-liability registration, not VIES cross-border validity, sanctions, ownership or legal clearance'
  };
  let result;
  try { result = await check({vendor:body.legal_name, vat_number:identifier.vat}); }
  catch { result = {status:503, body:{code:'upstream_unavailable'}}; }
  const vat = result?.body;
  const confirmed = result?.status === 200 && typeof vat?.valid === 'boolean' &&
    vat.found === true && vat.identity_match === true && vat.registered_name_is_current !== false &&
    vat.registration_number === identifier.number &&
    identityNameKey(vat.registered_name) === identityNameKey(body.legal_name);
  if (!confirmed) {
    return {...body, tax_verification:{...provenance, status:'inconclusive',
      source:vat?.source || null, checked_at:vat?.checked_at || null,
      reason:vat?.code || 'National source did not confirm the same current legal name and registration identifier'},
      summary:body.summary + ' Domestic VAT registration could not be established for the resolved identity; no VAT-validity claim is made.'};
  }
  // No sanctions fields or identity/LEI verdicts are overwritten by tax status.
  return {...body,
    vendor:body.legal_name, vat_number:identifier.vat,
    vat_number_origin:provenance.identifier_origin,
    valid:vat.valid, vat_valid:vat.valid, validation_scope:provenance.scope,
    registered_name:vat.registered_name, registered_address:vat.registered_address,
    gleif_registered_address:body.registered_address,
    tax_verification:{...provenance, status:'confirmed', source:vat.source,
      checked_at:vat.checked_at, field_provenance:vat.field_provenance,
      registered_address_type:vat.registered_address_type || null,
      vat_register_entries:vat.vat_register_entries || null,
      identity_name_record:vat.identity_name_record || null,
      attribution:vat.attribution, licence:vat.licence || 'NLOD 2.0'},
    summary:`Domestic VAT: ${identifier.vat} is ${vat.valid ? 'registered' : 'not registered'} for ${vat.registered_name} in ${identifier.publisher} (observed ${vat.checked_at}). The identifier was obtained from GLEIF and its current name and ID confirmed in the national register; it was not supplied by the caller. ` + body.summary};
}
