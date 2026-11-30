// Public specifications: RSS 2.0 item/pubDate + RFC 822/5322;
// Atom RFC 4287 §§3.3,4.2.9,4.2.15 + RFC 3339 §5.6.
// No Date.parse fallback: ambiguous local clocks and rolled-over dates are not
// evidence of publication. Preserve original values before normalization.
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const ZONES = { UT: 0, GMT: 0, EST: -300, EDT: -240, CST: -360, CDT: -300, MST: -420, MDT: -360, PST: -480, PDT: -420 };

function instant(year, month, day, hour, minute, second, millis, offset) {
  if (year < 1 || year > 9999 || month < 1 || month > 12 || day < 1 || hour > 23 || minute > 59 || second > 59) return null;
  const local = new Date(0);
  local.setUTCFullYear(year, month - 1, day); local.setUTCHours(hour, minute, second, millis);
  // Date setters silently roll invalid month days into the next month.
  if (local.getUTCFullYear() !== year || local.getUTCMonth() !== month - 1 || local.getUTCDate() !== day) return null;
  const utc = new Date(local.getTime() - offset * 60000);
  return utc.getUTCFullYear() >= 1 && utc.getUTCFullYear() <= 9999 ? utc.toISOString() : null;
}
function numericOffset(zone) {
  if (zone === 'Z') return 0;
  const match = /^([+-])(\d{2}):?(\d{2})$/.exec(zone);
  if (!match || Number(match[2]) > 23 || Number(match[3]) > 59) return null;
  return (match[1] === '-' ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3]));
}
function normalizePublicationTime(value, format = 'iso') {
  const original = typeof value === 'string' ? value.trim() : '';
  const failure = reason => ({ original: original || null, published_at: null, date_precision: null, normalization_status: reason });
  if (!original) return failure('missing');
  let year, month, day, hour, minute, second, fraction = '', zone, offset, precision;
  if (format === 'rss') {
    // RFC folding/comment whitespace is allowed; named US zones are defined by
    // the specification. Military/unknown zones cannot establish a UTC instant.
    const folded = original.replace(/\([^()]*\)/g, ' ').replace(/\s+/g, ' ').trim();
    const m = /^(?:(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),\s*)?(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{2}|\d{4})\s+(\d{2}):(\d{2})(?::(\d{2}))?\s+([+-]\d{4}|[A-Za-z]+)$/i.exec(folded);
    if (!m) return failure('invalid_or_unsupported_rss_date');
    [day, month, year, hour, minute, second, zone] = [Number(m[1]), MONTHS.indexOf(m[2].toLowerCase()) + 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] || 0), m[7].toUpperCase()];
    if (m[3].length === 2) year += year < 50 ? 2000 : 1900;
    offset = Object.hasOwn(ZONES, zone) ? ZONES[zone] : numericOffset(zone);
    precision = m[6] ? 'second' : 'minute';
  } else {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?(Z|[+-]\d{2}:\d{2})$/i.exec(original);
    if (!m) return failure('invalid_or_timezone_missing');
    [year, month, day, hour, minute, second, fraction, zone] = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6]), m[7] || '', m[8]];
    zone = zone.toUpperCase();
    offset = numericOffset(zone); precision = fraction ? 'fractional_second' : 'second';
  }
  if (offset === null) return failure('unknown_timezone');
  // JavaScript/POSIX clocks cannot represent leap seconds. Do not silently move
  // a spec-valid :60 publication into the following day's news window.
  if (second === 60) return failure('leap_second_not_representable');
  const published_at = instant(year, month, day, hour, minute, second, Number((fraction + '000').slice(0, 3)), offset);
  if (!published_at) return failure('invalid_calendar_or_clock');
  return { original, published_at, date_precision: precision,
    normalization_status: fraction.length > 3 ? 'submillisecond_precision_preserved_in_original' : 'normalized',
    publication_timezone: zone, local_offset_known: zone !== '-00:00' && zone !== '-0000' };
}
function publicationFields(block, read, source) {
  // Keep publication/update roles separate, even if the update is more recent.
  const isAtom = /^<entry\b/i.test(block);
  const field = isAtom ? 'published' : read(block, 'pubDate') ? 'pubDate' : read(block, 'dcterms:issued') ? 'dcterms:issued' : 'dc:date';
  const value = read(block, field);
  const publication = normalizePublicationTime(value, field === 'pubDate' ? 'rss' : 'iso');
  if (field === 'dc:date' && source.date_field_semantics !== 'publication') {
    // Dublin Core date is a lifecycle date, not necessarily first publication.
    publication.published_at = null; publication.normalization_status = 'unspecified_lifecycle_date';
  }
  const update = isAtom ? normalizePublicationTime(read(block, 'updated'), 'iso') : null;
  return { published_at: publication.published_at, publication_date_original: publication.original,
    publication_date_field: field, publication_date_basis: isAtom ? 'Atom first publication/initial availability' : field === 'pubDate' ? 'RSS item publication' : field === 'dcterms:issued' ? 'Dublin Core formal issuance' : 'source-declared publication',
    date_precision: publication.date_precision, publication_time_normalization: publication.normalization_status,
    publication_timezone: publication.publication_timezone || null,
    publication_local_offset_known: publication.local_offset_known ?? null,
    ...(update ? { updated_at: update.published_at, update_date_original: update.original, update_time_normalization: update.normalization_status } : {}) };
}
function fitsPublicationWindow(item, start, end) {
  const t = Date.parse(item.published_at);
  if (!Number.isFinite(t) || t < start) return false;
  // A day dateline gives an interval, not a midnight instant. A retained public
  // source read can establish that publication already happened by fetched_at.
  // This permits today's actual published reports without inventing their time.
  const fetched = Date.parse(item.fetched_at);
  const upper = item.date_precision === 'day'
    ? Math.min(t + 86400000 - 1, Number.isFinite(fetched) && fetched >= t ? fetched : Infinity)
    : t;
  return upper <= end;
}
export { normalizePublicationTime, publicationFields, fitsPublicationWindow };
