// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// Exact Norwegian legal entities, including companies without a GLEIF LEI.
// Facts are fetched from Brønnøysundregistrene under NLOD 2.0; no answer table.
const BRREG = 'https://data.brreg.no/enhetsregisteret/api/enheter';
export function norwegianOrganizationInput(raw) {
  const text = String(raw || '').trim();
  const labelled = text.match(/^(.*?)\s*\(\s*organization_number\s*:\s*NO\s*([0-9]{9}|[0-9]{3}[ \t]+[0-9]{3}[ \t]+[0-9]{3})\s*\)\s*[?!]*$/i);
  const standalone = text.match(/^NO\s*([0-9]{9}|[0-9]{3}[ \t]+[0-9]{3}[ \t]+[0-9]{3})$/i);
  const match = labelled?.[2] || standalone?.[1];
  return match ? {name:labelled ? labelled[1].trim() : '', organization_number:match.replace(/[ \t]/g, '')} : null;
}
function validRecord(record, org, name, key) {
  // AS/ASA are domestic Norwegian legal forms. A foreign NUF registration is
  // not proof of the foreign company's legal jurisdiction or group workforce.
  return record?.organisasjonsnummer === org && ['AS','ASA'].includes(record.organisasjonsform?.kode) &&
    typeof record.navn === 'string' && record.navn.trim() && (!name || key(record.navn) === key(name));
}
export async function resolveNorwegianIdentity(name, org, io, key) {
  const sources = [];
  if (org) {
    const source = `${BRREG}/${org}`;
    sources.push(source);
    const record = await io.get(source);
    return validRecord(record, org, name, key) ? {record, sources, direct:true} :
      {sources, status:'organization_number_unavailable_or_name_mismatch'};
  }
  if (!name || name.length > 180) return {sources, status:'national_name_search_unavailable_or_incomplete'};
  // Default token search uses alternatives. FORTLOEPENDE is the documented
  // phrase method; every result still needs an exact full legal-name check.
  const params = {navn:name, navnMetodeForSoek:'FORTLOEPENDE', size:'100'};
  const source = `${BRREG}?${new URLSearchParams(params)}`;
  sources.push(source);
  const data = await io.get(source);
  const pagination = data?.page;
  const total = pagination?.totalElements, pages = pagination?.totalPages;
  let records = data?._embedded?.enheter;
  if (total === 0 && pagination?.number === 0 && (!records || records.length === 0)) return {sources, status:'no_exact_national_name'};
  if (!Array.isArray(records) || pagination?.number !== 0 || !Number.isInteger(total) || total < 0 ||
      !Number.isInteger(pages) || pages < 1 || pages > 3 || total > 300) {
    return {sources, status:'national_name_search_unavailable_or_incomplete'};
  }
  records = [...records];
  for (let page=1; page<pages; page++) {
    const nextSource = `${BRREG}?${new URLSearchParams({...params, page:String(page)})}`;
    sources.push(nextSource);
    const next = await io.get(nextSource);
    if (!Array.isArray(next?._embedded?.enheter) || next.page?.number !== page ||
        next.page?.totalElements !== total || next.page?.totalPages !== pages) {
      return {sources, status:'national_name_search_unavailable_or_incomplete'};
    }
    records.push(...next._embedded.enheter);
  }
  // Deduplication must not turn repeated pages into apparent completeness.
  records = [...new Map(records.map(r => [r.organisasjonsnummer,r])).values()];
  if (records.length !== total) return {sources, status:'national_name_search_unavailable_or_incomplete'};
  const exact = records.filter(r => /^[0-9]{9}$/.test(r.organisasjonsnummer || '') &&
    typeof r.navn === 'string' && key(r.navn) === key(name));
  if (exact.length > 1) return {sources, status:'ambiguous_national_legal_name', candidates:exact.map(r => ({
    organization_number:r.organisasjonsnummer, name:r.navn,
    registered_business_location:r.forretningsadresse?.poststed || null,
    source:`${BRREG}/${r.organisasjonsnummer}`
  }))};
  if (!exact.length) return {sources, status:'no_exact_national_name'};
  const orgNumber = exact[0].organisasjonsnummer;
  const directSource = `${BRREG}/${orgNumber}`;
  sources.push(directSource);
  const record = await io.get(directSource);
  return validRecord(record, orgNumber, name, key) ? {record, sources, direct:false} :
    {sources, status:'organization_number_unavailable_or_name_mismatch'};
}
export function norwegianRegistryLifecycle(answer, record, source) {
  answer.national_registry_status = record.slettedato ? 'deleted' : 'registered';
  answer.field_provenance.national_registry_status = {source, path:'slettedato',
    scope:'National registration lifecycle; registered does not assert solvency or trading activity'};
  if (record.slettedato) {
    answer.national_registry_deleted_at = record.slettedato;
    answer.field_provenance.national_registry_deleted_at = {source, path:'slettedato'};
    answer.employee_count = null;
    answer.employee_count_status = 'deleted_legal_entity_no_current_workforce';
    delete answer.field_provenance.employee_count;
    for (const field of ['employee_count_as_of','employee_count_date_kind','employee_count_scope',
      'employee_count_approximate','employee_count_basis']) delete answer[field];
  }
  for (const [field, path] of [['national_registry_bankruptcy','konkurs'],
    ['national_registry_under_liquidation','underAvvikling'],
    ['national_registry_under_compulsory_dissolution','underTvangsavviklingEllerTvangsopplosning']]) {
    if (typeof record[path] === 'boolean') {
      answer[field] = record[path];
      answer.field_provenance[field] = {source, path};
    }
  }
  return answer;
}
export function norwegianRegistryAnswer(base, national) {
  const record = national.record;
  const source = `${BRREG}/${record.organisasjonsnummer}`;
  const answer = {...base, found:true, confidence:0.9, company:record.navn, legal_name:record.navn,
    organization_number:record.organisasjonsnummer, jurisdiction:'NO', legal_form:record.organisasjonsform.kode,
    sources:[...new Set([...base.sources,...national.sources])],
    field_provenance:{...base.field_provenance}, identity_status:'national_registry_exact_identity'};
  answer.field_provenance.identity_match = {source, paths:['organisasjonsnummer','navn','organisasjonsform.kode'],
    match:national.direct ? 'Explicit Norwegian organization number and exact supplied legal name, when present' :
      'Unique exact full legal name in complete bounded national registry search, confirmed by direct organization-number record'};
  answer.field_provenance.legal_name = {source, path:'navn'};
  answer.field_provenance.organization_number = {source, path:'organisasjonsnummer'};
  answer.industry = record.naeringskode1?.beskrivelse || null;
  if (answer.industry) answer.field_provenance.industry = {source, path:'naeringskode1.beskrivelse',
    code:record.naeringskode1.kode, language:'nb', classification:'Norwegian registered industry code'};
  const address = record.forretningsadresse;
  answer.headquarters = address ? [address.poststed, address.landkode].filter(Boolean).join(', ') || null : null;
  if (answer.headquarters) answer.field_provenance.headquarters = {source, path:'forretningsadresse',
    scope:'Registered business location; not an inferred consolidated-group headquarters'};
  if (record.hjemmeside) {
    try {
      const url = new URL(/^https?:\/\//i.test(record.hjemmeside) ? record.hjemmeside : 'https://' + record.hjemmeside);
      const hostname = url.hostname.toLowerCase().replace(/^www\./,'').replace(/\.$/,'');
      if (['http:','https:'].includes(url.protocol) && !url.username && !url.password && !url.port &&
          hostname.includes('.') && !/^\d+(?:\.\d+){3}$/.test(hostname) &&
          hostname.split('.').every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) {
        answer.domain = hostname;
        answer.field_provenance.domain = {source, path:'hjemmeside',
          scope:'Registry-stated website; a shared hostname does not merge legal entities'};
      }
    } catch { /* Unknown website remains null. No caller-supplied URL is fetched. */ }
  }
  if (!record.slettedato && record.harRegistrertAntallAnsatte === true &&
      Number.isSafeInteger(record.antallAnsatte) && record.antallAnsatte >= 0 && record.antallAnsatte <= 100000000) {
    answer.employee_count = record.antallAnsatte;
    answer.employee_count_as_of = record.registreringsdatoAntallAnsatteNAVAaregisteret || record.registreringsdatoAntallAnsatteEnhetsregisteret || null;
    answer.employee_count_date_kind = 'Registry employee-count registration/update date, not a fiscal-period end';
    answer.employee_count_scope = 'Norwegian legal entity, registry-reported employees; not consolidated group';
    answer.field_provenance.employee_count = {source, path:'antallAnsatte', updated:answer.employee_count_as_of,
      date_kind:answer.employee_count_date_kind, register_read_at:answer.as_of};
  } else {
    answer.employee_count = null;
    answer.employee_count_status = record.harRegistrertAntallAnsatte === true ? 'registered_count_not_disclosed' : 'not_verified';
  }
  norwegianRegistryLifecycle(answer, record, source);
  answer.source = answer.sources.join('; ');
  const staffing = answer.employee_count == null ? 'An exact employee count is not disclosed in this record; no zero, estimate, or parent-company count is substituted.' :
    `${answer.employee_count.toLocaleString('en-US')} employees (registry updated ${answer.employee_count_as_of || 'date unavailable'}; ${answer.employee_count_scope}).`;
  const lifecycle = record.slettedato ? `Deleted from the national register on ${record.slettedato}; no current workforce is asserted.` :
    `National registry status: registered${record.konkurs === true ? '; bankruptcy registered' : ''}${record.underAvvikling === true ? '; liquidation registered' : ''}${record.underTvangsavviklingEllerTvangsopplosning === true ? '; compulsory dissolution registered' : ''}.`;
  answer.summary = `${answer.company}. Norwegian organization number ${answer.organization_number}. ${lifecycle} Industry: ${answer.industry || 'not verified'}. Registered business location: ${answer.headquarters || 'not verified'}. ${staffing} Registry-stated website: ${answer.domain || 'not verified'}; a shared website is not a shared legal identity.`;
  return answer;
}
