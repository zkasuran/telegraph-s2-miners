// NLOD 2.0 Brønnøysundregistrene bounded current registered-name evidence.
// Retrieval is not identity clearance. No LEI or VAT identifier is guessed.
import { verifyVat } from './vat.mjs';
import { identityNameKey } from './vendor-identity.mjs';

const ROOT = 'https://data.brreg.no/enhetsregisteret/api/enheter';
function currentRegistration(row, today, form) {
  const date = row?.registreringsdatoEnhetsregisteret;
  return typeof form === 'string' && /^[A-Z]{2,6}$/.test(form) &&
    row?.organisasjonsform?.kode === form && !row.slettedato &&
    typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0,10) === date && date <= today;
}

export async function resolveNorwegianRegisteredName(name, fetchJson, check = verifyVat) {
  // Registered names need not end in a corporate-form abbreviation (for
  // example foundations and public bodies). Retrieve the literal name, then
  // obtain its actual form from the unique source record, never from a guess.
  // Preserve existing recognized-suffix conflict rejection. The documented
  // name-search maximum is 180 characters; no unbounded/general search.
  if (typeof name !== 'string' || !name.trim() || name.length > 180) return null;
  const expectedForm = name.match(/(?:^|\s)(AS|SA|DA|ANS|ASA|IKS|SF|NUF)$/i)?.[1].toUpperCase();
  const source = ROOT + '?' + new URLSearchParams({navn:name,
    navnMetodeForSoek:'FORTLOEPENDE',size:'100'});
  try {
    const document = await fetchJson(source,7000);
    const observed = new Date().toISOString();
    const today = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Oslo',
      year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(observed));
    const rows = document?._embedded?.enheter;
    const page = document?.page;
    if (!Array.isArray(rows) || !rows.length || rows.length > 100 ||
        page?.number !== 0 || page.size !== 100 || page.totalPages !== 1 ||
        !Number.isInteger(page.totalElements) || page.totalElements !== rows.length ||
        document._links?.next || new Set(rows.map(r => r?.organisasjonsnummer)).size !== rows.length ||
        rows.some(r => !/^\d{9}$/.test(r?.organisasjonsnummer || '') ||
          typeof r.navn !== 'string' || !r.navn.trim())) return null;
    // Count every exact current name, including incompatible legal forms or
    // invalid dates; a malformed conflicting record cannot be discarded.
    const exact = rows.filter(r => identityNameKey(r.navn) === identityNameKey(name));
    if (exact.length !== 1) return null;
    const row = exact[0];
    const form = row.organisasjonsform?.kode;
    if ((expectedForm && form !== expectedForm) || !currentRegistration(row,today,form)) return null;
    const currentSource = ROOT + '/' + row.organisasjonsnummer;
    const current = await fetchJson(currentSource,7000);
    const currentObserved = new Date().toISOString();
    if (!currentRegistration(current,today,form) || current.organisasjonsnummer !== row.organisasjonsnummer ||
        identityNameKey(current.navn) !== identityNameKey(row.navn) ||
        current.registreringsdatoEnhetsregisteret !== row.registreringsdatoEnhetsregisteret ||
        typeof current.registrertIMvaregisteret !== 'boolean') return null;
    // The exact-ID document has just been fetched and checked above. Reuse that
    // observation in the same VAT validator, rather than issue a third request
    // to the same URL (or select an older cached VAT observation). This reader
    // is internal-only and can supply only the already checked exact source.
    const result = await check({vendor:name,vat_number:'NO'+row.organisasjonsnummer}, async url => {
      if (url !== currentSource) throw new Error('Unexpected Norwegian registry source');
      return {data:current,status:200,observed_at:currentObserved};
    });
    const vat = result?.body;
    if (result?.status !== 200 || vat?.found !== true || typeof vat.valid !== 'boolean' ||
        vat.valid !== current.registrertIMvaregisteret ||
        vat.identity_match !== true || vat.registration_number !== row.organisasjonsnummer ||
        identityNameKey(vat.registered_name) !== identityNameKey(row.navn) ||
        vat.identity_name_basis !== 'current_primary_legal_name_nfc_case_whitespace') return null;
    return {national_registry:{result,evidence:{
      name:row.navn, type:'1', registration_date:row.registreringsdatoEnhetsregisteret,
      registration_number:row.organisasjonsnummer, jurisdiction:'NO',
      publisher:'Brønnøysundregistrene', registration_authority:'Brønnøysundregistrene',
      legal_form:row.organisasjonsform.kode, name_search_source:source,
      current_record_source:currentSource,current_record_observed_at:currentObserved,
      current_registration_confirmed:true,
      name_search_observed_at:observed,name_search_total:page.totalElements,name_search_complete:true,
      source:vat.source, checked_at:vat.checked_at,
      selection_basis:`unique_current_norwegian_${form.toLowerCase()}_name_then_exact_organization_number`,
      identifier_origin:`Unique exact current Brønnøysundregistrene ${form} name search, rechecked by exact organization number; not supplied by caller`,
      association_summary:`Its unique exact current ${form} name was found in a bounded complete Norwegian registry search and rechecked by organization number. `,
      scope:'Norwegian registered-name association only; not a globally unique identity, LEI, sanctions or legal clearance'}}};
  } catch { return null; }
}
