// Explicit article-publication suffixes are retrieval constraints, not topic facts.
// Reuse the existing year parser without changing its other worker consumers.
import { discoveryDates, InvalidDiscoveryRequest } from './discovery_dates.mjs';

export function publicationWindow(question, today) {
  const match = question.match(/\s+(?:in|from)\s+(?:articles|papers|studies)\s+published\s+(.+?)[?.!]*$/i);
  if (!match) return null;
  const parsed = discoveryDates('published '+match[1], today);
  if (!parsed.constraints.length || parsed.topic.replace(/[\s?.!]/g, ''))
    throw new InvalidDiscoveryRequest('Supply one supported publication-year window; additional scientific restrictions must remain in the topic.');
  const topic = question.slice(0, match.index).trim();
  if (!topic) throw new InvalidDiscoveryRequest('Supply the scientific question before its article-publication constraint.');
  return {topic, from_year: parsed.fromYear, to_year: parsed.toYear, until_date: parsed.untilDate,
    constraints: parsed.constraints, phrase: match[0].trim(),
    scope: 'First publication date reported by Europe PMC, corroborated against the earliest primary electronic/print publication year; not a study-enrollment or observation window.'};
}

export function indexDateInWindow(record, window) {
  if (!window) return true;
  const date = record.firstPublicationDate;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return false;
  const year = Number(date.slice(0,4));
  return (!window.from_year || year >= window.from_year) && (!window.to_year || year <= window.to_year) && date <= window.until_date;
}

export function primaryPublicationYears(xml) {
  const metadata = xml.match(/<article-meta\b[^>]*>([\s\S]*?)<\/article-meta>/)?.[1] || '';
  const years = [];
  for (const [,attributes,body] of metadata.matchAll(/<pub-date\b([^>]*)>([\s\S]*?)<\/pub-date>/gi)) {
    const type = attributes.match(/\bpub-type=["']([^"']+)["']/i)?.[1];
    const dateType = attributes.match(/\bdate-type=["']([^"']+)["']/i)?.[1];
    const format = attributes.match(/\bpublication-format=["']([^"']+)["']/i)?.[1];
    if (!/^(?:epub|ppub|epub-ppub)$/i.test(type || '') &&
        !(dateType?.toLowerCase()==='pub' && /^(?:electronic|print)$/i.test(format || ''))) continue;
    const year = Number(body.match(/<year\b[^>]*>\s*(\d{4})\s*<\/year>/i)?.[1]);
    if (Number.isInteger(year) && year>=1900 && year<=2099) years.push(year);
  }
  return [...new Set(years)].sort((a,b)=>a-b);
}

export function primaryYearInWindow(years, record, window) {
  if (!window) return true;
  const year = years[0];
  return Number.isInteger(year) && year===Number(record.firstPublicationDate?.slice(0,4)) &&
    (!window.from_year || year>=window.from_year) && (!window.to_year || year<=window.to_year);
}
