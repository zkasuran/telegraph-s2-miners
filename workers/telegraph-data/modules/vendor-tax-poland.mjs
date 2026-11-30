// Join only exact current corporate identifiers/names across GLEIF -> KRS ->
// MF/KAS. KRS supplies the NIP, never VAT status. All observations stay dated.
import { identityNameKey } from './vendor-identity.mjs';
const ROOT = 'https://api-krs.ms.gov.pl/api/krs/OdpisAktualny/';
const LAW = 'https://api.sejm.gov.pl/eli/acts/DU/2023/1524/text.html';
const CACHE = new Map(), INFLIGHT = new Map(), BACKOFF = new Map();
const TTL = 300000, MAX = 128, MAX_BYTES = 512000;
const UA = 'zkasuran-telegraph-datawire-vat/19.0 (public registry verification; zkasuran@gmail.com)';
const scope = 'Polish domestic active VAT registration; not NIP allocation, VIES cross-border validity, sanctions or legal clearance';

export function polishKrsIdentifier(body) {
  if (!body?.found || body.identity_ambiguous !== false || !body.lei ||
      !body.legal_name || body.jurisdiction !== 'PL' ||
      body.registration_authority !== 'RA000484') return null;
  // KRS leading zeroes carry identity. Do not coerce numbers or infer padding.
  const krs = body.registration_number;
  return typeof krs === 'string' && /^\d{10}$/.test(krs) ? krs : null;
}

export function krsRecord(data, krs) {
  const o = data?.odpis, h = o?.naglowekA, e = o?.dane?.dzial1?.danePodmiotu;
  if (o?.rodzaj !== 'Aktualny' || h?.rejestr !== 'RejP' || h?.numerKRS !== krs ||
      h.stanPozycji !== 1 || typeof h.dataCzasOdpisu !== 'string' ||
      !/^\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}:\d{2}$/.test(h.dataCzasOdpisu) ||
      typeof e?.nazwa !== 'string' || !e.nazwa.trim() ||
      typeof e.identyfikatory?.nip !== 'string' || !/^\d{10}$/.test(e.identyfikatory.nip)) {
    throw new Error('KRS lacks the requested current corporate record, name or NIP');
  }
  // Discard representatives, personal identifiers, accounts and unrelated data.
  return {krs, nip:e.identyfikatory.nip, name:e.nazwa,
    extract_datetime:h.dataCzasOdpisu,
    state_date:typeof h.stanZDnia === 'string' ? h.stanZDnia : null,
    last_entry_date:typeof h.dataOstatniegoWpisu === 'string' ? h.dataOstatniegoWpisu : null};
}

function put(map, key, value) {
  if (map.size >= MAX && !map.has(key)) map.delete(map.keys().next().value);
  map.set(key,value);
}

export async function readKrs(krs) {
  if (!/^\d{10}$/.test(krs)) throw new Error('Invalid KRS identifier');
  const source=ROOT+krs+'?rejestr=P&format=json';
  const hit=CACHE.get(krs), now=Date.now();
  if (hit && now >= hit.at && now-hit.at < TTL) return {...hit,mode:'isolate_cache'};
  CACHE.delete(krs);
  if (INFLIGHT.has(krs)) return INFLIGHT.get(krs);
  if (now < (BACKOFF.get(krs) || 0)) throw new Error('KRS source backoff active');
  const job=(async () => {
    let reader;
    try {
      const r=await fetch(source,{headers:{accept:'application/json','user-agent':UA},
        redirect:'manual',signal:AbortSignal.timeout(7000)});
      if (!r.ok) { await r.body?.cancel(); throw new Error('KRS upstream HTTP '+r.status); }
      reader=r.body?.getReader();
      if (!reader) throw new Error('KRS response has no body');
      const chunks=[];let total=0;
      while (true) {
        const {done,value}=await reader.read();if (done) break;
        total+=value.byteLength;
        if (total > MAX_BYTES) throw new Error('KRS response exceeds 512000 bytes');
        chunks.push(value);
      }
      const bytes=new Uint8Array(total);let offset=0;
      for (const c of chunks) { bytes.set(c,offset);offset+=c.byteLength; }
      const record=krsRecord(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)),krs);
      const at=Date.now(), item={record,source,at,observed_at:new Date(at).toISOString()};
      put(CACHE,krs,item);BACKOFF.delete(krs);
      return {...item,mode:'live'};
    } catch (e) {
      await reader?.cancel().catch(() => {});
      put(BACKOFF,krs,Date.now()+30000);
      throw e;
    }
  })();
  INFLIGHT.set(krs,job);
  try { return await job; } finally { INFLIGHT.delete(krs); }
}

export async function enrichPolishNativeVat(body, check, lookup=readKrs) {
  const krs=polishKrsIdentifier(body);
  if (!krs) return body;
  const provenance={
    identifier_origin:'NIP from Ministry of Justice KRS, joined to GLEIF by current legal name and KRS identifier; not supplied by caller',
    gleif_source:body.registry_source,gleif_observed_at:body.registry_observed_at,
    registration_authority:body.registration_authority,registration_number:krs,scope,
    krs_source:ROOT+krs+'?rejestr=P&format=json',
    krs_licence:'Polish public-sector information reuse, Act of 11 August 2021, Articles 5 and 14-17',
    krs_licence_url:LAW,
    krs_attribution:'Source: Polish Ministry of Justice, current KRS extract. Selected corporate name, KRS, NIP and source dates; linked to GLEIF/MF records. Original observations retained; this transformation is not an official endorsement.'};
  function inconclusive(reason, extra={}) {
    return {...body,tax_verification:{...provenance,...extra,status:'inconclusive',reason},
      summary:body.summary+' Polish domestic VAT registration could not be associated with this resolved identity; no VAT-validity claim is made.'};
  }
  let fetched;
  try { fetched=await lookup(krs); }
  catch (e) { return inconclusive('KRS source unavailable or outside supported record scope', {detail:String(e.message).slice(0,180)}); }
  const r=fetched.record;
  Object.assign(provenance,{krs_observed_at:fetched.observed_at,krs_cache_mode:fetched.mode,
    krs_name:r.name,krs_nip:r.nip,krs_extract_datetime:r.extract_datetime,
    krs_state_date:r.state_date,krs_last_entry_date:r.last_entry_date,
    krs_datetime_timezone:'Not supplied by publisher; preserved verbatim'});
  if (r.krs !== krs || identityNameKey(r.name) !== identityNameKey(body.legal_name)) {
    return inconclusive('KRS did not confirm the same current legal name and KRS identifier');
  }
  const vat_number='PL'+r.nip;
  Object.assign(provenance,{lookup_identifier:vat_number,
    identifier_transformation:'Read NIP from KRS danePodmiotu.identyfikatory.nip; prepend PL. KRS is not converted into a NIP.'});
  let result;
  try { result=await check({vendor:body.legal_name,vat_number}); }
  catch { result={status:503,body:{code:'upstream_unavailable'}}; }
  const vat=result?.body;
  const confirmed=result?.status===200 && typeof vat?.valid==='boolean' &&
    vat.found===true && vat.identity_match===true && vat.krs===krs &&
    vat.registration_number===r.nip && identityNameKey(vat.registered_name)===identityNameKey(r.name);
  if (!confirmed) return inconclusive('MF/KAS did not confirm the same current name, KRS and NIP with a conclusive VAT status',
    {source:vat?.source || null,checked_at:vat?.checked_at || null,source_code:vat?.code || null,
      tax_register_name:vat?.registered_name || null});
  return {...body,vendor:body.legal_name,vat_number,vat_number_origin:provenance.identifier_origin,
    valid:vat.valid,vat_valid:vat.valid,validation_scope:scope,
    registered_name:vat.registered_name,registered_address:vat.registered_address,
    gleif_registered_address:body.registered_address,
    tax_verification:{...provenance,status:'confirmed',source:vat.source,checked_at:vat.checked_at,
      field_provenance:vat.field_provenance,registered_address_type:vat.registered_address_type,
      registered_address_scope:vat.registered_address_scope,vat_status:vat.vat_status,
      registry_observation_date:vat.registry_observation_date,registry_request_id:vat.registry_request_id,
      registry_request_datetime:vat.registry_request_datetime,registry_request_datetime_timezone:vat.registry_request_datetime_timezone,
      attribution:vat.attribution,licence:vat.licence,licence_url:vat.licence_url},
    summary:`Domestic VAT: ${vat_number} is ${vat.valid ? 'registered' : 'not registered'} for ${vat.registered_name} in MF/KAS (observed ${vat.checked_at}). The NIP was read from KRS after confirming the same current legal name and KRS identifier as GLEIF; it was not supplied by the caller. `+body.summary};
}
