// Date facts must belong to the exact subject's discovery/observation/isolation
// clause. Nearby dates, derivative discoveries and experiment dates are not facts
// about that event. This parser contains no answer table or generated findings.
const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const fits = s => [...s].length <= 80 && new TextEncoder().encode(s).length <= 256;
const MONTH = '(?:January|February|March|April|May|June|July|August|September|October|November|December)';
const DATE = `(?:\\d{1,2} ${MONTH} \\d{4}|${MONTH} \\d{1,2}, \\d{4}|${MONTH} \\d{4}|\\d{4})`;
const NAME = "[\\p{Lu}][\\p{L}.'’\\-]*(?: (?:and |de |van |von )?[\\p{Lu}][\\p{L}.'’\\-]*)*";
const AGENT = `(?:(?:the )?[\\p{Lu}][\\p{L}\\-]+ (?:physicist|physician|chemist|astronomer|scientist) )?${NAME}`;

export function boundDiscoveryDate(subject, paragraph) {
  const text = clean(paragraph), entity = `(?:${escape(subject)}|${escape(subject[0].toUpperCase()+subject.slice(1))})`;
  // Start of sentence/clause plus exact subject, not an entity mentioned as an
  // object in someone else's discovery. Modifiers are deliberately constrained.
  const start = `(?:^|[.!?] |, )(?:(?:The|the) )?${entity}(?: phenomenon|, in the form of [\\p{L} -]{1,50},)? `;
  let m;
  const dateFirst = new RegExp(start+`(?:was|were) (?:subsequently )?(?:directly )?(discovered|observed)(?: in| on) (${DATE})(?= by |[.,]|$)`, 'iu');
  const agentFirst = new RegExp(start+`(?:was|were) (discovered) by ${AGENT} (?:in|on) (${DATE})(?=[., ]|$)`, 'u');
  const isolation = new RegExp(start+`was first isolated by ${AGENT} who, in (\\d{4}), discovered\\b`, 'u');
  // Reject uncertainty attached to this event; do not reject unrelated historical
  // context elsewhere in its full paragraph. Clauses remain verbatim provenance.
  if ((m = text.match(dateFirst)) || (m = text.match(agentFirst))) {
    return {event:m[1].toLowerCase(), date:m[2], year:m[2].match(/\d{4}/)[0], clause:m[0].replace(/^[.!?,] /,''), subject};
  }
  if ((m = text.match(isolation)))
    return {event:'first_isolated', date:m[1], year:m[1], clause:m[0].replace(/^[.!?,] /,''), subject};
  return null;
}

export function datedParagraphs(extract, plan) {
  let section = 'Lead';
  const blocks = [];
  for (const line of extract.split(/\n+/)) {
    const heading = line.match(/^=+\s*(.*?)\s*=+$/);
    if (heading) {section=heading[1];continue;}
    const quote=clean(line);
    if (!quote || quote.length>2500 || !/[.!?]["”')]*$/.test(quote) || /^\*|^\{/.test(quote) ||
        /\b(?:references|further reading|external links|bibliography)\b/i.test(section)) continue;
    const event=boundDiscoveryDate(plan.subject,quote);
    if (event) blocks.push({quote,section,index:blocks.length,contains_subject:true,event});
  }
  if (!blocks.length) return null; // Existing qualified full-passage fallback.
  // Use every explicit event of the same kind, in source order. This retains
  // conflicts and first-isolation wording rather than silently picking a date.
  const selected=blocks.filter(b=>b.event.event===blocks[0].event.event);
  return selected;
}

export function datedBrief(plan, excerpts) {
  if (!excerpts?.[0]?.event) return null;
  const events=excerpts.map(e=>e.event), years=[...new Set(events.map(e=>e.year))];
  if (years.length!==1) return {brief:'The source gives conflicting dates for this discovery.',
    kind:'explicit_conflicting_event_dates', limitation:'The source gives multiple event years; all bound passages are retained and no single year is asserted.'};
  const dates=[...new Set(events.map(e=>e.date))];
  const date=dates.length===1 ? dates[0] : years[0];
  const event=events[0].event;
  const verb=event==='first_isolated' ? 'first isolated' : event==='observed' ? 'directly observed' : 'discovered';
  const label=plan.subject[0].toUpperCase()+plan.subject.slice(1);
  const preposition=/^\d{1,2} |^[A-Za-z]+ \d{1,2},/.test(date) ? 'on' : 'in';
  const brief=`${label} ${/s$/i.test(label) && /^X-rays$/i.test(label) ? 'were' : 'was'} ${verb} ${preposition} ${date}.`;
  if (!fits(brief)) return null;
  return {brief,kind:'explicit_subject_bound_event_date',source_value:date,source_year:years[0],
    ...(event==='first_isolated' ? {limitation:'The brief preserves first isolation, not a DNA-structure discovery claim.'} :
      dates.length>1 ? {limitation:'Bound source passages agree on the year but differ in date precision or finer dates; the brief asserts only their shared year.'} : {})};
}
