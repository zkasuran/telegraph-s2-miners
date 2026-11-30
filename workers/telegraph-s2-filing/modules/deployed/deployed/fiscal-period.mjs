// Owner-authorized extension. Fiscal dates come from SEC XBRL annual contexts,
// cross-checked against an exact annual-report accession in SEC submissions.
// Financial values are never used or returned. No fixed issuer calendar.
export function fiscalYear(period) {
  const p = period.trim();
  const m = /^(?:FY[- ]?(\d{4})|(\d{4})[- ]?FY|fiscal(?: year)?\s+(\d{4}))$/i.exec(p);
  return m ? Number(m[1] || m[2] || m[3]) : null;
}

export async function resolveFiscalWindow({year, cik, data, upstream, dateValue, periodWindow, now, deadline, Refusal}) {
  const refuse = message => { throw new Refusal('fiscal_period_unverified', message); };
  const source = `https://data.sec.gov/api/xbrl/companyconcept/CIK${String(cik).padStart(10, '0')}/us-gaap/NetIncomeLoss.json`;
  // This is an SEC JSON source too: use the same bounded, disclosed recovery
  // path as submissions. Only this exact concept URL is cache-allowlisted.
  const live = await upstream(source, deadline, 'SEC');
  const concept = live.data;
  if (!concept || Number(concept.cik) !== cik || concept.taxonomy !== 'us-gaap' ||
      concept.tag !== 'NetIncomeLoss' || !concept.units || typeof concept.units !== 'object') {
    refuse('SEC XBRL did not provide valid issuer-specific annual context metadata.');
  }
  const columns = data.filings.recent;
  if (!columns || !['accessionNumber', 'form', 'reportDate', 'filingDate'].every(k => Array.isArray(columns[k])) ||
      ['form', 'reportDate', 'filingDate'].some(k => columns[k].length !== columns.accessionNumber.length)) {
    refuse('The SEC annual-report accession and reporting date could not be verified.');
  }
  const annual = new Map();
  for (let i = 0; i < columns.accessionNumber.length; i++) {
    if (columns.form[i] !== '10-K') continue;
    const accession = columns.accessionNumber[i], end = columns.reportDate[i], filed = columns.filingDate[i];
    if (!/^\d{10}-\d{2}-\d{6}$/.test(accession)) refuse('SEC annual-report accession failed validation.');
    dateValue(end); dateValue(filed);
    const old = annual.get(accession);
    if (old && (old.end !== end || old.filed !== filed)) refuse('Conflicting SEC annual-report metadata.');
    annual.set(accession, {end, filed});
  }
  const periods = new Map();
  for (const [unit, facts] of Object.entries(concept.units)) {
    if (!Array.isArray(facts) || facts.length > 50000) refuse('SEC XBRL context list failed validation.');
    for (const fact of facts) {
      if (fact?.fy !== year || fact.fp !== 'FY' || fact.form !== '10-K' || !fact.start) continue;
      const report = annual.get(fact.accn);
      // Annual filings also contain comparative prior-year contexts. Only the
      // context ending on this accession's reportDate identifies its own year.
      if (!report || fact.end !== report.end || fact.filed !== report.filed) continue;
      const start = dateValue(fact.start), end = dateValue(fact.end);
      const days = (end - start) / 86400000 + 1;
      if (days < 330 || days > 380) continue; // Reject quarters/transition periods.
      const key = `${fact.start}..${fact.end}`;
      if (!periods.has(key)) periods.set(key, {start: fact.start, end: fact.end, evidence: []});
      periods.get(key).evidence.push({accession: fact.accn, filed: fact.filed, fiscal_year: fact.fy,
        fiscal_period: fact.fp, form: fact.form, unit, tag: concept.tag});
    }
  }
  if (periods.size !== 1) refuse(periods.size
    ? 'Multiple source-verified fiscal calendars match this year; supply explicit dates.'
    : 'No unique annual fiscal context matches a verified 10-K accession; supply explicit dates.');
  const period = periods.values().next().value;
  const window = periodWindow(`${period.start}..${period.end}`, now);
  window.basis = 'SEC filingDate within the issuer fiscal-year start/end verified from SEC XBRL annual contexts and 10-K reportDate; inclusive';
  return {window, live, source, metadata: {year, start: period.start, end: period.end,
    source, source_as_of: live.as_of, taxonomy: concept.taxonomy, tag: concept.tag,
    evidence: period.evidence, selection: 'filing dates within the fiscal year, not filings reporting on that fiscal year'}};
}
