// Polish MF/KAS public register. Statutory public-information reuse, not the
// Apache licence printed by a documentation generator. Only selected entity
// fields are returned; source status, date and request receipt stay literal.
import { identityNameKey } from './vendor-identity.mjs';
const ROOT = 'https://wykazpodatnikowvat.mf.gov.pl/api/search/nip/';
const DOC = 'https://www.gov.pl/web/kas/api-wykazu-podatnikow-vat';
const LAW = 'https://api.sejm.gov.pl/eli/acts/DU/2023/1524/text.html';
const UA = 'zkasuran-telegraph-datawire-vat/18.0 (public registry verification; zkasuran@gmail.com)';
const CACHE = new Map(), INFLIGHT = new Map();
const MAX_BYTES = 256000;
let blockedUntil = 0, budgetDate = '', budgetUsed = 0;

export function warsawDate(now = Date.now()) {
  return new Intl.DateTimeFormat('sv-SE', {timeZone:'Europe/Warsaw', year:'numeric', month:'2-digit', day:'2-digit'}).format(new Date(now));
}

export function polishRecord(data, nip) {
  const result = data?.result;
  if (!result || typeof result.requestId !== 'string' || !result.requestId.trim() ||
      typeof result.requestDateTime !== 'string' || !/^\d{2}-\d{2}-\d{4} \d{2}:\d{2}:\d{2}$/.test(result.requestDateTime)) {
    throw new Error('MF response lacks its request receipt');
  }
  if (result.subject === null) return {subject:null, requestId:result.requestId, requestDateTime:result.requestDateTime};
  const s = result.subject;
  if (s?.pesel != null) throw new Error('Personal-identifier records are outside this corporate reuse scope');
  if (!s || s.nip !== nip || typeof s.name !== 'string' || !s.name.trim() ||
      !['Czynny','Zwolniony','Niezarejestrowany'].includes(s.statusVat)) {
    throw new Error('MF response lacks matching NIP, name or recognized VAT status');
  }
  const subject = {name:s.name, nip:s.nip, statusVat:s.statusVat};
  // Preserve the publisher's address types. Do not turn a business address into
  // an independently verified registered office or infer an address from KRS.
  for (const key of ['workingAddress','residenceAddress','regon','krs','registrationLegalDate',
      'registrationDenialDate','restorationDate','removalDate','exemptionSmeDate']) {
    if (s[key] != null && typeof s[key] !== 'string') throw new Error('MF field type changed: ' + key);
    subject[key] = s[key] || null;
  }
  return {subject, requestId:result.requestId, requestDateTime:result.requestDateTime};
}

function current(item, nip, day, now) {
  if (!item || item.day !== day || item.source !== ROOT + nip + '?date=' + day ||
      !Number.isFinite(Date.parse(item.observed_at)) || Date.parse(item.observed_at) > now ||
      warsawDate(Date.parse(item.observed_at)) !== day) return false;
  try { polishRecord({result:item.record}, nip); return true; } catch { return false; }
}

async function boundedBody(r) {
  const reader = r.body?.getReader();
  if (!reader) throw new Error('MF response has no body');
  const chunks=[]; let total=0;
  try {
    while (true) {
      const {done,value}=await reader.read(); if (done) break;
      total += value.byteLength;
      if (total > MAX_BYTES) throw new Error('MF response exceeds 256000 bytes');
      chunks.push(value);
    }
  } catch (e) { await reader.cancel().catch(() => {}); throw e; }
  const bytes=new Uint8Array(total); let offset=0;
  for (const c of chunks) { bytes.set(c,offset); offset += c.byteLength; }
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}

async function readSource(nip, day) {
  const source=ROOT+nip+'?date='+day, now=Date.now();
  const cached=CACHE.get(source);
  if (current(cached,nip,day,now)) return {...cached, mode:'isolate_cache'};
  if (INFLIGHT.has(source)) return INFLIGHT.get(source);
  const job=(async () => {
    let shared;
    try { shared=globalThis.caches?.default; } catch { /* optional edge cache */ }
    const key=new Request('https://telegraph-data.margyn.workers.dev/_poland-source/v1/'+day+'/'+nip);
    if (shared) {
      try {
        const response=await shared.match(key);
        const item=response && await boundedBody(response);
        if (current(item,nip,day,Date.now())) {
          if (CACHE.size >= 128) CACHE.delete(CACHE.keys().next().value);
          CACHE.set(source,item); return {...item,mode:'edge_cache'};
        }
      } catch { /* invalid/unavailable cache is never evidence */ }
    }
    if (Date.now() < blockedUntil) throw new Error('MF upstream backoff active; retry later');
    if (budgetDate !== day) { budgetDate=day; budgetUsed=0; }
    // This is an additional per-isolate brake, not a claim of global quota
    // enforcement. The new descriptor declares the publisher's 100/day quota.
    if (budgetUsed >= 90) throw new Error('Polish source per-isolate daily request budget exhausted');
    budgetUsed++;
    let response;
    try {
      response=await fetch(source,{headers:{accept:'application/json','user-agent':UA},
        signal:AbortSignal.timeout(7000),redirect:'manual'});
      if (!response.ok) {
        await response.body?.cancel();
        if ([403,429].includes(response.status)) blockedUntil=Date.now()+3600000;
        throw new Error('MF upstream HTTP '+response.status);
      }
      const record=polishRecord(await boundedBody(response),nip);
      const observed_at=new Date().toISOString();
      if (warsawDate(Date.parse(observed_at)) !== day) throw new Error('Observation crossed Warsaw date boundary');
      const item={record,source,day,observed_at};
      if (CACHE.size >= 128) CACHE.delete(CACHE.keys().next().value);
      CACHE.set(source,item);
      if (shared) {
        try { await shared.put(key,new Response(JSON.stringify(item),{headers:{'content-type':'application/json','cache-control':'public, max-age=86400'}})); }
        catch { /* source remains usable; cache failure does not re-date it */ }
      }
      return {...item,mode:'live'};
    } catch (e) {
      blockedUntil=Math.max(blockedUntil,Date.now()+30000);
      throw e;
    }
  })();
  INFLIGHT.set(source,job);
  try { return await job; } finally { INFLIGHT.delete(source); }
}

export async function verifyPolishVat(base, vat) {
  const nip=vat.slice(2), day=warsawDate();
  const source=ROOT+nip+'?date='+day;
  const scope='Polish domestic active VAT registration for corporate records with a KRS identifier, queried NIP/date; not NIP allocation, VIES cross-border validity, sanctions or vendor identity clearance';
  try {
    const fetched=await readSource(nip,day), {subject:s,...receipt}=fetched.record;
    const evidence={source,checked_at:fetched.observed_at,as_of:fetched.observed_at,
      registry_observation_date:day,source_cache_mode:fetched.mode,normalized_vat_number:vat,
      registration_number:nip,validation_scope:scope,sanctions_checked:false,
      registry_request_id:receipt.requestId,registry_request_datetime:receipt.requestDateTime,
      registry_request_datetime_timezone:'Not supplied by publisher; timestamp preserved verbatim',
      source_documentation:DOC,licence:'Polish public-sector information reuse; Act of 11 August 2021, Articles 5 and 14-17',licence_url:LAW,
      attribution:'Source: Polish Ministry of Finance / Head of National Revenue Administration (MF/KAS), VAT taxpayer register. Selected name, NIP, status, address and receipt fields; status mapped only to domestic active VAT registration. Original observation and source date retained; this transformation is not an official endorsement.'};
    if (!s) return {status:422,body:{...base,...evidence,found:false,code:'inconclusive_registry_scope',
      error:'MF returned no subject. Absence is not asserted as an invalid NIP or VAT identifier'}};
    if (!/^\d{10}$/.test(s.krs || '')) return {status:422,body:{...base,...evidence,found:true,code:'unsupported_entity_scope',
      error:'This source integration is limited to corporate records carrying a ten-digit KRS identifier; no validity is asserted outside that scope'}};
    const addressKey=s.workingAddress ? 'workingAddress' : s.residenceAddress ? 'residenceAddress' : null;
    const details={found:true,registered_name:s.name,legal_name:s.name,
      registered_address:addressKey ? s[addressKey] : null,
      registered_address_type:addressKey,registered_address_scope:'Address published by the VAT register; original field type retained, not independently verified registered office',
      identity_match:identityNameKey(base.vendor)===identityNameKey(s.name),
      identity_name_basis:'tax_register_name_nfc_case_whitespace',
      identity_match_scope:'Name-string equivalence only; not legal-entity identity clearance',
      vat_status:s.statusVat,krs:s.krs,regon:s.regon,vat_registration_date:s.registrationLegalDate,
      vat_removal_date:s.removalDate,vat_restoration_date:s.restorationDate,
      vat_exemption_sme_date:s.exemptionSmeDate};
    if (s.statusVat==='Zwolniony') return {status:422,body:{...base,...evidence,...details,code:'inconclusive_vat_exemption',
      error:'MF reports Zwolniony (exempt). Exemption is retained explicitly, without treating it as active VAT registration or an invalid identifier'}};
    const valid=s.statusVat==='Czynny';
    return {status:200,body:{...base,...evidence,...details,valid,vat_valid:valid,registered_in_vat:valid,
      verdict:valid ? 'Active domestic VAT registration' : 'Not VAT registered',
      summary:`${base.vat_number}: MF/KAS reports ${s.statusVat} (${valid ? 'active VAT registration' : 'not VAT registered'}) for ${s.name} on ${day}. `+
        (details.identity_match ? 'The supplied name matches the tax-register name. ' : 'The supplied name does not exactly match the tax-register name; this does not change the NIP registration status. ')+
        'This is domestic VAT registration, not NIP allocation, VIES cross-border validation, a sanctions check or legal clearance.',
      field_provenance:{valid:{source,path:'result.subject.statusVat',transformation:'Czynny -> true; Niezarejestrowany -> false; Zwolniony or absent/unknown status -> no boolean'},
        registered_name:{source,path:'result.subject.name'},
        registered_address:{source,path:addressKey ? 'result.subject.'+addressKey : null,transformation:'Verbatim workingAddress if present, otherwise residenceAddress; source address type retained'}}}};
  } catch (e) {
    return {status:503,body:{...base,source,validation_scope:scope,code:'upstream_unavailable',
      error:'MF/KAS could not complete the requested check; no validity boolean is asserted',detail:String(e.message).slice(0,180)}};
  }
}
