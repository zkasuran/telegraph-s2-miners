import data from './us-network-data.mjs';

const supported = new Set(data.supported_codes);
const decoded = new Map();
const MAX_AGE = 30 * 86400000;

export function usPackageCarrier(value) {
  const name = value.normalize('NFKC').replace(/\s+/g, '').toLowerCase();
  if (['ups', 'unitedparcelservice', 'unitedparcelserviceinc.', 'unitedparcelservice,inc.'].includes(name)) return 'ups';
  if (['fedex', 'federalexpress', 'fedexcorporation'].includes(name)) return 'fedex';
  return null;
}

function norm(value) { return value.normalize('NFKC').replace(/[,\s]+/g, ' ').trim().toLowerCase(); }

export async function sourceRows(code) {
  const prefix = code.slice(0, 2);
  if (!data.chunks[prefix]) return [];
  if (!decoded.has(prefix)) {
    const bytes = Uint8Array.from(atob(data.chunks[prefix]), c => c.charCodeAt(0));
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    const group = await new Response(stream).json();
    if (decoded.size >= 8) decoded.delete(decoded.keys().next().value);
    decoded.set(prefix, group);
  }
  const rows = decoded.get(prefix)[code] || [];
  if (rows.some(r => !Array.isArray(r) || r.length !== 12 || r[0] !== 'US' || r[1] !== code)) throw new Error('Invalid source rows');
  return rows;
}

export async function parseUSArea(area) {
  const text = area.normalize('NFKC').trim();
  // A code may be bare or accompanied only by complete source-place and state fields.
  // Never strip a street, extra number, requested date, product or shipment context.
  const match = /^(?:(\d{5})(?:[\s,]+(.+))?|(.+?)[\s,]+(\d{5}))$/.exec(text);
  if (!match) return null;
  const code = match[1] || match[4], label = match[2] || match[3];
  if (!supported.has(code)) return {unsupported: true, code};
  const rows = await sourceRows(code);
  if (!rows.length) throw new Error('Missing source record');
  const matches = label ? rows.filter(r => [r[2]+' '+r[4], r[2]+' '+r[3]].some(s => norm(s)===norm(label))) : rows;
  if (!matches.length) return null;
  return {code, rows: matches};
}

export async function answerUSPackage(kind, carrier, area, now = Date.now()) {
  const refusal = (error, message, status=422) => ({status, body:{carrier,area,error,message}});
  const age = now - Date.parse(data.retrieved_at), policyAge = now - Date.parse(data.policies[kind].retrieved_at);
  if (![age,policyAge].every(a => Number.isFinite(a) && a >= 0 && a <= MAX_AGE)) return refusal('SOURCE_SNAPSHOT_EXPIRED','The dated network or geographic source needs refreshing.',503);
  try {
    const parsed = await parseUSArea(area);
    if (parsed?.unsupported) return refusal('UNSUPPORTED_GEOGRAPHIC_ZIP','No corroborated geographic ZIP in the contiguous 48 states/DC scope. Missing or specialist records never prove non-serviceability.');
    if (!parsed) return refusal('UNRESOLVED_AREA','Supply a five-digit geographic US ZIP, optionally with its exact source-listed place/state. Individual addresses, dates, products and shipment constraints require separate evidence.');
    const policy = data.policies[kind], names = [...new Set(parsed.rows.map(r=>r[2]+', '+r[4]))];
    return {status:200,body:{
      carrier,area,serviceable:true,services:[...policy.services],country:'United States',
      services_semantics:'Published U.S. domestic-network service portfolio, not a product-specific ZIP/address or shipment-acceptance check.',
      summary:`${policy.carrier} has a published U.S. domestic package network; ${parsed.code} is a geographic ZIP listed for ${names.join('; ')}.`,
      coverage_semantics:'Published national-network coverage only. This does not guarantee service to every ZIP or individual address, PO-box delivery, a specific product, current disruptions, delivery dates, an origin lane, contents, weight/dimensions or shipment acceptance. Exact exceptions require the carrier lookup.',
      source:policy,
      postcode_source:{url:data.source_url,retrieved_at:data.retrieved_at,source_sha256:data.source_sha256,
        license:data.license,license_url:data.license_url,attribution:data.attribution,
        columns:data.columns,source_rows:parsed.rows,record:{postcode:parsed.code,country:'United States',places:names}},
      geographic_corroboration:{...data.census,GEOID:parsed.code},
      as_of:data.retrieved_at,as_of_semantics:'Dated source snapshot, not live shipment status.',
      license:'CC BY-SA 4.0 for this adapted network answer; GeoNames records CC BY 4.0; Census data public domain.',
    }};
  } catch {
    return refusal('SOURCE_VALIDATION_FAILED','The compiled source record could not be validated; no supported Boolean is available.',503);
  }
}
