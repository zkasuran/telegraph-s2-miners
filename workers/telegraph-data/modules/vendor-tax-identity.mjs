// The tax route must not silently discard a caller's explicit LEI. Join exact
// public registration identifiers and dated national names, never name alone.
import { identityNameKey, resolveVendorIdentity } from './vendor-identity.mjs';
import { datedNorwegianNameLink } from './vendor-name-history.mjs';

export function taxLeiError(value) {
  return value != null && !/^[A-Z0-9]{18}\d{2}$/i.test(String(value).trim())
    ? {code:'invalid_params',error:'lei must be one 20-character Legal Entity Identifier'} : null;
}

export async function verifyTaxIdentity(result, value, fetchJson) {
  if (value == null || result.status !== 200) return result;
  const lei=String(value).trim().toUpperCase(), vat=result.body;
  const requested={vendor:vat.vendor,vat_number:vat.vat_number,lei};
  const taxEvidence={source:vat.source,observed_at:vat.checked_at,
    registration_number:vat.registration_number,registered_name:vat.registered_name,
    registered_address:vat.registered_address,number_valid:vat.valid,
    normalized_vat_number:vat.normalized_vat_number,
    identity_name_basis:vat.identity_name_basis,
    identity_name_record:vat.identity_name_record || null,
    scope:vat.validation_scope || 'Norwegian domestic VAT registration; not sanctions or legal clearance',
    attribution:vat.attribution,licence:vat.licence || 'NLOD 2.0'};
  const decline=(status,code,message,evidence,match=null)=>({status,body:{
    intent:'VENDOR_VERIFY_GENERAL',...requested,code,error:message,
    verified:false,review_required:true,lei_identity_match:match,
    tax_identifier_evidence:taxEvidence,lei_identity_evidence:evidence || null,
    summary:message+' The tax-register observation is retained separately; no VAT-validity boolean is attributed to the conflicted or unresolved requested identity.',
    attribution:vat.attribution+' GLEIF Global LEI Index data: CC0.',as_of:vat.as_of}});
  let identity;
  try { identity=await resolveVendorIdentity('',lei,fetchJson); }
  catch { return decline(503,'identity_source_unavailable','GLEIF could not confirm the supplied LEI; no combined identity verification is asserted.'); }
  if (!identity?.selected || identity.ambiguous) return decline(422,'inconclusive_lei_identity','The supplied LEI does not resolve to a confirmed GLEIF record.');
  const e=identity.rec.attributes.entity;
  const evidence={lei,legal_name:e.legalName.name,jurisdiction:e.jurisdiction,
    registration_authority:e.registeredAt?.id || null,registration_number:e.registeredAs || null,
    entity_status:e.status || null,lei_registration_status:identity.rec.attributes.registration.status || null,
    source:identity.registry_source,observed_at:identity.registry_observed_at,
    record_last_updated:identity.rec.attributes.registration.lastUpdateDate || null,licence:'CC0'};
  const country=String(vat.normalized_vat_number || '').slice(0,2);
  if (e.jurisdiction !== country) {
    // Different jurisdiction/name strings cannot disprove entity identity.
    // A foreign entity may have domestic VAT: no supported cross-border link
    // means unknown whether names agree or differ, never a false identity match.
    return decline(422,'inconclusive_cross_border_association',
      'The LEI formation jurisdiction differs from the tax identifier country; no documented cross-border registration link is available.',evidence);
  }
  let number;
  if (country==='NO' && ['RA000472','RA000473'].includes(e.registeredAt?.id)) {
    const compact=String(e.registeredAs || '').replace(/\s+/g,'');
    if (/^\d{9}$/.test(compact)) number=compact;
  } else if (country==='FI' && e.registeredAt?.id==='RA000188' && /^\d{7}-\d$/.test(e.registeredAs || '')) {
    number=e.registeredAs;
  } else if (country==='PL' && e.registeredAt?.id==='RA000484' && /^\d{10}$/.test(e.registeredAs || '') && /^\d{10}$/.test(vat.krs || '')) {
    number=e.registeredAs;
  }
  if (!number) return decline(422,'inconclusive_registration_association',
    'No supported exact national registration-identifier association is present for this LEI.',evidence);
  const nationalNumber=country==='PL' ? vat.krs : vat.registration_number;
  if (number!==nationalNumber) return decline(409,'vendor_identity_conflict',
    'The supplied LEI and tax register identify different national registration numbers.',evidence,false);
  if (vat.found!==true || vat.registered_name_is_current===false || vat.identity_match!==true) {
    return decline(422,'inconclusive_vendor_name_association',
      'The supplied vendor name is not confirmed as the current national registered name; matching registration identifiers do not resolve this caller-name association.',evidence);
  }
  let historicalLink=null;
  if (identityNameKey(e.legalName.name)!==identityNameKey(vat.registered_name)) {
    if (country==='NO') {
      const source='https://data.brreg.no/enhetsregisteret/api/enheter/'+nationalNumber;
      if (vat.source===source) {
        try {
          const document=await fetchJson(source,8000,{accept:'application/json'});
          const observedAt=new Date().toISOString();
          const link=datedNorwegianNameLink(document,vat,e,evidence.record_last_updated,observedAt);
          if (link) historicalLink={...link,source,observed_at:observedAt,
            source_paths:['organisasjonsnummer','navn','historiskeNavn','registrertIMvaregisteret'],licence:'NLOD 2.0'};
        } catch { /* Source absence never creates a historical-name link. */ }
      }
    }
    if (!historicalLink) return decline(422,'inconclusive_lei_name_association',
      'The national and LEI name strings differ for the same registration identifier; no unambiguous dated former-name link is verified. Entity identity remains unknown.',evidence);
  }
  return {status:200,body:{...vat,lei,lei_identity_match:true,
    lei_identity_evidence:evidence,
    ...(historicalLink ? {lei_name_history_evidence:historicalLink,
      lei_identity_basis:historicalLink.basis} : {}),
    lei_identity_scope:historicalLink
      ? 'Exact GLEIF/national registration-identifier association through a dated national former-name record; not LEI renewal, sanctions, creditworthiness or legal clearance'
      : 'Exact GLEIF/national registration-identifier and current registered-name association; not sanctions, creditworthiness or legal clearance',
    summary:vat.summary+(historicalLink
      ? ' A dated BRREG former-name record links the older LEI legal name to this exact national registration identifier. The published LEI registration status remains '+evidence.lei_registration_status+'; no current LEI renewal or legal clearance is inferred.'
       : ' The supplied LEI also agrees with the exact national registration identifier and current primary legal name. Registered Finnish parallel or auxiliary name associations are accepted only through the dated PRH name record; auxiliary names remain distinct from the primary legal name.'),
    attribution:vat.attribution+' GLEIF Global LEI Index data: CC0.'}};
}
