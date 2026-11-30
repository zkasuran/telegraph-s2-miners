// Companies House registered-identity corroboration of selected GLEIF records.
// GLEIF publishes distinct Companies House authorities for England/Wales,
// Scotland and Northern Ireland. Number prefixes never override an authority
// or formation-jurisdiction mismatch. See the public authority records below.
import { identityNameKey } from './vendor-identity.mjs';
import { parseUK } from './corporate.mjs';

const ROOT = 'https://find-and-update.company-information.service.gov.uk/company/';
const LICENCE = 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/';
const TTL = 60000, MAX = 128;
const memory = new Map(), inflight = new Map();
const now = () => new Date().toISOString();
const AUTHORITIES = {
  RA000585:{territory:'England and Wales',jurisdictions:['GB'],number:/^(?:\d{8}|OC\d{6})$/},
  RA000586:{territory:'Northern Ireland',jurisdictions:['GB','GB-NIR'],number:/^(?:NI|NC)\d{6}$/},
  RA000587:{territory:'Scotland',jurisdictions:['GB','GB-SCT'],number:/^(?:SC|SO)\d{6}$/}
};

// This compares published components, not strings or entity identity. County,
// country wording and presentation order differ between the two registers.
// Preserve all original observations; do not expand street abbreviations,
// remove unit numbers, geocode, or treat matching premises as the same entity.
const addressWords = value => typeof value === 'string'
  ? value.normalize('NFC').toUpperCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ')
  : '';
export function ukAddressComponents(legalAddress, nationalAddress) {
  const text = addressWords(nationalAddress);
  const rawLines = legalAddress?.addressLines;
  const lines = Array.isArray(rawLines) && rawLines.length > 0 && rawLines.length <= 8 &&
    rawLines.every(line => typeof line === 'string' && line.trim() && line.length <= 256)
    ? rawLines.map(addressWords) : null;
  const city = addressWords(legalAddress?.city);
  const postal = typeof legalAddress?.postalCode === 'string' ? legalAddress.postalCode.trim().toUpperCase() : '';
  const compactPostal = postal.replace(/\s+/g, '');
  const postalUsable = /^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(compactPostal);
  const nationalPostcodes = typeof nationalAddress === 'string'
    ? [...nationalAddress.toUpperCase().matchAll(/\b([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})\b/g)].map(m => m[1] + m[2]) : [];
  const has = component => Boolean(component) && (' ' + text + ' ').includes(' ' + component + ' ');
  const checks = {
    street_lines:lines && text ? lines.every(has) : null,
    city:city && text ? has(city) : null,
    postal_code:postalUsable && nationalPostcodes.length === 1 ? nationalPostcodes[0] === compactPostal : null,
    gleif_country:legalAddress?.country === 'GB' ? true : legalAddress?.country ? false : null
  };
  const values = Object.values(checks);
  return {status:values.every(v => v === true) ? 'components_consistent' :
    values.some(v => v === false) ? 'components_differ' : 'inconclusive', checks,
    gleif_legal_address:legalAddress || null, national_registered_address:nationalAddress || null,
    normalization:'NFC, case, whitespace and punctuation boundaries for street/city; exact UK postcode with spaces removed. Original number tokens and word order within each component retained.',
    scope:'GLEIF street-line, city and postcode components occur in the Companies House registered-office address. Extra national county/country words are not an inferred conflict. This is not exact full-address equivalence, geocoding, residence, a shared-entity determination or VAT validation.'};
}

function usable(value, number) {
  return value?.expires_at > Date.now() && value.expires_at <= Date.now() + TTL &&
    typeof value.observed_at === 'string' && Number.isFinite(Date.parse(value.observed_at)) &&
    Date.parse(value.observed_at) <= Date.now() && Date.now() - Date.parse(value.observed_at) < TTL &&
    value.profile?.available === true && value.profile.source_url === ROOT + number &&
    value.profile.registration_id === number && value.profile.jurisdiction === 'GB' &&
    typeof value.profile.legal_name === 'string' && value.profile.legal_name.trim() &&
    typeof value.profile.raw_status === 'string' && value.profile.raw_status.trim();
}

async function profile(number, fetcher, ctx) {
  const hit = memory.get(number);
  if (usable(hit, number)) return hit;
  memory.delete(number);
  if (inflight.has(number)) return inflight.get(number);
  const pending = (async () => {
    const cache = globalThis.caches?.default;
    const key = new Request('https://vendor-national-cache.invalid/uk-v1/' + number);
    if (cache) {
      try {
        const found = await cache.match(key);
        if (found) {
          const value = await found.json();
          if (usable(value, number)) {
            if (memory.size >= MAX) memory.delete(memory.keys().next().value);
            memory.set(number, value);
            return value;
          }
        }
      } catch { /* A missing or corrupt cache never substitutes for a registry. */ }
    }
    const response = await fetcher(ROOT + number, {
      headers:{'User-Agent':'telegraph-datawire-vendor/69 (public registry verification; zkasuran@gmail.com)',Accept:'text/html'},
      signal:AbortSignal.timeout(6000),redirect:'follow'});
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error('Companies House HTTP ' + response.status);
    }
    const text = await response.text();
    if (!text || text.length > 256000) throw new Error('Invalid bounded Companies House profile');
    const parsed = parseUK(text, number, ROOT + number);
    const observed_at = now();
    const value = {profile:parsed,observed_at,expires_at:Date.now() + TTL};
    if (memory.size >= MAX) memory.delete(memory.keys().next().value);
    memory.set(number,value);
    if (cache) {
      const write = cache.put(key,new Response(JSON.stringify(value),{
        headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=60'}})).catch(() => {});
      if (ctx?.waitUntil) ctx.waitUntil(write); else await write;
    }
    return value;
  })();
  inflight.set(number,pending);
  try { return await pending; } finally { inflight.delete(number); }
}

export async function ukRegistryEvidence(identity, fetcher=fetch, ctx=null) {
  if (!identity?.selected || identity.ambiguous) return null;
  const e = identity.rec?.attributes?.entity;
  const authority = e?.registeredAt?.id, scope = AUTHORITIES[authority];
  if (!scope || !['GB','GB-NIR','GB-SCT'].includes(e?.jurisdiction)) return null;
  const number = e.registeredAs;
  const base = {publisher:'Companies House',registration_authority:authority,jurisdiction:'GB',
    registration_authority_source:'https://api.gleif.org/api/v1/registration-authorities/' + authority,
    registration_territory:scope.territory,gleif_jurisdiction:e.jurisdiction,
    gleif_source:identity.registry_source,gleif_observed_at:identity.registry_observed_at,
    gleif_legal_name:e.legalName?.name || null,gleif_registration_number:number || null,
    licence:'Open Government Licence v3.0',licence_url:LICENCE,
    attribution:'Contains public sector information licensed under the Open Government Licence v3.0, from Companies House.',
    scope:'Exact Companies House registration identity/status cross-check of the selected GLEIF record; caller-name matching remains separate. Not VAT, beneficial ownership, solvency or sanctions clearance.'};
  if (typeof number !== 'string' || !scope.number.test(number) || !scope.jurisdictions.includes(e.jurisdiction)) return {...base,
    status:'inconclusive',identity_agrees:null,status_agrees:null,
    reason:'Unsupported or conflicting exact Companies House authority, formation jurisdiction and company-number namespace; no normalization or alternative authority is inferred',source:null};
  const source = ROOT + number;
  try {
    const value = await profile(number,fetcher,ctx), p = value.profile;
    // parseUK publishes the national country GB, not a GLEIF subdivision. The
    // regional authority/jurisdiction/prefix combination was checked above;
    // preserve both literal jurisdiction observations rather than rewrite one.
    const identity_agrees = p.jurisdiction === 'GB' && p.registration_id === number &&
      identityNameKey(p.legal_name) === identityNameKey(e.legalName?.name);
    const gleifActive = e.status === 'ACTIVE' ? true : e.status === 'INACTIVE' ? false : null;
    const status_agrees = p.active === null || gleifActive === null ? null : p.active === gleifActive;
    return {...base,source,observed_at:value.observed_at,cache_expires_at:new Date(value.expires_at).toISOString(),
      registered_name:p.legal_name,registration_number:p.registration_id,
      national_status:p.raw_status,national_active:p.active,gleif_entity_status:e.status || null,
      registered_address:p.registered_address,identity_agrees,status_agrees,
      address_comparison:ukAddressComponents(e.legalAddress,p.registered_address),
      status:!identity_agrees || status_agrees === false ? 'conflict' : status_agrees === true ? 'confirmed' : 'inconclusive',
      basis:'exact_registration_authority_supported_formation_jurisdiction_number_namespace_and_nfc_case_whitespace_name',
      status_basis:'Literal Companies House Active / closed status compared with GLEIF entity.status; intermediate or missing statuses stay unknown',
      field_paths:['company-number','h1','company-status','roa-address']};
  } catch (error) {
    return {...base,source,status:'inconclusive',identity_agrees:null,status_agrees:null,
      observed_at:null,reason:String(error.message).slice(0,160)};
  }
}

export function applyUkRegistry(body, evidence) {
  if (!evidence) return body;
  const blocked = evidence.status !== 'confirmed';
  const verdict = blocked ? body.verdict === 'Flagged' ? 'Flagged' : 'Caution' : body.verdict;
  const note = evidence.status === 'confirmed'
    ? `Independent Companies House cross-check agrees on exact company number ${evidence.registration_number}, current legal name ${evidence.registered_name} and published status ${evidence.national_status} (observed ${evidence.observed_at}).`
    : evidence.status === 'conflict'
    ? `Companies House conflicts with the selected GLEIF name or entity status for exact company number ${evidence.gleif_registration_number}; the observations remain separate and verification requires review.`
    : 'The supported Companies House identity/status cross-check is inconclusive; no independently confirmed registration or verified-vendor verdict is asserted.';
  const addressAvailable = evidence.status === 'confirmed' && typeof evidence.registered_address === 'string' &&
    evidence.registered_address.trim() && evidence.registered_address.length <= 2048;
  const addressNote = addressAvailable
    ? ` Registered office from Companies House: ${evidence.registered_address}. Address comparison: ${evidence.address_comparison?.status || 'inconclusive'}; matching address components do not establish entity identity.` : '';
  return {...body,national_identity:evidence,
    national_identity_confirmed:evidence.status === 'confirmed',
    ...(addressAvailable ? {registered_address:evidence.registered_address,
      gleif_registered_address:body.gleif_registered_address ?? body.registered_address ?? null,
      registered_address_type:'Companies House registered office; not an inferred trading address or headquarters',
      registered_address_source:evidence.source,
      field_provenance:{...body.field_provenance,registered_address:{source:evidence.source,
        path:'roa-address',observed_at:evidence.observed_at,registration_number:evidence.registration_number,
        scope:'Literal Companies House registered-office address after exact current name, number, authority and lifecycle corroboration'}}} : {}),
    ...(blocked ? {verified:false,verdict,review_required:true,
      ...(evidence.status === 'conflict' ? {source_conflict:true} : {})} : {}),
    summary:`${verdict}. ${note}${addressNote} ${body.summary.replace(/^(?:Verified|Caution|Flagged)\.\s*/, '')}`,
    attribution:body.attribution + ' ' + evidence.attribution};
}
