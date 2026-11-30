// Bounded historical source extracts. No shipment grades or probabilities are inferred.
import { evidence } from './closure-facts.mjs';
import { normalizeHistoricalDateSpelling } from './historical-date.mjs';

function milestone(subject) {
  if (!/\bBaltimore\b/i.test(subject) || !/\b(?:Fort McHenry|Francis Scott Key|Key Bridge)\b/i.test(subject)) return null;
  if (!/\b(?:channel|port access|maritime access)\b/i.test(subject)) return null;
  if (/\b(?:today|tomorrow|yesterday|currently|now|next week|this week|latest|live)\b/i.test(subject)) return null;
  const dates = [...subject.matchAll(/\b(\d{4}-\d{2}-\d{2})\b/g)].map(m => m[1]);
  const months = {january: '01', february: '02', march: '03', april: '04', may: '05', june: '06',
    july: '07', august: '08', september: '09', october: '10', november: '11', december: '12'};
  for (const m of subject.matchAll(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),?\s+(\d{4})\b/gi)) {
    dates.push(`${m[3]}-${months[m[1].toLowerCase()]}-${m[2].padStart(2, '0')}`);
  }
  for (const m of subject.matchAll(/\b(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})\b/gi)) {
    dates.push(`${m[3]}-${months[m[2].toLowerCase()]}-${m[1].padStart(2, '0')}`);
  }
  const unique = [...new Set(dates)];
  if (unique.length !== 1) return null;
  // Avoid interpreting a dated event as a complete intra-day interval or deadline.
  if (/\b\d{1,2}:\d{2}\b|\d{4}-\d{2}-\d{2}T|\b(?:before|after|between|since|until|through)\s+(?:March|April|June|\d{4})/i.test(subject)) return null;
  if (/\b(?:before|after|between|since|until|through|from)\s+\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\b|\b\d{1,2}(?:\s+(?:January|February|March|April|May|June|July|August|September|October|November|December))?\s*(?:[-–—]|to\b|through\b|and\b)\s*\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\b/i.test(subject)) return null;
  return evidence.milestones.find(m => m.date === unique[0]) ?? null;
}

export function portClosureEvidence(subject) {
  subject = normalizeHistoricalDateSpelling(subject);
  const event = milestone(subject);
  if (!event) return null;
  return {
    intent: 'SHIPMENT_DELAY_RISK', verdict: 'Insufficient Information', error: false,
    summary: `Insufficient information for shipment delay risk from this historical port-access record. ${event.statement}`,
    factors: [{kind: 'documented_port_access_milestone', date: event.date,
      status: event.status, source_extract: event.statement}],
    model: 'none', detail: 'Historical public source extract; no language-model provider was invoked.',
    provider_diagnostics: {invoked: false, reason: 'documented_historical_port_access'},
    source: evidence.source, cross_check_source: event.cross_check_url,
    as_of: evidence.source_fetched_at, source_sha256: evidence.source_sha256,
    attribution: 'Wikipedia contributors, Francis Scott Key Bridge collapse; selected text with reference superscripts removed, CC BY-SA 4.0.',
    license: 'https://creativecommons.org/licenses/by-sa/4.0/',
    scope: 'A documented 2024 channel-access milestone, not live port status, an intra-day access guarantee, a shipment outcome or a calibrated delay probability.'
  };
}
