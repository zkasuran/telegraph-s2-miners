// Parse explicit publication constraints only; never infer a paper date.
// Legacy single-year queries stay on their existing path. Precision requests
// and conjunctions use interval intersection, with quoted titles protected.
const quotePattern = () => /["“]([^"”]+)["”]|(?<![\p{L}\p{N}])'(.+?)'(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])‘(.+?)’(?![\p{L}\p{N}])/gu;
const token = '((?:19|20)\\d{2}(?:-\\d{2}(?:-\\d{2})?)?)(?![\\d-])';
const shift = (date, days) => new Date(Date.parse(date + 'T00:00:00Z') + days * 86400000).toISOString().slice(0, 10);
export function dateInterval(value) {
  if (!/^(?:19|20)\d{2}(?:-\d{2}(?:-\d{2})?)?$/.test(value)) throw new Error('Invalid publication date. Use YYYY, YYYY-MM or YYYY-MM-DD.');
  const parts = value.split('-').map(Number), [year, month = 1, day = 1] = parts;
  const start = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  if (month < 1 || month > 12 || day < 1 || day > 31 || new Date(start + 'T00:00:00Z').toISOString().slice(0, 10) !== start)
    throw new Error('The publication constraint contains an invalid calendar date.');
  const end = parts.length === 1 ? `${year}-12-31` : parts.length === 2
    ? new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10) : start;
  return { start, end, precision: ['year', 'month', 'day'][parts.length - 1] };
}
export function academicDates(raw, now = new Date()) {
  // Database identity lookups are not discovery date-window requests.
  if (/10\.\d{4,9}(?:\/|%2f)|\b(?:pmid|pmc\d|arxiv|openalex)\b/i.test(raw)) return null;
  const quotes = [];
  let text = raw.replace(quotePattern(), q => { quotes.push(q); return `__date_quote_${quotes.length - 1}__`; });
  const clauses = [];
  let start = null, end = null;
  const add = (phrase, lower, upper, precision) => {
    if (lower) start = start ? [start, lower].sort()[1] : lower;
    if (upper) end = end ? [end, upper].sort()[0] : upper;
    clauses.push({ phrase: phrase.trim(), start_date: lower, end_date: upper, precision });
    return ' __publication_constraint__ ';
  };
  text = text.replace(new RegExp(`\\b(?:published\\s+)?(?:between|from)\\s+${token}\\s*(?:and|to|through|until|[–])\\s*${token}`, 'gi'),
    (phrase, a, b) => {
      const lower = dateInterval(a), upper = dateInterval(b);
      if (lower.start > upper.end) throw new Error('The publication-date range is reversed.');
      return add(phrase, lower.start, upper.end, lower.precision === 'year' && upper.precision === 'year' ? 'year' : 'date');
    });
  text = text.replace(new RegExp(`\\b(?:published\\s+)?(in|since|from|after|before|through|until)\\s+${token}`, 'gi'),
    (phrase, operator, value) => {
      const interval = dateInterval(value);
      switch (operator.toLowerCase()) {
        case 'in': return add(phrase, interval.start, interval.end, interval.precision);
        case 'since': case 'from': return add(phrase, interval.start, null, interval.precision);
        case 'after': return add(phrase, shift(interval.end, 1), null, interval.precision);
        case 'before': return add(phrase, null, shift(interval.start, -1), interval.precision);
        case 'until': case 'through': return add(phrase, null, interval.end, interval.precision);
      }
    });
  const counts = { one:1, two:2, three:3, four:4, five:5, ten:10 };
  text = text.replace(/\b(?:in |over |during )?(?:the )?(?:last|past)\s+(\d{1,2}|one|two|three|four|five|ten)\s+years?\b/gi,
    (phrase, n) => add(phrase, `${now.getUTCFullYear() - (counts[n.toLowerCase()] ?? Number(n)) + 1}-01-01`, null, 'year'));
  if (/\b(?:published\s+)?(?:in|since|from|after|before|through|until|between)\s+(?:19|20)\d{2}-/i.test(text))
    throw new Error('Invalid publication date constraint.');
  if (!clauses.length || clauses.length === 1 && clauses[0].precision === 'year') return null;
  if (/\b(?:not|except|excluding)\s+(?:published\s+)?(?:in|since|from|after|before|through|until|between)\b/i.test(raw.replace(quotePattern(), '')) || /\bor\b/i.test(text))
    throw new Error('Supply conjunctive publication constraints; negated or alternative date windows are unsupported.');
  const today = now.toISOString().slice(0, 10), cappedEnd = end ? [end, today].sort()[0] : today;
  if (start && start > cappedEnd) throw new Error('The publication-date constraints conflict or extend into the future.');
  text = text.replace(/__publication_constraint__\s+and\s+(?=__publication_constraint__)/gi, '__publication_constraint__ ')
    .replace(/\band\s+__publication_constraint__/gi, ' __publication_constraint__')
    .replace(/__publication_constraint__/g, ' ').replace(/\bpublished\s*(?=[?.!]*$)/i, '')
    .replace(/__date_quote_(\d+)__/g, (_, i) => quotes[Number(i)]).replace(/\s+/g, ' ').trim();
  return { normalized: text, start_year: start ? Number(start.slice(0, 4)) : null,
    end_year: end ? Number(end.slice(0, 4)) : null, start_date: start, end_date: cappedEnd,
    date_constraints: clauses, precise_dates: clauses.some(c => c.precision !== 'year') };
}
export function reportedDateInterval(parts) {
  if (!Array.isArray(parts) || !parts.length) return null;
  try { return dateInterval(parts.map((n, i) => i ? String(n).padStart(2, '0') : String(n)).join('-')); }
  catch (_) { return null; }
}
export function dateInWindow(paper, request) {
  if (!request.precise_dates) return true;
  const interval = paper.publication_date_interval || (paper.publication_date ? reportedDateInterval(paper.publication_date.split('-').map(Number)) : null);
  // Keep a partial date only when its entire reported interval fits. A month
  // or year does not establish which day a paper was actually published.
  return !!interval && (!request.start_date || interval.start >= request.start_date) && interval.end <= request.end_date;
}
