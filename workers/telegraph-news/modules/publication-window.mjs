// Query-only UTC publication constraints. This is input parsing, never labels
// or news generation; factual publication precision is checked separately.
import { normalizePublicationTime } from './publication-time.mjs';

const DAY = 86400000;
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december'];
const WRITTEN_DAY = new RegExp('(?:^|\\s)on\\s+(?:(\\d{1,2})\\s+(' + MONTHS.join('|') +
  ')\\s+(\\d{4})|(' + MONTHS.join('|') + ')\\s+(\\d{1,2}),?\\s+(\\d{4}))[?!.]*$', 'i');
const WRITTEN_MONTH = new RegExp('\\s+(?:(?:in|during)\\s+)?(' + MONTHS.join('|') + ')\\s+(\\d{4})[?!.]*$', 'i');
// A bare number may belong to an event/title. Require an explicit year-role
// preposition, and consume only a complete unquoted trailing calendar year.
const CALENDAR_YEAR = /\s+(?:in|during)\s+(?:(?:the\s+)?(?:calendar\s+)?year\s+)?(\d{4})[?!.]*$/i;
function onDate(value) {
  const iso = /(?:^|\s)on\s+(\d{4}-[^\s"'“”]+?)[?!.]*$/i.exec(value);
  if (iso) return { index: iso.index, day: iso[1] };
  // Recognize only an unquoted trailing, full-month English calendar date.
  // Convert its spelling deterministically, then validate the actual calendar
  // through dayStart. Date.parse's locale-dependent written-date coercion is
  // deliberately avoided; publication facts still come only from publishers.
  const written = WRITTEN_DAY.exec(value);
  if (!written) return null;
  const day = written[1] || written[5], month = written[2] || written[4];
  const year = written[3] || written[6];
  return { index: written.index,
    day: `${year}-${String(MONTHS.indexOf(month.toLowerCase()) + 1).padStart(2, '0')}-${day.padStart(2, '0')}` };
}
function dayStart(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Use valid YYYY-MM-DD UTC publication dates.');
  const date = normalizePublicationTime(value + 'T00:00:00Z');
  if (!date.published_at) throw new Error('The publication-window date is not a valid calendar day.');
  return Date.parse(date.published_at);
}
function publicationBound(value) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return { time: dayStart(value), unit: DAY };
  // Exact query instants require an explicit known offset. Milliseconds are
  // the runtime's resolution: rejecting finer input prevents silent rounding
  // across an exclusive boundary. No unzoned local clock is assumed to be UTC.
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/i.test(value))
    throw new Error('Use YYYY-MM-DD or a timezone-qualified ISO timestamp with at most millisecond precision.');
  const normalized = normalizePublicationTime(value);
  if (!normalized.published_at || !normalized.local_offset_known)
    throw new Error('The publication-window timestamp must have a valid calendar, clock and known timezone.');
  return { time: Date.parse(normalized.published_at), unit: 1 };
}
function boundedISO(time) {
  if (time < dayStart('0001-01-01') || time > dayStart('9999-12-31') + DAY - 1)
    throw new Error('The publication-window boundary exceeds the supported calendar.');
  return new Date(time).toISOString();
}
function naturalOperatorWindow(raw, now) {
  // Only trailing, unquoted ISO-date bounds are operators. Ordinary prose and
  // literal article titles keep their words. No publisher dates are inferred.
  let value = raw;
  const bounds = [];
  const suffix = /(?:^|\s)(since|after|before)\s+(\d{4}-[^\s"'“”]+?)[?!.]*$/i;
  for (let match; (match = suffix.exec(value));) {
    const topic = value.slice(0, match.index).trim();
    if ((topic.match(/"/g) || []).length % 2 ||
        (topic.match(/“/g) || []).length !== (topic.match(/”/g) || []).length) return null;
    bounds.unshift({ operator: match[1].toLowerCase(), date: match[2] });
    value = topic;
  }
  if (!bounds.length) return null;
  const seen = new Set(), converted = [];
  let precise = false;
  for (const { operator, date } of bounds) {
    const key = operator === 'before' ? 'before' : 'after';
    if (seen.has(key)) throw new Error('A publication-window bound was repeated.');
    seen.add(key);
    const bound = publicationBound(date);
    precise ||= bound.unit === 1;
    const boundary = bound.time + (operator === 'after' ? bound.unit : 0);
    const normalized = boundedISO(boundary);
    converted.push(`${key}:${bound.unit === DAY ? normalized.slice(0, 10) : normalized}`);
  }
  if (absoluteWindow(value, now)) throw new Error('Use one publication-window notation.');
  const parsed = absoluteWindow(`${value} ${converted.join(' ')}`, now);
  parsed.window.basis = precise
    ? 'natural publication bounds: since inclusive; after excludes the named date or exact millisecond; before exclusive; timestamps normalized to UTC'
    : 'natural UTC dates: since includes that date; after excludes that date; before excludes that date';
  return parsed;
}
function absoluteWindow(raw, now = Date.now()) {
  let value = String(raw || '').normalize('NFC').replace(/\s+/g, ' ').trim();
  const relative = relativeCalendarWindow(value, now);
  if (relative) {
    // Two different windows must never become a quietly narrowed topic query.
    if (absoluteWindow(relative.query, now)) throw new Error('Use one explicit or relative publication window.');
    return relative;
  }
  const naturalOperators = naturalOperatorWindow(value, now);
  if (naturalOperators) return naturalOperators;
  let start = null, endExclusive = null, basis = null;
  const operators = [...value.matchAll(/(?:^|\s)(after|before):(\S+)/gi)];
  const markers = [...value.matchAll(/(?:^|\s)(?:after|before):/gi)];
  if (operators.length !== markers.length) throw new Error('A publication-window operator is missing its YYYY-MM-DD date.');
  const phrase = /\s+(?:from\s+(\S+)\s+to\s+(\S+)|between\s+(\S+)\s+and\s+(\S+))[?!.]*$/i.exec(value);
  // Ordinary topic prose ("from Earth to Mars") is not a date request. A
  // date-like endpoint still activates strict validation of both endpoints.
  const natural = phrase && phrase.slice(1).some(v => /^\d{4}-/.test(v || '')) ? phrase : null;
  // A trailing ISO calendar day is a publication constraint, not a search
  // concept. Reuse the same strict calendar validation and whole-day UTC
  // bounds as an inclusive from/to request. Ordinary "on Mars" prose and
  // quoted date-bearing titles are not changed.
  const single = onDate(value);
  const month = WRITTEN_MONTH.exec(value);
  const year = CALENDAR_YEAR.exec(value);
  if (year) {
    const topic = value.slice(0, year.index);
    if ((topic.match(/"/g) || []).length % 2 || (topic.match(/“/g) || []).length !== (topic.match(/”/g) || []).length) return null;
  }
  if (!operators.length && !natural && !single && !month && !year) return null;
  if (Number(Boolean(operators.length)) + Number(Boolean(natural)) + Number(Boolean(single)) + Number(Boolean(month)) + Number(Boolean(year)) > 1)
    throw new Error('Use one explicit publication-window notation.');
  if (operators.length) {
    const seen = new Set();
    for (const m of operators) {
      const key = m[1].toLowerCase();
      if (seen.has(key)) throw new Error('A publication-window bound was repeated.');
      seen.add(key);
      const t = publicationBound(m[2].replace(/[?!.]+$/, '')).time;
      if (key === 'after') start = t;
      else endExclusive = t;
    }
    value = value.replace(/(?:^|\s)(?:after|before):\S+/gi, ' ').replace(/\s+/g, ' ').trim();
    basis = operators.some(m => /T/i.test(m[2]))
      ? 'explicit publication bounds: after inclusive; before exclusive; timestamps normalized to UTC'
      : 'explicit UTC dates: after includes that date; before excludes that date';
  } else if (natural) {
    const first = publicationBound((natural[1] || natural[3]).replace(/[?!.]+$/, ''));
    const last = publicationBound((natural[2] || natural[4]).replace(/[?!.]+$/, ''));
    start = first.time;
    endExclusive = last.time + last.unit;
    value = value.slice(0, natural.index).trim();
    basis = first.unit === 1 || last.unit === 1
      ? 'explicit publication bounds: from/to and between/and include both endpoints; dates include the whole day; timestamps normalized to UTC'
      : 'explicit UTC dates: from/to and between/and include both calendar dates';
  } else if (single) {
    start = dayStart(single.day);
    endExclusive = start + DAY;
    value = value.slice(0, single.index).trim();
    basis = 'explicit UTC date: on includes the whole calendar date';
  } else if (month) {
    // A complete, unquoted calendar month is a date constraint, never a topic
    // word. Use strict calendar validation and the next month's exclusive
    // boundary; do not approximate February or month lengths as 30 days.
    const index = MONTHS.indexOf(month[1].toLowerCase()), year = Number(month[2]);
    start = dayStart(`${month[2]}-${String(index + 1).padStart(2, '0')}-01`);
    const nextYear = year + (index === 11 ? 1 : 0);
    endExclusive = nextYear > 9999 ? dayStart('9999-12-31') + DAY
      : dayStart(`${String(nextYear).padStart(4, '0')}-${String((index + 1) % 12 + 1).padStart(2, '0')}-01`);
    value = value.slice(0, month.index).trim();
    basis = 'explicit UTC calendar month: first day inclusive; next month exclusive';
  } else {
    start = dayStart(`${year[1]}-01-01`);
    const nextYear = Number(year[1]) + 1;
    endExclusive = nextYear > 9999 ? dayStart('9999-12-31') + DAY
      : dayStart(`${String(nextYear).padStart(4, '0')}-01-01`);
    value = value.slice(0, year.index).trim();
    basis = 'explicit UTC publication year: January 1 inclusive; next January 1 exclusive';
  }
  // "published on/from/between" identifies the date's publication role; it
  // is not an additional topic word. Only remove this unquoted terminal word
  // after a validated explicit date expression has actually been consumed.
  // Preserve dates/words inside quoted titles and every remaining concept.
  value = value.replace(/\s+published$/i, '').trim();
  if (!value) throw new Error('A topic or entity is required with publication dates.');
  if (relativeCalendarWindow(value, now) || naturalOperatorWindow(value, now))
    throw new Error('Use one explicit or relative publication window.');
  if (onDate(value) || WRITTEN_MONTH.test(value) || CALENDAR_YEAR.test(value) || month && /\s+(?:to|and)$/i.test(value))
    throw new Error('A publication-window bound was repeated.');
  if (/\s+(?:today|on\s+this\s+day|(?:(?:in|over|during)\s+)?(?:the\s+)?(?:past|last)\s+(?:week|\d{1,3}\s+(?:days?|hours?)))[?!.]*$/i.test(value))
    throw new Error('Use one explicit or relative publication window.');
  if (start !== null && endExclusive !== null && start >= endExclusive)
    throw new Error('The publication-window start must precede its exclusive end.');
  // A missing lower bound imposes no practical publication floor. The source
  // parser accepts years 1..9999; never manufacture a publication before them.
  const lower = start === null ? dayStart('0001-01-01') : start;
  const upper = Math.min(now, endExclusive === null ? now : endExclusive - 1);
  return { query: value, window: {
    start: new Date(lower).toISOString(), end: new Date(upper).toISOString(), basis,
    timezone: 'UTC', date_field: 'original publication, not update time',
    requested_start_inclusive: start === null ? null : new Date(start).toISOString(),
    requested_end_exclusive: endExclusive === null ? null : new Date(endExclusive).toISOString(),
  } };
}
function relativeCalendarWindow(raw, now = Date.now()) {
  const value = String(raw || '').normalize('NFC').replace(/\s+/g, ' ').trim();
  // Complete trailing calendar expressions only. Quoted titles retain their
  // literal words; "last month" is never required as article-body evidence.
  const suffix = /(?:^|\s)(?:(?:in|during)\s+)?(?:(?:the\s+)?(last|previous|this|current)\s+(?:(calendar)\s+)?(month|week|year)|yesterday)[?!.]*$/i.exec(value);
  if (!suffix) return null;
  // Existing "last week" means a rolling seven days. A calendar week is
  // explicit for last-calendar-week, previous-week and this/current-week.
  // Do not change the established rolling meaning of plain "last week".
  if (suffix[3]?.toLowerCase() === 'week' && suffix[1]?.toLowerCase() === 'last' && !suffix[2]) return null;
  const query = value.slice(0, suffix.index).replace(/\s+published$/i, '').trim();
  if (!query) throw new Error('A topic or entity is required with publication dates.');
  // An unmatched quote cannot establish a trailing unquoted date expression.
  if ((query.match(/"/g) || []).length % 2 || (query.match(/“/g) || []).length !== (query.match(/”/g) || []).length) return null;
  if (relativeCalendarWindow(query, now) || /\s+(?:today|on\s+this\s+day|(?:(?:in|over|during)\s+)?(?:the\s+)?(?:past|last)\s+(?:week|\d{1,3}\s+(?:days?|hours?)))[?!.]*$/i.test(query))
    throw new Error('Use one relative publication window.');
  const instant = new Date(now), today = dayStart(instant.toISOString().slice(0, 10));
  let start, endExclusive, validUntil, basis;
  if (!suffix[1]) {
    start = today - DAY; endExclusive = today; validUntil = today + DAY;
    basis = 'relative UTC calendar day: yesterday, midnight to midnight';
  } else if (suffix[3].toLowerCase() === 'week') {
    const previous = /^(?:last|previous)$/i.test(suffix[1]);
    // UTC and Monday-first are stated in the answer; no caller local zone is
    // inferred. JS Sunday=0 maps to six days after Monday.
    const monday = today - ((instant.getUTCDay() + 6) % 7) * DAY;
    start = monday - (previous ? 7 * DAY : 0);
    endExclusive = monday + (previous ? 0 : 7 * DAY);
    validUntil = monday + 7 * DAY;
    boundedISO(start); boundedISO(endExclusive - 1); boundedISO(validUntil);
    basis = `relative UTC calendar week: ${previous ? 'previous' : 'current'}, Monday inclusive; next Monday exclusive`;
  } else if (suffix[3].toLowerCase() === 'month') {
    const previous = /^(?:last|previous)$/i.test(suffix[1]);
    const month = instant.getUTCMonth(), year = instant.getUTCFullYear();
    const boundary = offset => {
      const total = year * 12 + month + offset, y = Math.floor(total / 12), m = total % 12 + 1;
      return dayStart(`${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-01`);
    };
    start = boundary(previous ? -1 : 0); endExclusive = boundary(previous ? 0 : 1);
    validUntil = boundary(1);
    basis = `relative UTC calendar month: ${previous ? 'previous' : 'current'}, first day inclusive; next month exclusive`;
  } else {
    const previous = /^(?:last|previous)$/i.test(suffix[1]);
    const year = instant.getUTCFullYear();
    const boundary = offset => dayStart(`${String(year + offset).padStart(4, '0')}-01-01`);
    start = boundary(previous ? -1 : 0); endExclusive = boundary(previous ? 0 : 1);
    validUntil = boundary(1);
    basis = `relative UTC publication year: ${previous ? 'previous' : 'current'}, January 1 inclusive; next January 1 exclusive`;
  }
  return { query, window: { start: new Date(start).toISOString(),
    end: new Date(Math.min(now, endExclusive - 1)).toISOString(), basis,
    timezone: 'UTC', date_field: 'original publication, not update time',
    requested_start_inclusive: new Date(start).toISOString(),
    requested_end_exclusive: new Date(endExclusive).toISOString(),
    calendar_relative: true, valid_until: new Date(validUntil).toISOString() } };
}
export { absoluteWindow, relativeCalendarWindow };
