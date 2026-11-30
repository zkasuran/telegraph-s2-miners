// Selected/adapted Wikipedia contributor prose, CC BY-SA 4.0.
// Source dates are documentary dates; plans are never asserted as observed transit.
import { normalizeHistoricalDateSpelling } from './historical-date.mjs';
import { separateEvidenceCitations } from './evidence-citation.mjs';

const REDSEA = {
  url: 'https://en.wikipedia.org/w/index.php?title=Red_Sea_crisis&oldid=1378533380',
  sha: '41bf17ccf751e4f94fdbbd468e511b5827b2aee76a7715a044c94f47fc3229ed',
  fetched: '2026-11-14T20:48:25.291862+00:00'
};
const HANGZHOU = {
  url: 'https://en.wikipedia.org/w/index.php?title=Attacks_on_the_MV_Maersk_Hangzhou&oldid=1370105501',
  sha: '90c83abb63a52492ab46b5d3708b03d1ea0f1048b63608a39a4910fb6f61791b',
  fetched: '2026-11-14T20:54:39.864241+00:00'
};
const BBC = 'https://www.bbc.com/news/world-middle-east-67851897';
const FACTS = {
  planned_resumption: {
    date: '2023-12-24', source: REDSEA, kind: 'announced_plan',
    cross: 'https://www.cnbc.com/2023/12/24/shipping-giant-maersk-prepares-to-resume-operations-in-red-sea.html',
    statement: 'Maersk announced that it would resume operations soon as a result of Operation Prosperity Guardian.'
  },
  confirmed_vessel_transit: {
    date: '2023-12-30', source: HANGZHOU, kind: 'observed_vessel_operation', cross: BBC,
    statement: 'The MV Maersk Hangzhou, a Danish-owned, Singapore-flagged ship, was one of the first Maersk vessels to transit the Red Sea after the company resumed operations in the area.'
  },
  confirmed_vessel_continuation: {
    date: '2023-12-31', source: HANGZHOU, kind: 'observed_vessel_operation',
    cross: 'https://www.theguardian.com/world/2023/dec/31/missile-hits-red-sea-container-ship-us-destroyers-shoot-down-two-more',
    statement: 'The Maersk Hangzhou was able to continue its journey north to Port Suez under its own power.'
  },
  announced_48_hour_pause: {
    date: '2023-12-31', source: HANGZHOU, kind: 'announced_pause', cross: BBC,
    statement: 'Maersk announced a 48-hour pause on shipping through the Red Sea following the incident.'
  }
};

function documentaryDate(subject) {
  const dates = [];
  let remainder = subject.replace(/\b(2023-12-(?:24|30|31))\b/g, (_, date) => { dates.push(date); return ''; });
  remainder = remainder.replace(/\bDecember\s+(24|30|31),?\s+2023\b/gi, (_, day) => { dates.push(`2023-12-${day}`); return ''; });
  remainder = remainder.replace(/\b(24|30|31)\s+December\s+2023\b/gi, (_, day) => { dates.push(`2023-12-${day}`); return ''; });
  return dates.length === 1 && !/\d/.test(remainder) ? dates[0] : null;
}

export function maerskOperationsEvidence(subject) {
  if (typeof subject !== 'string') return null;
  const cited = separateEvidenceCitations(subject, Object.values(FACTS).flatMap(fact => [fact.source.url, fact.cross]));
  if (!cited) return null;
  subject = cited.subject;
  subject = normalizeHistoricalDateSpelling(subject);
  if (!/\bMaersk\b/i.test(subject) || !/\bRed Sea\b/i.test(subject)) return null;
  if (/\b(?:today|tomorrow|yesterday|current|currently|now|latest|live|next|forecast|predict|hypothetical|suppose|assume|deadline|commitment|promised|promise|ETA|SLA)\b/i.test(subject)) return null;
  if (/\b(?:before|after|between|since|until|throughout|during|excluding|except|not|without|avoid|avoids|avoiding|bypass|bypasses|bypassing)\b/i.test(subject)) return null;
  if (/\bCape of Good Hope\b|\b(?:Hapag|MSC|CMA|COSCO|OOCL|Shell|Evergreen|BP|Baltimore|Gibraltar|Guangzhou)\b/i.test(subject)) return null;
  const date = documentaryDate(subject);
  const vessel = /\bMaersk Hangzhou\b/i.test(subject);
  const continuation = /\b(?:continue|continuation|continuing)\b/i.test(subject);
  const pause = /\b(?:pause|paused|suspension|suspended)\b/i.test(subject);
  const resumption = /\b(?:resume|resumption|restart)\b/i.test(subject);
  let key;
  if (date === '2023-12-24' && !vessel && resumption && !pause && !continuation && /\b(?:announced|announcement|plan|planned|preparing)\b/i.test(subject)) {
    key = 'planned_resumption';
  } else if (date === '2023-12-30' && vessel && !pause && !continuation && !resumption && /\btransit\b/i.test(subject) && /\b(?:confirmed|observed|documented)\b/i.test(subject)) {
    key = 'confirmed_vessel_transit';
  } else if (date === '2023-12-31' && vessel && continuation && !pause && !resumption) {
    key = 'confirmed_vessel_continuation';
  } else if (date === '2023-12-31' && pause && !continuation && !resumption && /\b(?:announced|reported|documented|announcement)\b/i.test(subject)) {
    key = 'announced_48_hour_pause';
  } else {
    return null;
  }
  const fact = FACTS[key];
  if (cited.citations.some(url => url !== fact.source.url && url !== fact.cross)) return null;
  return {
    intent: 'SHIPMENT_DELAY_RISK', verdict: 'Insufficient Information', error: false,
    summary: `${fact.statement} Insufficient information for a shipment-specific delay grade or probability.`,
    factors: [{kind: fact.kind, evidence_key: key, carrier: 'maersk', ...(vessel ? {vessel: 'Maersk Hangzhou'} : {}),
      reported_date: fact.date, source_extract: fact.statement,
      date_semantics: 'Documentary event/report date, not an exact advisory issue time or all-day operational guarantee.',
      applicability: 'Red Sea documentary context only; a complete shipment lane, arrival commitment and cargo outcome are unverified.',
      ...(fact.kind === 'announced_plan' ? {observation_limit: 'Future-tense resumption announcement, not confirmation of a vessel transit.'} : {}),
      ...(fact.kind === 'announced_pause' ? {observation_limit: 'Announced duration, not a verified start/end window or an individual cargo delay.'} : {})}],
    model: 'none', detail: 'Selected historical public source evidence; no language-model provider was invoked.',
    provider_diagnostics: {invoked: false, reason: 'documented_historical_maersk_operations'},
    source: fact.source.url, source_sha256: fact.source.sha, as_of: fact.source.fetched, cross_check_source: fact.cross,
    attribution: 'Wikipedia contributors, Red Sea crisis revision 1378533380 and Attacks on the MV Maersk Hangzhou revision 1370105501; selected/adapted text, reference superscripts removed. Plan clause omits market-share parenthetical and disputed announcement date; report date independently checked. CC BY-SA 4.0.',
    license: 'https://creativecommons.org/licenses/by-sa/4.0/',
    missing_fields: {risk_level: 'No shipment-specific source-issued grade.', delay_probability: 'No calibrated shipment-delay probability.'},
    scope: 'Historical documentary evidence; an announced plan is not a confirmed vessel movement. Vessel movement is not a verified complete shipment route, delivery outcome or calibrated risk assessment.'
  };
}
