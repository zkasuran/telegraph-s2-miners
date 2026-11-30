// CISA's own CC0 KEV mirror; never an inferred exploitation label.
export const KEV_PRIMARY='https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json';
export const KEV_MIRROR='https://raw.githubusercontent.com/cisagov/kev-data/main/known_exploited_vulnerabilities.json';

function validate(d) {
  if (!Array.isArray(d?.vulnerabilities) || !Number.isInteger(d.count) ||
      d.count <= 0 || d.count !== d.vulnerabilities.length || d.count > 10000 ||
      typeof d.catalogVersion !== 'string' || !/^\d{4}\.\d{2}\.\d{2}$/.test(d.catalogVersion) ||
      typeof d.dateReleased !== 'string' || !Number.isFinite(Date.parse(d.dateReleased)) ||
      Date.parse(d.dateReleased)>Date.now()+300000) throw Error('Incomplete or invalid CISA catalog');
  const ids=new Set();
  for(const row of d.vulnerabilities){
    if (!/^CVE-\d{4}-\d{4,7}$/.test(row?.cveID || '') || ids.has(row.cveID) ||
        ['vendorProject','product','vulnerabilityName','dateAdded'].some(k=>typeof row[k]!=='string'||!row[k].trim()))
      throw Error('Incomplete or duplicate CISA record');
    ids.add(row.cveID);
  }
  return d;
}

export async function loadKevSource(fetchJson) {
  let primaryError=null;
  for(const source of [KEV_PRIMARY,KEV_MIRROR]){
    try {
      const document=validate(await fetchJson(source,5000));
      return {document,source,observed_at:new Date().toISOString(),
        fallback:source===KEV_MIRROR,primary_error:primaryError};
    }catch(error){
      if(source===KEV_MIRROR)throw error;
      primaryError=String(error.message).slice(0,160);
    }
  }
}
