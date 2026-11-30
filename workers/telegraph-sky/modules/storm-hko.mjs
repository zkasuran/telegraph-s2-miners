// Current official HKO bulletins, not generated forecasts, translated labels or CAP.
export const HKO_SUMMARY = 'https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=warnsum&lang=en';
export const HKO_INFO = 'https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=warningInfo&lang=en';
export const HKO_CREDIT = 'Hong Kong Observatory / Government of the Hong Kong Special Administrative Region, via DATA.GOV.HK, ownership of intellectual property rights acknowledged. DATA.GOV.HK Terms of Use v1.2 (https://data.gov.hk/en/terms-and-conditions), free attributed commercial and non-commercial reuse. Original warning text and codes retained; current-bulletin matching and formatting by SkyWire, not an HKO product.';
export const hkoSource = url => url === HKO_SUMMARY || url === HKO_INFO;
// Only a source-resolved Hong Kong entity. Nearby mainland/Macao coordinates or
// an approximate rectangle cannot establish jurisdiction; no nearest-place guess.
export const hkoRegion = g => g.qid === 'Q8646';
function check(ok, why) { if (!ok) throw new Error('HKO: ' + why); }
function clock(s, now) {
  check(typeof s === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(s), 'missing timezone-qualified timestamp');
  const t = Date.parse(s); check(Number.isFinite(t) && t <= now + 60000, 'invalid/future timestamp'); return t;
}
const CODES = {
  WFIRE:['WFIREY','WFIRER'], WFROST:['WFROST'], WHOT:['WHOT'], WCOLD:['WCOLD'],
  WMSGNL:['WMSGNL'], WRAIN:['WRAINA','WRAINR','WRAINB'], WFNTSA:['WFNTSA'],
  WL:['WL'], WTCSGNL:['TC1','TC3','TC8NE','TC8SE','TC8NW','TC8SW','TC9','TC10','CANCEL'],
  WTMW:['WTMW'], WTS:['WTS']
};
export function hkoWarnings(summary, info, g, now) {
  check(hkoRegion(g), 'unresolved Hong Kong jurisdiction');
  check(summary && typeof summary === 'object' && !Array.isArray(summary) && Object.keys(summary).length <= 11, 'invalid current summary');
  // Documented no-warning response can be empty; a missing detail list is not
  // acceptable when an active summary warning needs its original issuer text.
  const details = info?.details ?? [];
  check(info && typeof info === 'object' && !Array.isArray(info) && Array.isArray(details) && details.length <= 32, 'invalid warning information');
  const alerts = []; let cancelled = 0;
  for (const [key, warning] of Object.entries(summary)) {
    check(CODES[key] && warning && CODES[key].includes(warning.code) && typeof warning.name === 'string' && warning.name.length > 0, 'unknown warning identity');
    check(['ISSUE','REISSUE','CANCEL','EXTEND','UPDATE'].includes(warning.actionCode), 'unknown action');
    const issued = clock(warning.issueTime,now), updated = clock(warning.updateTime,now);
    check(updated >= issued, 'update precedes issue');
    const expiry = warning.expireTime == null ? null : clockFuture(warning.expireTime);
    if (warning.actionCode === 'CANCEL' || warning.code === 'CANCEL' || expiry !== null && expiry <= now) { cancelled++; continue; }
    const matches = details.filter(d => d?.warningStatementCode === key &&
      (!['WFIRE','WRAIN','WTCSGNL'].includes(key) || d.subtype === warning.code));
    check(matches.length === 1, 'active warning lacks unambiguous matching detail');
    const detail = matches[0], detailUpdated = clock(detail.updateTime,now);
    check(detailUpdated >= updated && detailUpdated >= issued, 'detail is older than active summary');
    check(Array.isArray(detail.contents) && detail.contents.length > 0 && detail.contents.length <= 100 &&
      detail.contents.every(s => typeof s === 'string' && s.trim().length > 0) && detail.contents.join('\n\n').length <= 100000, 'missing original warning text');
    const original = detail.contents.join('\n\n');
    // HKO has no CAP severity field. Only copy the exact severity word actually
    // supplied for fire risk; never infer a CAP class from a colour/signal number.
    const fireRisk = key === 'WFIRE' ? /\bthe fire risk is (Extreme|Severe|Moderate|Minor)\./.exec(original)?.[1] : null;
    alerts.push({
      id: `${key}:${warning.code}:${warning.issueTime}`, event: warning.name,
      severity: fireRisk || 'Unknown', severity_scope: fireRisk ? 'Exact issuer fire-risk word, not a CAP severity or storm probability' : 'Issuer does not supply a CAP severity; original code/type retained',
      issuer_code: warning.code, issuer_type: warning.type ?? null, action_code: warning.actionCode,
      description: original, instruction: null, original_contents: [...detail.contents],
      onset: warning.issueTime, effective: warning.issueTime, sent: warning.issueTime,
      ends: null, expires: warning.expireTime ?? null, summary_updated_at: warning.updateTime,
      detail_updated_at: detail.updateTime, temporal_status: 'in_force_in_current_issuer_snapshot',
      event_end_known: false, expiry_known: expiry !== null,
      area: key === 'WFNTSA' ? 'Northern New Territories (issuer subregional warning; exact site applicability unresolved)' : 'Hong Kong (territory-level bulletin; site exposure remains conditional)',
      source: 'Hong Kong Observatory', source_url: HKO_INFO, summary_source_url: HKO_SUMMARY,
      issuer_url: 'https://www.hko.gov.hk/en/wxinfo/currwx/warning.htm',
      applicability: 'Current territory-level issuer bulletin at retrieval, not a prediction of warning duration or a pinpoint impact at these forecast coordinates.'
    });
  }
  return {alerts, cancelled_or_expired:cancelled,
    scope:'Current HKO warnings for source-resolved Hong Kong, not every warning service or future warning coverage. Unknown event ends/expiry remain null; status is checked against the summary. New warnings or cancellations after retrieval may not yet appear.'};
}
function clockFuture(s) {
  check(typeof s === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(s) && Number.isFinite(Date.parse(s)), 'invalid expiry');
  return Date.parse(s);
}
