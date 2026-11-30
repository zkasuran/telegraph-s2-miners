// Source-only, bounded historical scope. Selected/adapted CC BY-SA 4.0 text;
// superscripts removed, carrier list shortened and issue dates withheld where
// publisher chronology disagrees. No risk grades or probabilities are inferred.
import { normalizeHistoricalDateSpelling } from './historical-date.mjs';
const SOURCE = 'https://en.wikipedia.org/w/index.php?title=Francis_Scott_Key_Bridge_collapse&oldid=1383577320';
const SHA = '3e8c0d85616cd809dc66800500705ed90eaabaafd315889f7cda5cbe18560877';
const FETCHED = '2026-11-09T18:52:31.910256+00:00';
const DIVERSION = 'https://www.cnbc.com/2024/03/27/in-baltimore-bridge-crisis-shippers-left-on-hook-for-cargo-pickup.html';
const TERMINAL = 'https://www.thebaltimorebanner.com/economy/port-of-baltimore-tradepoint-atlantic-5MJBB2YV7RFMZEMODG26O53TQY/';
const MAY = 'https://www.cnbc.com/2024/05/07/shipping-giant-maersk-says-baltimore-port-return-decision-is-near.html';
export const extracts = {
  terminal: "Only one part of the Port of Baltimore was unaffected: the Tradepoint Atlantic marine terminal at Sparrows Point, on the seaward side of the Key Bridge.",
  trucking: 'Trucking facilities remained operational.',
  maersk: 'Maersk, however, announced that it would arrange transport for cargo from diversion ports to its clients.',
  force_majeure: 'CMA CGM, COSCO and Evergreen declared force majeure, allowing them to terminate their contracts of carriage with clients once cargo is delivered to diversion ports.',
  maersk_may: 'On May 7, Maersk North America\'s president said the company would decide within 5 to 10 days whether to restart operations in Baltimore if the channel were reopened by the end of the month.'
};

function dates(subject) {
  const values = [...subject.matchAll(/\b(\d{4}-\d{2}-\d{2})(?!\d)/g)].map(m => m[1]);
  const months = {january: '01', february: '02', march: '03', april: '04', may: '05', june: '06',
    july: '07', august: '08', september: '09', october: '10', november: '11', december: '12'};
  for (const m of subject.matchAll(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),?\s+(\d{4})\b/gi)) {
    values.push(`${m[3]}-${months[m[1].toLowerCase()]}-${m[2].padStart(2, '0')}`);
  }
  for (const m of subject.matchAll(/\b(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})\b/gi)) {
    values.push(`${m[3]}-${months[m[2].toLowerCase()]}-${m[1].padStart(2, '0')}`);
  }
  return [...new Set(values)];
}

function answer(statement, factor, crossCheck) {
  return {
    intent: 'SHIPMENT_DELAY_RISK', verdict: 'Insufficient Information', error: false,
    summary: `${statement} Insufficient information for a shipment-specific delay grade or probability.`,
    factors: [factor], model: 'none',
    detail: 'Selected historical public source evidence; no language-model provider was invoked.',
    provider_diagnostics: {invoked: false, reason: 'documented_historical_advisory_scope'},
    source: SOURCE, ...(crossCheck ? {cross_check_source: crossCheck} : {}),
    as_of: FETCHED, source_sha256: SHA,
    attribution: 'Wikipedia contributors, Francis Scott Key Bridge collapse; selected/adapted text, reference superscripts removed; issue dates and the later MSC event omitted from the shortened carrier list, CC BY-SA 4.0.',
    license: 'https://creativecommons.org/licenses/by-sa/4.0/',
    missing_fields: {risk_level: 'No shipment-specific source-issued grade.', delay_probability: 'No calibrated shipment-delay probability.'},
    scope: 'Historical documentary evidence only, not live carrier status, a full route/window match, a delivery commitment or a shipment outcome.'
  };
}

export function historicalAdvisoryEvidence(subject) {
  subject = normalizeHistoricalDateSpelling(subject);
  if (!/\bBaltimore\b/i.test(subject)) return null;
  const terminal = /\b(?:Tradepoint Atlantic|Sparrows Point)\b/i.test(subject);
  const trucking = /\btrucking facilities\b/i.test(subject);
  const carrierNames = [
    ['maersk', /\bMaersk\b/i], ['cma', /\bCMA\s*CGM\b/i],
    ['cosco', /\bCOSCO\b/i], ['evergreen', /\bEvergreen\b/i]
  ].filter(([, pattern]) => pattern.test(subject)).map(([name]) => name);
  const incident = /\b(?:Francis Scott Key|Key Bridge|bridge collapse)\b/i.test(subject);
  if (!incident || (!terminal && !trucking && !carrierNames.length)) return null;
  const requestedDates = dates(subject);
  // Only explicitly dated 2024 documentary queries enter this bounded source path.
  // Generic contemporary logistics requests retain their existing handler.
  if (!requestedDates.some(d => d.startsWith('2024-'))) return null;
  const ambiguous = requestedDates.length !== 1 ||
    /\b(?:today|tomorrow|yesterday|currently|now|next week|this week|latest|live)\b/i.test(subject) ||
    /\b\d{1,2}:\d{2}\b|\d{4}-\d{2}-\d{2}T|\b(?:before|after|between|since|until|through)\s+(?:January|February|March|April|May|June|July|August|September|October|November|December|\d{4})/i.test(subject) ||
    /\b(?:before|after|between|since|until|through|from)\s+\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\b|\b\d{1,2}(?:\s+(?:January|February|March|April|May|June|July|August|September|October|November|December))?\s*(?:[-–—]|to\b|through\b|and\b)\s*\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\b/i.test(subject) ||
    /\b(?:not|excluding|except|bypass(?:es|ing)?)\s+(?:the\s+)?(?:port\s+of\s+)?Baltimore\b/i.test(subject);
  if (ambiguous || carrierNames.length > 1 || (terminal && carrierNames.length)) {
    return answer('The requested route, carriers or time window cannot be matched unambiguously to this bounded historical evidence.',
      {kind: 'missing_route_or_window_evidence', requested_dates: requestedDates, advisory_applied: false}, null);
  }
  const date = requestedDates[0];
  let kind, statement, crossCheck;
  if (terminal && date === '2024-03-26') {
    kind = 'terminal_exception'; statement = extracts.terminal; crossCheck = TERMINAL;
  } else if (trucking && date === '2024-03-26') {
    kind = 'operational_trucking_facilities'; statement = extracts.trucking;
  } else if (carrierNames[0] === 'maersk' && date === '2024-05-07') {
    kind = 'conditional_carrier_restart_outlook'; statement = extracts.maersk_may; crossCheck = MAY;
  } else if (carrierNames.length === 1 && date === '2024-03-27') {
    kind = carrierNames[0] === 'maersk' ? 'carrier_landside_transport_statement' : 'diversion_port_carriage_termination';
    statement = carrierNames[0] === 'maersk' ? extracts.maersk : extracts.force_majeure;
    crossCheck = DIVERSION;
  } else {
    return answer('This bounded historical evidence does not establish the requested terminal, carrier or window status.',
      {kind: 'missing_historical_status_evidence', requested_dates: requestedDates, advisory_applied: false}, null);
  }
  return answer(statement, {kind, date, ...(carrierNames.length ? {carrier: carrierNames[0],
      date_semantics: 'As reported on this date, not a verified advisory issue timestamp.'} : {}),
    source_extract: statement, advisory_applied: false,
    applicability: 'Documented context only; shipment route exposure and delivery commitment are unverified.'}, crossCheck);
}
