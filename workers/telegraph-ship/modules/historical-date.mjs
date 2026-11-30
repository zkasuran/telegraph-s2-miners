// Normalize correct English ordinal days before existing historical date/window
// checks. This changes spelling only; it adds no historical status or risk label.
export function normalizeOrdinalDays(subject) {
  return subject.replace(/\b(\d{1,2})(st|nd|rd|th)\b/gi, (match, digits, suffix) => {
    const day = Number(digits);
    const expected = day >= 11 && day <= 13 ? 'th' : ({1: 'st', 2: 'nd', 3: 'rd'}[day % 10] || 'th');
    return day >= 1 && day <= 31 && suffix.toLowerCase() === expected ? digits : match;
  });
}

// Standard English month abbreviations, with an optional period, are spelling
// variants of the same month. Normalize them before *both* date and interval
// checks, including month tokens without an adjacent day in abbreviated ranges.
// Do not infer a year, a numeric-date convention, a time zone or an event status.
export function normalizeHistoricalDateSpelling(subject) {
  const months = {jan: 'January', feb: 'February', mar: 'March', apr: 'April',
    may: 'May', jun: 'June', jul: 'July', aug: 'August', sep: 'September',
    sept: 'September', oct: 'October', nov: 'November', dec: 'December'};
  return normalizeOrdinalDays(subject).replace(
    /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\b\.?/gi,
    (match, month) => months[month.toLowerCase()]);
}
