// Original normalization of documented USGS instantaneous-value single-site URLs.
// Evidence: USGS IV documentation, URL Format / Major Filters / Date Ranges.
// This is an identifier alias; network retrieval and measurement extraction remain
// in the established USGS adapter. An arbitrary user URL is never fetched.
import {verifySensor as existing, nativeMetric} from './native-units.mjs';
import {parseInput} from './sensor.mjs';
import {publicID, publicMetric, inferredPublicMetric} from './public-observations.mjs';

const fail = reason => ({intent:'SENSOR_TELEMETRY_VERIFY_GENERAL', ok:false, model_used:false,
  error:'invalid_params', verdict:'Insufficient information',
  summary:`Insufficient information. ${reason}`, as_of:new Date().toISOString()});

export function normalizeUSGSURL(q) {
  const urls = [];
  const params = new URLSearchParams();
  for (const [key, value] of q) {
    if (value.length > 20000) throw new Error('The sensor input exceeds 20,000 characters.');
    if (['sensor','metric'].includes(key) && new TextEncoder().encode(value).length > 256) {
      throw new Error(`${key} exceeds the canonical 256-byte limit.`);
    }
    const replaced = value.replace(/https:\/\/waterservices\.usgs\.gov(?=[/:?#]|$)[^\s"'<>\\]*/gi, raw => {
      // A sentence's terminal period is not part of the publisher's query value.
      const token = raw.replace(/[.]$/, '');
      const suffix = raw.slice(token.length);
      const url = new URL(token);
      if (url.origin !== 'https://waterservices.usgs.gov' || !/^\/nwis\/iv\/$/.test(url.pathname) || url.hash || url.username || url.password) {
        throw new Error('Use the documented HTTPS USGS /nwis/iv/ single-site current-reading URL.');
      }
      const fields = new Map();
      for (const [name,val] of url.searchParams) {
        const k = name.toLowerCase();
        if (!['sites','format','parametercd','sitestatus'].includes(k)) {
          throw new Error('A USGS URL with date ranges, other filters or unknown arguments cannot identify a current single-site reading.');
        }
        if (fields.has(k)) throw new Error('Repeated USGS URL arguments are ambiguous.');
        fields.set(k,val);
      }
      const id = fields.get('sites');
      if (!/^\d{8,15}$/.test(id || '')) throw new Error('A USGS URL must identify exactly one site; station lists are not a single device.');
      if (fields.has('format') && !/^(?:json(?:,1\.1)?|rdb(?:,1\.0)?)$/i.test(fields.get('format'))) {
        throw new Error('Unsupported USGS URL output format.');
      }
      if (fields.has('sitestatus') && !/^all$/i.test(fields.get('sitestatus'))) {
        throw new Error('Unsupported USGS siteStatus filter.');
      }
      const codes = fields.get('parametercd');
      if (codes !== undefined && !/^\d{5}(?:,\d{5})*$/.test(codes)) throw new Error('Malformed USGS parameterCd filter.');
      urls.push({url:token,id,codes:codes?.split(',') || null});
      return `USGS site ${id}${suffix}`;
    });
    params.append(key,replaced);
  }
  if (!urls.length) return null;
  for (const key of ['sensor','metric','max_age_s']) {
    if (new Set(q.getAll(key)).size > 1) throw new Error(`Conflicting ${key} parameters.`);
  }
  if (new Set(urls.map(u => u.id)).size !== 1) throw new Error('Multiple USGS URL sites are not a single device.');
  const input = parseInput(params), identity = publicID(input.sensor);
  if (!identity || identity.conflict || identity.source !== 'usgs' || identity.id !== urls[0].id || input.supplied) {
    throw new Error('The USGS URL does not unambiguously identify the requested public device.');
  }
  const spec = input.metric ? publicMetric(input.metric,'usgs') || nativeMetric(input.metric,'usgs')?.spec : inferredPublicMetric(input.subject,'usgs');
  if (!spec) throw new Error('Specify one supported USGS metric and unit.');
  if (urls.some(u => u.codes && !u.codes.includes(spec.field))) {
    throw new Error('The requested quantity is excluded by the USGS URL parameterCd filter.');
  }
  return {params, urls:[...new Set(urls.map(u => u.url))]};
}

export async function verifySensor(q, fetcher = fetch) {
  // Preserve the existing behavior for all unrelated sources/requests.
  if (![...q.values()].some(v => /https:\/\/waterservices\.usgs\.gov(?=[/:?#]|$)/i.test(v))) return existing(q,fetcher);
  let request;
  try { request = normalizeUSGSURL(q); }
  catch (error) { return fail(error.message); }
  const answer = await existing(request?.params || q,fetcher);
  if (!request || !answer.ok) return answer;
  return {...answer, requested_sensor_urls:request.urls,
    request_normalization:`usgs_single_site_url${answer.request_normalization ? '; '+answer.request_normalization : ''}`};
}
