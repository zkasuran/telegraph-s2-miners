// GLEIF CC0 record selection. Search results are candidates, not identities.
// Keep diacritics, punctuation, legal suffixes and raw jurisdiction codes.
export function identityNameKey(value) {
  return String(value || '').normalize('NFC').toUpperCase().replace(/\s+/g, ' ').trim();
}
export function registrationKey(entity) {
  const raw = String(entity?.registeredAs || '').trim();
  const jurisdiction = String(entity?.jurisdiction || '').trim().toUpperCase();
  // Official BRREG examples corroborate spaced nine-digit GLEIF identifiers.
  // No general removal of punctuation or prefixes across other jurisdictions.
  const compact = raw.replace(/\s+/g, '');
  const number = jurisdiction === 'NO' && /^\d{9}$/.test(compact) ? compact : raw;
  const authority = entity?.registeredAt?.id;
  return authority && jurisdiction && number ? JSON.stringify([authority, jurisdiction, number]) : null;
}
function candidate(rec) {
  const a = rec.attributes, e = a.entity, r = a.registration;
  return {lei:rec.id, legal_name:e.legalName.name, jurisdiction:e.jurisdiction || null,
    registration_authority:e.registeredAt?.id || null, registration_number:e.registeredAs || null,
    entity_status:e.status || null, registration_status:r.status || null,
    record_last_updated:r.lastUpdateDate || null,
    successor_leis:[...new Set([e.successorEntity?.lei, ...(e.successorEntities || []).map(s => s.lei)].filter(Boolean))],
    source:`https://api.gleif.org/api/v1/lei-records/${rec.id}`};
}
export function selectIdentity(document, query, {direct=false, source=null, observed_at=null, jurisdiction=null, registration=null}={}) {
  const rows = direct ? document?.data ? [document.data] : [] : document?.data;
  if (!Array.isArray(rows) || rows.length > 100) throw new Error('Invalid bounded GLEIF response');
  if (registration && !direct && !rows.length && (document.meta?.pagination?.total !== 0 ||
      document.meta.pagination.currentPage !== 1 || document.links?.next)) throw new Error('Incomplete empty registration search');
  if (!rows.length) return null;
  for (const rec of rows) {
    if (!/^[A-Z0-9]{18}\d{2}$/.test(rec.id || '') || rec.attributes?.lei !== rec.id ||
        typeof rec.attributes?.entity?.legalName?.name !== 'string' || !rec.attributes.entity.legalName.name.trim() ||
        !rec.attributes.registration || !rec.attributes.entity.jurisdiction) throw new Error('Incomplete GLEIF identity record');
  }
  if (new Set(rows.map(r => r.id)).size !== rows.length) throw new Error('Repeated GLEIF record');
  const pagination = document.meta?.pagination;
  const count = direct ? 1 : pagination?.total;
  const complete = direct || Number.isInteger(count) && count === rows.length && pagination.currentPage === 1 && !document.links?.next;
  if (!direct && (!Number.isInteger(count) || count < rows.length)) throw new Error('Missing or invalid search count');
  // The public GLEIF country filter includes formation subdivisions (for
  // example US-CA under US). Confirm the same exact code/prefix locally too;
  // registered-address country is never substituted for formation jurisdiction.
  const countryScope = r => !jurisdiction || r.attributes.entity.jurisdiction === jurisdiction ||
    /^[A-Z]{2}$/.test(jurisdiction) && r.attributes.entity.jurisdiction.startsWith(jurisdiction + '-');
  const registrationScope = r => !registration || r.attributes.entity.registeredAt?.id === registration.authority &&
    r.attributes.entity.registeredAs === registration.number;
  const inScope = r => countryScope(r) && registrationScope(r);
  const exact = rows.filter(r => inScope(r) && identityNameKey(r.attributes.entity.legalName.name) === identityNameKey(query));
  let selected = direct && inScope(rows[0]) ? rows[0] : null;
  let basis = direct && selected ? 'explicit_lei_record' : complete && exact.length === 1 ? 'unique_exact_current_legal_name' : 'unresolved_search_candidates';
  if (!direct && complete && exact.length === 1) selected = exact[0];
  if (!direct && complete && exact.length > 1) {
    // Only explicit source-linked DUPLICATE records pointing to the same
    // ISSUED record, same name and registration key, may be reconciled.
    const issued = exact.filter(r => r.attributes.registration.status === 'ISSUED');
    const target = issued.length === 1 ? issued[0] : null;
    const key = target && registrationKey(target.attributes.entity);
    if (target && key && exact.every(r => r.id === target.id ||
        r.attributes.registration.status === 'DUPLICATE' && registrationKey(r.attributes.entity) === key &&
        candidate(r).successor_leis.includes(target.id))) {
      selected = target; basis = 'explicit_duplicate_successor_same_registry_identity';
    }
  }
  // Conflicting current legal names attached to one registry identifier require
  // review, even if one of those names matches the caller. No ranking by date
  // or status substitutes for an explicit duplicate/successor association.
  const registrationConflict = registration && !direct && new Set(rows.filter(registrationScope)
    .map(r => identityNameKey(r.attributes.entity.legalName.name))).size > 1;
  if (registrationConflict) { selected = null; basis = 'unresolved_registration_candidates'; }
  if (registration && selected && !direct) basis = basis === 'explicit_duplicate_successor_same_registry_identity'
    ? basis : 'unique_exact_registration_identifier_and_current_name';
  const ambiguity = selected ? [] : [registrationConflict ? 'conflicting_names_for_registration_identifier' :
    direct && !registrationScope(rows[0]) ? 'requested_registration_identifier_mismatch' :
    direct && jurisdiction && !countryScope(rows[0]) ? 'requested_registration_country_mismatch' :
    !complete ? 'search_page_incomplete' : exact.length > 1 ? 'multiple_exact_current_names' : 'no_exact_current_legal_name'];
  return {rec:selected || rows[0], selected:Boolean(selected), ambiguous:!selected, fuzzy:!selected,
    match_count:count, exact_match_count:exact.length, search_complete:complete, selection_basis:basis,
    ambiguity_reasons:ambiguity, candidates:rows.slice(0,5).map(candidate),
    registry_source:source, registry_observed_at:observed_at,
    registry_published_at:document.meta?.goldenCopy?.publishDate || null};
}
export async function resolveVendorIdentity(text, qLei, fetchJson, jurisdiction=null, registration=null) {
  const root = 'https://api.gleif.org/api/v1/lei-records';
  const explicit = String(qLei || text || '').toUpperCase().match(/\b([A-Z0-9]{18}\d{2})\b/);
  if (explicit) {
    const source = `${root}/${explicit[1]}`;
    const d = await fetchJson(source, 8000, {accept:'application/vnd.api+json'});
    if (d?.data?.id !== explicit[1]) throw new Error('GLEIF returned a different LEI');
    return selectIdentity(d, text, {direct:true, source, observed_at:new Date().toISOString(), jurisdiction, registration});
  }
  const query = String(text || '').trim();
  if (!query) return null;
  if (registration) {
    if (registration.scheme !== 'SIREN' || registration.authority !== 'RA000189' || !/^\d{9}$/.test(registration.number)) {
      throw new Error('Unsupported registration identifier');
    }
    const params = new URLSearchParams({'filter[entity.registeredAs]':registration.number,'page[size]':'100'});
    const source = `${root}?${params}`;
    const document = await fetchJson(source,8000,{accept:'application/vnd.api+json'});
    // Search retrieves candidates only: require complete results, the exact
    // registration authority/number, current legal name and caller country.
    // No name-search fallback may override a supplied registry identifier.
    return selectIdentity(document,query,{source,observed_at:new Date().toISOString(),jurisdiction,registration});
  }
  // GLEIF documents comma as IN/OR and !/<>/.. as filter operators. These
  // symbols belong to legal names, not an instruction to broaden the search.
  // Search text is retrieval-only; selection still compares the literal NFC name.
  const search = identityNameKey(query).replace(/[,!<>=]/g, ' ').replace(/\.{2,}/g, ' ').replace(/\s+/g, ' ').trim();
  if (!search) throw new Error('No literal legal-name search terms');
  const params = new URLSearchParams({'filter[entity.legalName]':search, 'page[size]':'100'});
  if (jurisdiction) params.set('filter[entity.jurisdiction]', jurisdiction);
  const source = `${root}?${params}`;
  const d = await fetchJson(source, 8000, {accept:'application/vnd.api+json'});
  const selected = selectIdentity(d, query, {source, observed_at:new Date().toISOString(), jurisdiction});
  if (selected) return selected;
  const fallbackParams = new URLSearchParams({'filter[fulltext]':query, 'page[size]':'5'});
  if (jurisdiction) fallbackParams.set('filter[entity.jurisdiction]', jurisdiction);
  const fallback = `${root}?${fallbackParams}`;
  const f = await fetchJson(fallback, 8000, {accept:'application/vnd.api+json'});
  const result = selectIdentity(f, query, {source:fallback, observed_at:new Date().toISOString(), jurisdiction});
  if (result) {
    result.selected = false; result.ambiguous = result.fuzzy = true;
    result.selection_basis = 'fulltext_candidate_only'; result.ambiguity_reasons = ['fulltext_is_not_current_legal_name_confirmation'];
  }
  return result;
}
