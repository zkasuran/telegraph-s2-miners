// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// Transport-only normalization to the existing source-calendar calculations.
export const NAMED_MONTH = '(?:january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sept|sep|october|oct|november|nov|december|dec)';
export const NAMED_PERIOD = '(?:' + NAMED_MONTH + ' \\d{4}|\\d{4} ' + NAMED_MONTH + ')';
export const FIXED_DURATION_PERIOD = '(?:p[1-9]\\d{0,2}d|p[1-9]\\d?w|p(?:(?:0|[1-9]\\d{0,2})d)?t(?:(?:0|[1-9]\\d{0,7})h)?(?:(?:0|[1-9]\\d{0,7})m)?(?:(?:0|[1-9]\\d{0,7})s)?|(?:last|past) [1-9]\\d{0,7} (?:hours?|minutes?|seconds?))';
const DATE = '\\d{4}-\\d{2}-\\d{2}';
const ISO_WEEK = '\\d{4}-w(?:0[1-9]|[1-4]\\d|5[0-3])';
const WEEK = /^(\d{4})-w(0[1-9]|[1-4]\d|5[0-3])$/;
const NAMED_DATE = NAMED_MONTH + ' (?:0?[1-9]|[12]\\d|3[01]),? \\d{4}';
const DATE_ENDPOINT = '(?:' + DATE + '|' + NAMED_DATE + ')';
const INCLUSIVE_SUFFIX = ' \\(inclusive\\)';
const EXCLUSIVE_SUFFIX = ' \\(end exclusive\\)';
const range = (join, suffix, capture = false) => {
  const endpoint = capture ? '(' + DATE_ENDPOINT + ')' : DATE_ENDPOINT;
  return endpoint + join + endpoint + suffix;
};
export const CALENDAR_PERIOD = '(?:q[1-4] \\d{4}|\\d{4}(?:-| )q[1-4]|' + ISO_WEEK + '|' + DATE + '|' + range(' through ', INCLUSIVE_SUFFIX) + '|' + range(' to ', EXCLUSIVE_SUFFIX) + ')';
const INCLUSIVE = new RegExp('^' + range(' through ', INCLUSIVE_SUFFIX, true) + '$');
const EXCLUSIVE = new RegExp('^' + range(' to ', EXCLUSIVE_SUFFIX, true) + '$');
const MONTHS = [['january','jan'],['february','feb'],['march','mar'],['april','apr'],['may'],['june','jun'],['july','jul'],['august','aug'],['september','sept','sep'],['october','oct'],['november','nov'],['december','dec']];

function validDate(value) {
  const named = /^([a-z]+) (\d{1,2}),? (\d{4})$/.exec(value);
  if (named) {
    const month = MONTHS.findIndex(names => names.includes(named[1])) + 1;
    value = named[3] + '-' + String(month).padStart(2, '0') + '-' + named[2].padStart(2, '0');
  }
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}

function datedInterval(start, days) {
  const end = new Date(start.getTime());
  end.setUTCDate(end.getUTCDate() + days);
  const first = start.toISOString().slice(0, 10), last = end.toISOString().slice(0, 10);
  const label = /^\d{4}-\d{2}-\d{2}$/;
  return label.test(first) && label.test(last) ? first + '/' + last : null;
}

export function normalizePeriod(value) {
  if (typeof value !== 'string' || value.length > 128) return value;
  const text = value.trim().toLowerCase().replace(/\s+/g, ' ');
  // A civil date is one source-calendar bucket. ISO weeks start Monday and
  // belong to the year of their Thursday. Neither form is a rolling duration.
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const day = validDate(text);
    return day ? datedInterval(day, 1) ?? value : value;
  }
  const isoWeek = WEEK.exec(text);
  if (isoWeek) {
    const [, year, week] = isoWeek;
    const monday = validDate(year + '-01-04');
    if (!monday) return value;
    monday.setUTCDate(4 - (monday.getUTCDay() + 6) % 7 + 7 * (Number(week) - 1));
    const thursday = new Date(monday.getTime());
    thursday.setUTCDate(thursday.getUTCDate() + 3);
    return thursday.getUTCFullYear() === Number(year) ? datedInterval(monday, 7) ?? value : value;
  }
  // Explicit whole-day/week ISO durations select the existing fixed lookback.
   // Months, years, fractions and zero are not inferred. Compound elapsed ISO
   // units retain their explicit text for the shared bounded-duration selector.
  const duration = /^p([1-9]\d{0,2})(d|w)$/.exec(text);
  if (duration) {
    const days = Number(duration[1]) * (duration[2] === 'w' ? 7 : 1);
    if (days <= 365) return 'last ' + String(days) + ' days';
    return value;
  }
  if (/^past (?:24 hours|[1-9]\d{0,2} days?)$/.test(text)) return text.replace(/^past /, 'last ');
  // Preserve the pre-existing source-reported 24-hour selection. Other explicit
  // elapsed-time units normalize only when exactly divisible into whole days.
  // A partial day cannot be reconstructed from these rounded daily records.
  if (text === 'last 24 hours') return value;
  const elapsed = /^(?:last|past) ([1-9]\d{0,7}) (hours?|minutes?|seconds?)$/.exec(text);
  const isoElapsed = /^pt([1-9]\d{0,7})(h|m|s)$/.exec(text);
  if (elapsed || isoElapsed) {
    const match = elapsed || isoElapsed;
    const unit = match[2][0];
    const seconds = Number(match[1]) * (unit === 'h' ? 3600 : unit === 'm' ? 60 : 1);
    const days = seconds / 86400;
    if (Number.isSafeInteger(days) && days >= 1 && days <= 365) return 'last ' + String(days) + ' days';
    return value;
  }
  // Explicit integer weeks are fixed seven-day durations, never calendar weeks.
  const weeks = /^(?:last|past) ([1-9]\d?) weeks?$/.exec(text);
  if (weeks && Number(weeks[1]) <= 52) return 'last ' + String(Number(weeks[1]) * 7) + ' days';
  const quarterFirst = /^q([1-4]) (\d{4})$/.exec(text);
  const yearFirst = /^(\d{4})(?:-| )q([1-4])$/.exec(text);
  if (quarterFirst || yearFirst) {
    const year = quarterFirst ? quarterFirst[2] : yearFirst[1];
    const quarter = Number(quarterFirst ? quarterFirst[1] : yearFirst[2]);
    const start = year + '-' + String((quarter - 1) * 3 + 1).padStart(2, '0') + '-01';
    const endYear = quarter === 4 ? Number(year) + 1 : Number(year);
    // Keep the existing four-digit calendar-date contract at the year boundary.
    if (endYear > 9999) return value;
    const end = String(endYear).padStart(4, '0') + '-' + String(quarter === 4 ? 1 : quarter * 3 + 1).padStart(2, '0') + '-01';
    return start + '/' + end;
  }
  // Only explicitly qualified date ranges: never guess whether bare "to" is
  // inclusive, and never treat a timezone-qualified day as a source date bucket.
  const inclusive = INCLUSIVE.exec(text);
  const exclusive = EXCLUSIVE.exec(text);
  if (inclusive || exclusive) {
    const match = inclusive || exclusive;
    const start = validDate(match[1]), end = validDate(match[2]);
    if (!start || !end || (inclusive ? start > end : start >= end)) return value;
    if (inclusive) end.setUTCDate(end.getUTCDate() + 1);
    const label = end.toISOString().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(label) || (end - start) / 86400000 > 365) return value;
    return start.toISOString().slice(0, 10) + '/' + label;
  }
  const forward = new RegExp('^(' + NAMED_MONTH + ') (\\d{4})$').exec(text);
  const reverse = new RegExp('^(\\d{4}) (' + NAMED_MONTH + ')$').exec(text);
  if (!forward && !reverse) return value;
  const name = forward ? forward[1] : reverse[2];
  const year = forward ? forward[2] : reverse[1];
  const month = MONTHS.findIndex(names => names.includes(name)) + 1;
  return year + '-' + String(month).padStart(2, '0');
}

export function normalizeRequest(request) {
  const url = new URL(request.url);
  if (url.searchParams.getAll('service').length !== 1 || url.searchParams.getAll('period').length !== 1) return request;
  const value = url.searchParams.get('period');
  const normalized = normalizePeriod(value);
  if (value === normalized) return request;
  url.searchParams.set('period', normalized);
  return new Request(url, request);
}
