// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Source-scoped positive witness from the live Philippine DBM publication.
// No sampled PO identities, prices or answers are embedded in this module.
import {equalDecimal} from './po-arithmetic.mjs';
export const DBM_SOURCE = 'https://www.dbm.gov.ph/index.php?view=article&id=3852:summary-of-awarded-contract-for-small-value-shopping-cy-2027&catid=188';
const TTL_MS = 900_000;
const CACHE_KEY = 'https://telegraph-trade.margyn.workers.dev/_source-cache/dbm-small-value-cy2026-v1';
let cached = null, pending = null;
const normalize = value => value.normalize('NFKC').toUpperCase().replace(/\s+/gu,' ').trim();
function text(html) {
  if (/<(?:script|style|iframe)\b/i.test(html)) throw new Error('Unsupported publication cell');
  let value = html.replace(/<[^>]*>/g,'');
  value = value.replace(/&(?:amp|quot|apos|nbsp|#\d+|#x[0-9a-fA-F]+);/g, entity => {
    const names={'&amp;':'&','&quot;':'"','&apos;':"'",'&nbsp;':' '};
    if (Object.hasOwn(names,entity)) return names[entity];
    const code=entity.startsWith('&#x') ? parseInt(entity.slice(3,-1),16) : Number(entity.slice(2,-1));
    if (code<32 || code>0x10ffff || code>=0xd800 && code<=0xdfff) throw new Error('Unsupported publication entity');
    return String.fromCodePoint(code);
  });
  if (/&[A-Za-z#][^\s;]{0,20};/.test(value)) throw new Error('Unsupported publication entity');
  return value.replace(/\s+/gu,' ').trim();
}
export function parseDBMRecords(html) {
  if (typeof html!=='string' || html.length>800_000 || !/Summary of Awarded Contract for Small Value Procurement \(CY 2026\)/.test(html)) throw new Error('Unexpected DBM publication');
  const tables=[...html.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)].map(m=>m[1]);
  const table=tables.find(t=>/Contract Number/.test(t) && /Contract Amount/.test(t) && /Supplier\/Contractor/.test(t));
  if (!table) throw new Error('Missing publication table');
  const records=[],seen=new Set();
  for (const row of table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells=[...row[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(m=>m[1]);
    if (!cells.length) continue;
    if (cells.length!==8 || records.length>=200) throw new Error('Unexpected publication columns');
    const [project,vendor,po,amount,,,,posted]=cells.map(text);
    const link=/\bhref\s*=\s*"([^"]+)"/i.exec(cells[0]);
    if (!/^2026-\d{3}$/.test(po) || !vendor || vendor.length>256 || !project || !posted || !link || seen.has(po)) throw new Error('Ambiguous publication identity');
    const pdf=new URL(link[1].replace(/&amp;/g,'&'),DBM_SOURCE);
    if (pdf.origin!=='https://www.dbm.gov.ph' || !pdf.pathname.startsWith('/wp-content/uploads/Bids/Summary_of_Awarded_Contract/2026/Small-Value/') || !pdf.pathname.endsWith('.pdf') || !/[\/ _,-]PO(?:[-_,. ]|$)/i.test(decodeURIComponent(pdf.pathname))) throw new Error('Unexpected PO source link');
    // An unmarked amount is not monetary evidence. Keep the independently
    // attributable registry identity without treating the amount as PHP.
    if (/^(?:\d{1,3}(?:,\d{3})*|\d+)\.\d{2}$/.test(amount)) {
      seen.add(po);
      records.push({po_number:po,vendor,amount:null,supplied_amount:null,currency:null,project,published_at:posted,document_source_url:pdf.href});
      continue;
    }
    if (!/^₱\s*(?:\d{1,3}(?:,\d{3})*|\d+)\.\d{2}$/.test(amount)) throw new Error('Unexpected publication currency');
    const value=Number(amount.slice(1).trim().replace(/,/g,''));
    if (!Number.isFinite(value) || value<0 || value>1e12) throw new Error('Unsupported contract amount');
    seen.add(po);records.push({po_number:po,vendor,amount:value,supplied_amount:amount,currency:'PHP',project,published_at:posted,document_source_url:pdf.href});
  }
  if (!records.length) throw new Error('Empty publication');
  return records;
}
function valid(snapshot) {
  return snapshot && snapshot.source_url===DBM_SOURCE && typeof snapshot.html==='string' && Number.isFinite(snapshot.observed_ms) && Date.now()-snapshot.observed_ms>=0 && Date.now()-snapshot.observed_ms<TTL_MS;
}
async function publication() {
  if (valid(cached)) return {...cached,cache_hit:true};
  if (pending) return pending;
  pending=(async()=>{
    const edge=typeof caches!=='undefined' ? caches.default : null;
    try {
      const hit=await edge?.match(CACHE_KEY);
      const snapshot=hit && await hit.json();
      if (valid(snapshot)) { parseDBMRecords(snapshot.html);cached=snapshot;return {...snapshot,cache_hit:true}; }
    } catch { /* An invalid/unavailable edge cache is never source evidence. */ }
    const response=await fetch(DBM_SOURCE,{redirect:'manual',signal:AbortSignal.timeout(3_000),headers:{'User-Agent':'Telegraph-S2-zkasuran-PO/25.0 (public procurement source verification)','Accept':'text/html'}});
    if (!response.ok) throw new Error('DBM publication unavailable');
    const html=await response.text();parseDBMRecords(html);
    const snapshot={source_url:DBM_SOURCE,html,observed_ms:Date.now()};cached=snapshot;
    try { await edge?.put(CACHE_KEY,new Response(JSON.stringify(snapshot),{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=900'}})); } catch { /* Caching is optional; no KV binding or write. */ }
    return {...snapshot,cache_hit:false};
  })();
  try { return await pending; } finally { pending=null; }
}
export async function publishedDBMPO(input, arithmeticChecks) {
  if (!/^2026-\d{3}$/.test(input.po_number)) return null;
  let snapshot,record;
  try { snapshot=await publication();record=parseDBMRecords(snapshot.html).find(r=>r.po_number===input.po_number && normalize(r.vendor)===normalize(input.vendor)); }
  catch { return null; }
  // An absent/different vendor is not evidence of global PO nonexistence. Other
  // issuer lookups remain available. Match only full names after case/spacing.
  if (!record) return null;
  const ar=input.document ? arithmeticChecks(input.document) : {checks:[],issues:[],amounts:{},lines:0,unperformed_checks:[]};
  let document_total_matches_public_record=null;
  if (record.currency === 'PHP' && ar.amounts?.currency==='PHP' && ar.amounts.total!==undefined) {
    document_total_matches_public_record=equalDecimal(ar.amounts.total,record.amount);
    if (document_total_matches_public_record===true) ar.checks.push(`Supplied PHP total ${ar.amounts.total} matches the published DBM contract amount`);
    else if (document_total_matches_public_record===false) ar.issues.push(`Supplied PHP total ${ar.amounts.total} differs from published DBM contract amount ${record.amount}`);
  }
  return {
    intent:'PURCHASE_ORDER_VERIFY_GENERAL',po_number:record.po_number,requested_vendor:input.vendor,vendor:record.vendor,
    verified:true,exists_in_registry:true,status:'matched_published_public_record',amount:record.amount,currency:record.currency,
    verdict:ar.issues.length ? 'Discrepancy found' : 'Verified',
    summary:`Verified published PO/vendor identity. Philippine Department of Budget and Management lists ${record.po_number} for ${record.vendor}${record.currency === 'PHP' ? ', contract amount ' + record.supplied_amount + ' PHP' : ', currency not stated in the table'} in its CY 2026 small-value procurement publication. `+
      (ar.issues.length ? `Supplied-document arithmetic discrepancies: ${ar.issues.join('; ')}. ` : ar.checks.length ? `Supplied-document arithmetic checks passed: ${ar.checks.join('; ')}. ` : '')+
      'This verifies the published identity and any explicitly denominated contract amount only; document authenticity, current lifecycle status, authorization, delivery and payment are not established.',
    checks_passed:['Exact PO/contract number and full vendor name match the live official DBM publication',...ar.checks],discrepancies:ar.issues,
    arithmetic_consistent:ar.issues.length ? false : ar.checks.length ? true : null,
    document_arithmetic:input.document ? {amounts:ar.amounts,lines:ar.lines,unperformed_checks:ar.unperformed_checks,
      ...(ar.format?.startsWith('ubl_') ? {format:ar.format,metadata:ar.metadata || [],supporting_line_items:ar.supporting_line_items || [],line_calculations:ar.line_calculations || []} : {}),
      ...(ar.supporting_monetary_totals ? {supporting_monetary_totals:ar.supporting_monetary_totals,total_calculations:ar.total_calculations,defaulted_total_fields:ar.defaulted_total_fields} : {}),
      basis:ar.scope || 'Supplied figures only; explicit currency decorations are normalized without FX. Exact base-10 arithmetic, separate from the published identity witness.'} : null,
    document_total_matches_public_record,
    ...(input.document_reference_check ? {document_reference_check:input.document_reference_check} : {}),
    published_contract_amount:record.supplied_amount,amount_basis:record.currency === 'PHP' ? 'Contract amount published by DBM; not a current balance or payment amount' : null,
    verification_scope:'Philippine DBM CY 2026 published small-value procurement PO/contract number and full vendor identity only',
    answered_from:'public_registry',source_url:DBM_SOURCE,sources:[DBM_SOURCE,record.document_source_url],document_source_url:record.document_source_url,
    source_observed_at:new Date(snapshot.observed_ms).toISOString(),source_cache_hit:snapshot.cache_hit,
    attribution:'Republic of the Philippines, Department of Budget and Management',license:'Public domain unless otherwise stated (publisher footer)',license_url:DBM_SOURCE,
    as_of:new Date().toISOString()
  };
}
