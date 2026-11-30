// Selected/adapted human-authored CC BY-SA 4.0 clauses. No inferred risk labels.
import { normalizeHistoricalDateSpelling } from './historical-date.mjs';
import { separateEvidenceCitations } from './evidence-citation.mjs';
const SOURCE = 'https://en.wikipedia.org/w/index.php?title=Red_Sea_crisis&oldid=1378533380';
const SHA = '41bf17ccf751e4f94fdbbd468e511b5827b2aee76a7715a044c94f47fc3229ed';
const FETCHED = '2026-11-14T19:16:20.511989+00:00';
const DEC15 = 'https://www.cnbc.com/2023/12/15/shipping-giants-hapag-lloyd-and-maersk-pause-red-sea-travel.html';
const DEC18 = 'https://www.bbc.com/news/business-67748605';
const FACTS = [
  {carrier: 'maersk', pattern: /\bMaersk\b/i, date: '2023-12-15', paragraph: 65, cross: DEC15,
    statement: 'Major shipping companies suspended ship traffic through the Red Sea due to the attacks, including Maersk.'},
  {carrier: 'hapag-lloyd', pattern: /\bHapag[- ]Lloyd\b/i, date: '2023-12-15', paragraph: 65, cross: DEC15,
    statement: 'Major shipping companies suspended ship traffic through the Red Sea due to the attacks, including Hapag-Lloyd.'},
  {carrier: 'bp', pattern: /\bBP\b/i, date: '2023-12-18', paragraph: 65, cross: DEC18,
    statement: 'On 18 December, the British multinational oil and gas company BP also suspended all shipments through the Red Sea.'},
  {carrier: 'evergreen', pattern: /\bEvergreen\b/i, date: '2023-12-18', paragraph: 67, cross: DEC18,
    statement: 'On 18 December 2023, Evergreen Marine Corporation announced it was suspending its import and export service to Israel because of risk and safety considerations.'}
];

function reportedDate(subject) {
  const values = [];
  let remainder = subject.replace(/\b(2023-12-(?:15|18))\b/g, (_, date) => { values.push(date); return ''; });
  remainder = remainder.replace(/\bDecember\s+(15|18),?\s+2023\b/gi, (_, day) => { values.push(`2023-12-${day}`); return ''; });
  remainder = remainder.replace(/\b(15|18)\s+December\s+2023\b/gi, (_, day) => { values.push(`2023-12-${day}`); return ''; });
  // No other numeric date, day, time, window or year can be silently discarded.
  return values.length === 1 && !/\d/.test(remainder) ? values[0] : null;
}

export function redseaEvidence(subject) {
  if (typeof subject !== 'string') return null;
  const cited = separateEvidenceCitations(subject, [SOURCE, DEC15, DEC18]);
  if (!cited) return null;
  subject = cited.subject;
  subject = normalizeHistoricalDateSpelling(subject);
  if (!/\bRed Sea\b/i.test(subject)) return null;
  if (!/\b(?:suspension|suspended|pause|paused|suspending)\b/i.test(subject) || !/\b(?:reported|documented|statement|announced|announcement)\b/i.test(subject)) return null;
  if (/\b(?:today|tomorrow|yesterday|current|currently|now|next|latest|live|forecast|predict|hypothetical|suppose|assume|restart|resumption|resume|reopened|reopening)\b/i.test(subject)) return null;
  if (/\b(?:before|after|between|since|until|throughout|during|excluding|except|not|without|avoid|avoids|avoiding|bypass|bypasses|bypassing)\b/i.test(subject)) return null;
  if (/\bCape of Good Hope\b|\b(?:MSC|CMA\s*CGM|COSCO|OOCL|Shell)\b/i.test(subject)) return null;
  const carriers = FACTS.filter(fact => fact.pattern.test(subject));
  if (carriers.length !== 1) return null;
  const fact = carriers[0];
  if (cited.citations.some(url => url !== SOURCE && url !== fact.cross)) return null;
  if (reportedDate(subject) !== fact.date) return null;
  if (fact.carrier === 'evergreen' && !/\bIsrael\b/i.test(subject)) return null;
  return {
    intent: 'SHIPMENT_DELAY_RISK', verdict: 'Insufficient Information', error: false,
    summary: `${fact.statement} Insufficient information for a shipment-specific delay grade or probability.`,
    factors: [{kind: 'documented_historical_carrier_suspension', carrier: fact.carrier,
      reported_date: fact.date, date_semantics: 'As reported on this date, not a verified advisory issue timestamp or an all-day operational guarantee.',
      source_extract: fact.statement, source_paragraph_index: fact.paragraph,
      applicability: 'Documented historical carrier context; individual shipment exposure and delivery commitment are unverified.'}],
    model: 'none', detail: 'Selected historical public source evidence; no language-model provider was invoked.',
    provider_diagnostics: {invoked: false, reason: 'documented_historical_redsea_suspension'},
    source: SOURCE, source_sha256: SHA, as_of: FETCHED, cross_check_source: fact.cross,
    attribution: 'Wikipedia contributors, Red Sea crisis, revision 1378533380; selected/adapted clauses with reference superscripts removed and carrier list shortened; CC BY-SA 4.0.',
    license: 'https://creativecommons.org/licenses/by-sa/4.0/',
    missing_fields: {risk_level: 'No shipment-specific source-issued grade.', delay_probability: 'No calibrated shipment-delay probability.'},
    scope: 'Historical documentary carrier evidence only, not live tracking, exact advisory timing, an access guarantee, a delivery commitment or a shipment outcome.'
  };
}
