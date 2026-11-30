// Source-reported publication dates, with their original precision and kind.
// Never complete a missing month/day or equate online, print and index dates.
export function publicationDate(value) {
  const parts = Array.isArray(value) ? value : typeof value === 'string' && /^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(value) ? value.split('-').map(Number) : [];
  if (!parts.length || parts.length > 3 || !parts.every(Number.isInteger)) return null;
  const [year, month, day] = parts;
  if (year < 1000 || year > 9999 || (month != null && (month < 1 || month > 12))) return null;
  if (day != null && (day < 1 || day > new Date(Date.UTC(year, month, 0)).getUTCDate())) return null;
  return { date: parts.map((part, index) => String(part).padStart(index ? 2 : 4, '0')).join('-'),
    precision: ['year', 'month', 'day'][parts.length - 1] };
}

export function publicationDates(source, record) {
  const dates = [];
  const add = (kind, value) => {
    const date = publicationDate(value);
    if (date && !dates.some(d => d.kind === kind && d.date === date.date)) dates.push({ kind, ...date });
  };
  if (source === 'Crossref') {
    for (const kind of ['published', 'published-online', 'published-print', 'issued']) add(kind, record[kind]?.['date-parts']?.[0]);
  } else if (source === 'DataCite') {
    for (const date of record.attributes?.dates || []) if (date.dateType === 'Issued') add('Issued', date.date);
    if (!dates.length) add('publicationYear', [record.attributes?.publicationYear]);
  } else if (source === 'DOAJ') add('bibjson.year', [Number(record.bibjson?.year)]);
  else if (source === 'Europe PMC') {
    add('firstPublicationDate', record.firstPublicationDate);
    if (!dates.length) add('pubYear', [Number(record.pubYear)]);
  } else if (source === 'OpenAlex') {
    add('publication_date', record.publication_date);
    if (!dates.length) add('publication_year', [record.publication_year]);
  }
  return dates;
}

export function publicationDateAnswer(paper, requestedKind = null) {
  const observations = paper.publication_dates || [];
  const selected = requestedKind ? observations.find(d => d.kind === `published-${requestedKind}`) : observations[0];
  const label = requestedKind ? `${requestedKind === 'online' ? 'Online' : 'Print'} publication` : 'Reported publication';
  const direct = selected ? `${label}: ${selected.date} (${selected.precision} precision, ${paper.source_api}).`
    : `${label} date is not supplied by the ${paper.source_api} record.`;
  const additional = observations.filter(d => d !== selected).map(d => `${paper.source_api} ${d.kind}: ${d.date} (${d.precision} precision).`);
  const v = paper.verification;
  if (v?.doi_agrees === true && v?.title_agrees === true) {
    for (const date of v.other_publication_dates || []) additional.push(`${v.source} ${date.kind}: ${date.date} (${date.precision} precision).`);
  }
  return { direct, brief: direct.length <= 80 ? direct : `${label} date unavailable in the primary record.`, additional,
    basis: 'Dates and field kinds copied from the named indexes. Partial dates retain their reported precision; index, online and print dates are not interchangeable or independently certified earliest publication dates.' };
}
