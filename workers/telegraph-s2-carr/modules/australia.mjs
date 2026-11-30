import {AU_SNAPSHOT, AU_RECORDS, AU_ABS_CODES} from './australia-data.mjs';
import {resolveAustraliaArea} from './australia-area.mjs';
const corroborated=new Set(AU_ABS_CODES);

const POLICY={
  url:'https://www.accc.gov.au/system/files/accc-decision-australia-post-price-notification_0.pdf',
  title:'ACCC decision on Australia Post’s price notification, July 2026',
  page:67, pdf_page:79, retrieved_date:'2026-11-15',
  quote:'that, in view of the social importance of the letter service, the service is reasonably accessible to all people in Australia on an equitable basis, wherever they reside or carry on business, and',
  license:'CC BY 4.0', license_url:'https://creativecommons.org/licenses/by/4.0/',
  attribution:'Source: ACCC © Commonwealth of Australia 2026; Appendix A, section 27(4)(a) quotation. Summary based on ACCC content.',
};
const MAX_AGE=30*86400*1000;
export function australiaCarrier(value) {
  const name=value.normalize('NFKC').replace(/\s+/g,'').toLowerCase();
  return ['australiapost','auspost','australianpostalcorporation'].includes(name);
}
export function answerAustralia(carrier,area,now=Date.now()) {
  const refuse=(error,message)=>({status:422,body:{carrier,area,error,message,source:{...POLICY}}});
  const resolved=resolveAustraliaArea(area);
  if (resolved.error) return refuse(resolved.error,resolved.message);
  const code=resolved.code;
  if (['2899','6798','6799'].includes(code)) return refuse('UNSUPPORTED_POSTCODE_SCOPE','External-territory postal arrangements need separate evidence. No carrier verdict is established here.');
  const age=now-Date.parse(AU_SNAPSHOT);
  if (!Number.isFinite(age) || age<0 || age>=MAX_AGE) return refuse('POSTCODE_SNAPSHOT_EXPIRED','The dated postcode snapshot must be refreshed and reverified before a supported Boolean is available.');
  const rows=Object.hasOwn(AU_RECORDS,code) ? AU_RECORDS[code] : null;
  if (!rows) return refuse('POSTCODE_NOT_FOUND','No exact matching source record exists in this snapshot. Missing postcode data does not establish non-serviceability.');
  if (!corroborated.has(code)) return refuse('POSTCODE_UNCORROBORATED','GeoNames lists this code but the independent ABS ASGS2021 postal-area source does not corroborate it. This can include non-geographic codes; no Boolean is asserted.');
  return {status:200,body:{
    carrier,area,serviceable:true,services:['Ordinary (stamped) letters'],country:'Australia',
    summary:`Australia Post has a published national letter network; ${code} is listed in the dated Australian postcode source.`,
    coverage_semantics:'Country-level letter network only. Does not verify delivery to an individual address, current disruptions, delivery dates, parcel or express products, origin lane, weight/dimensions, dangerous goods, customs or shipment acceptance.',
    basis:'published_national_letter_network_and_exact_postcode',
    source:{...POLICY},
    postcode_crosscheck:{url:'https://geo.abs.gov.au/arcgis/rest/services/ASGS2021/POA/MapServer/0',
      dataset:'ABS ASGS2021 Postal Areas',postcode:code,
      scope:'Independent historical geographic postal-area membership only; not a current address or carrier delivery check.'},
    postcode_source:{
      url:'https://download.geonames.org/export/zip/AU.zip',retrieved_at:AU_SNAPSHOT,
      license:'CC BY 4.0',license_url:'https://creativecommons.org/licenses/by/4.0/',
      attribution:'Postal-code records: GeoNames (https://www.geonames.org). Original source row order and field text preserved.',
      fields:['country_code','postal_code','place_name','admin_name1','admin_code1','admin_name2','admin_code2','admin_name3','admin_code3','latitude','longitude','accuracy'],
       records:(resolved.records || rows).map(r=>[...r]),
     },
     ...(resolved.input_kind==='postcode' ? {} : {area_resolution:{
       method:'exact_complete_source_record_match',input_kind:resolved.input_kind,postcode:code,
       locality_names:[...new Set(resolved.records.map(r=>r[2]))],
       states:[...new Set(resolved.records.map(r=>r[3]))],
       scope:'Locality/postcode membership only; not address existence or individual-address serviceability.',
     }}),
    as_of:AU_SNAPSHOT,as_of_semantics:'Dated postcode retrieval, not a real-time disruption or shipment-acceptance check. Policy publication is July 2026.',
  }};
}
