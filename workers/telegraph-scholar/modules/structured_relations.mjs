// Exact-subject factual requests, projected from live CC0 Wikidata statements.
// No entity/value table, language model, fuzzy substitute or date conversion.
const WIKI = 'https://en.wikipedia.org/w/api.php';
const WD = 'https://www.wikidata.org/w/api.php';
const key = s => String(s ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const fits = s => [...s].length <= 80 && new TextEncoder().encode(s).length <= 256;
const item = s => /^Q[1-9]\d*$/.test(s || '');
const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const calendars = {Q1985727:'Gregorian', Q1985786:'Julian'};

export function structuredRequest(raw) {
  const question = String(raw).normalize('NFC').replace(/\s+/g,' ').trim();
  if (/https?:|\b(?:DOI|PMID|PMC\d+|arxiv)\b|["“”;:]/i.test(question)) return null;
  let m, property, operation;
  if ((m = question.match(/^What is the atomic number of (.+?)[?!.]*$/i))) {
    property='P1086'; operation='atomic_number';
  } else if ((m = question.match(/^What is the chemical formula (?:of|for) (.+?)[?!.]*$/i))) {
    property='P274'; operation='chemical_formula';
  } else if ((m = question.match(/^When was (.+?) born[?!.]*$/i))) {
    property='P569'; operation='birth_date';
  } else if ((m = question.match(/^When did (.+?) die[?!.]*$/i))) {
    property='P570'; operation='death_date';
  } else if ((m = question.match(/^Who (?:wrote|authored) (.+?)[?!.]*$/i))) {
    property='P50'; operation='author';
  } else return null;
  const subject=m[1].trim();
  // A conjunction may belong to a work title. Never strip it to invent a topic.
  // Extra operations, historical/scientific/source restrictions retain old routing.
  if (subject.length > 120 || !/^[\p{L}\p{N}][\p{L}\p{N} '\u2019(),&-]*$/u.test(subject) ||
      /\b(?:according|before|after|between|during|since|using|excluding|including|only|versus|compare|explain|published|discovered|and when|and who|and what)\b/i.test(subject)) return null;
  return {question, subject, property, operation};
}

export function exactPage(data, lookup) {
  if (data?.error || !data?.query?.pages) return null;
  const pages=Object.values(data.query.pages);
  if (pages.length !== 1) return null;
  const p=pages[0];
  if (!Number.isSafeInteger(p.pageid) || p.pageid <= 0 || p.ns !== 0 || 'missing' in p ||
      p.pageprops?.disambiguation !== undefined || !item(p.pageprops?.wikibase_item) ||
      !p.revisions?.[0]?.revid || !p.revisions[0].timestamp) return null;
  let resolved=lookup;
  for (const field of ['normalized','redirects']) for (const r of data.query[field] || [])
    if (key(r.from) === key(resolved)) resolved=r.to;
  if (key(p.title) !== key(resolved)) return null;
  let u;
  try {u=new URL(p.fullurl);} catch (_) {return null;}
  return u.origin === 'https://en.wikipedia.org' && u.pathname.startsWith('/wiki/') ? p : null;
}

export function datedValue(raw) {
  const m=raw?.time?.match(/^\+(\d{4})-(\d{2})-(\d{2})T00:00:00Z$/);
  const calendar=calendars[raw?.calendarmodel?.split('/').at(-1)];
  if (!m || !calendar || ![9,10,11].includes(raw.precision) || raw.before !== 0 || raw.after !== 0 || raw.timezone !== 0) return null;
  const year=Number(m[1]), month=Number(m[2]), day=Number(m[3]);
  if (year < 1 || raw.precision >= 10 && (month < 1 || month > 12) || raw.precision === 11 &&
      (day < 1 || day > [31,calendar === 'Julian' ? (year%4===0 ? 29:28) : (year%4===0 && (year%100!==0 || year%400===0) ? 29:28),31,30,31,30,31,31,30,31,30,31][month-1])) return null;
  // Unknown lower components must remain unknown, rather than become January 1.
  if (raw.precision === 9 && (month !== 0 || day !== 0) || raw.precision === 10 && day !== 0) return null;
  const date=raw.precision === 11 ? `${day} ${months[month-1]} ${year}` : raw.precision === 10 ? `${months[month-1]} ${year}` : String(year);
  return {date, calendar, precision:raw.precision, year, raw};
}

export function factualProjection(plan, page, entity, labels={}) {
  const all=entity.claims?.[plan.property] || [];
  const claims=all.filter(c => c.rank !== 'deprecated');
  // P7452 is explicitly the reason for preferred rank, not a time/scope qualifier.
  // It remains attached to every raw statement below. Any substantive qualifier,
  // unknown value, or incomplete statement blocks an unconditional projection.
  if (!claims.length || claims.some(c => !['normal','preferred'].includes(c.rank) || c.type !== 'statement' ||
      c.mainsnak?.property !== plan.property || c.mainsnak.snaktype !== 'value' ||
      Object.keys(c.qualifiers || {}).some(p => p !== 'P7452'))) return null;
  const values=claims.map(c => c.mainsnak.datavalue);
  let answer, brief, sourceValues;
  if (plan.operation === 'atomic_number') {
    if (values.some(v => v?.type !== 'quantity' || v.value?.unit !== '1' ||
        !/^\+\d+$/.test(v.value?.amount || '') || v.value.lowerBound !== undefined || v.value.upperBound !== undefined)) return null;
    const nums=[...new Set(values.map(v => Number(v.value.amount)))];
    if (nums.length !== 1 || !Number.isSafeInteger(nums[0]) || nums[0] < 1) return null;
    answer=`The atomic number of ${page.title} is ${nums[0]}.`;
    sourceValues=nums;
  } else if (plan.operation === 'chemical_formula') {
    if (values.some(v => v?.type !== 'string' || typeof v.value !== 'string' || !/^[A-Za-z0-9\u2080-\u2089()\u00b7.+\u2212-]{1,80}$/.test(v.value))) return null;
    const formulas=[...new Set(values.map(v => v.value))];
    if (formulas.length !== 1) return null;
    answer=`The chemical formula of ${page.title} is ${formulas[0]}.`;
    sourceValues=formulas;
  } else if (plan.operation === 'author') {
    if (values.some(v => v?.type !== 'wikibase-entityid' || !item(v.value?.id))) return null;
    const ids=[...new Set(values.map(v => v.value.id))];
    const names=ids.map(id => labels[id]?.labels?.en?.value);
    if (names.some(n => typeof n !== 'string' || !n.trim() || n.length > 200)) return null;
    answer=`Wikidata lists ${names.join('; ')} as ${names.length === 1 ? 'the author' : 'authors'} of ${page.title}.`;
    const short=`${page.title} was written by ${names.join('; ')}.`;
    brief=fits(short) ? short : null;
    sourceValues=ids.map((id,i) => ({id, label:names[i]}));
  } else {
    if (values.some(v => v?.type !== 'time')) return null;
    const dates=values.map(v => datedValue(v.value));
    if (dates.some(d => !d)) return null;
    sourceValues=dates.filter((d,i) => dates.findIndex(x => x.date === d.date && x.calendar === d.calendar) === i);
    const event=plan.operation === 'birth_date' ? 'birth' : 'death';
    answer=`Wikidata records the ${event} date of ${page.title} as ${sourceValues.map(d => `${d.date} (${d.calendar}; ${d.precision === 11 ? 'day' : d.precision === 10 ? 'month' : 'year'} precision)`).join('; ')}.`;
    // Preserve the source's preferred-rank calendar, but retain every other date
    // and its precision in the full answer. No Julian/Gregorian conversion occurs.
    const preferred=dates.filter((d,i) => claims[i].rank === 'preferred');
    const chosen=preferred.length === 1 ? preferred[0] : sourceValues.length === 1 ? sourceValues[0] : null;
    if (chosen) brief=`${page.title} ${event === 'birth' ? 'was born' : 'died'} ${chosen.precision < 11 ? 'in' : 'on'} ${chosen.date} (${chosen.calendar}).`;
    if (!brief || !fits(brief)) {
      const years=[...new Set(dates.map(d => d.year))];
      brief=years.length === 1 ? `Wikidata records ${years[0]} as the ${event} year.` : 'Wikidata records differing dates; the full dated statements appear above.';
    }
  }
  if (!brief) brief=fits(answer) ? answer : 'The complete source value appears in the full answer.';
  return {answer, brief, values:sourceValues, statements:all,
    brief_limitation:fits(answer) && plan.operation !== 'death_date' && plan.operation !== 'birth_date' ? null :
      sourceValues.length > 1 ? 'The full answer retains every non-deprecated source date and its precision/calendar; the brief uses an explicit preferred date or a common source year.' :
      !fits(answer) && !['birth_date','death_date'].includes(plan.operation) ? 'The complete value exceeds the bounded brief.' : null};
}

export async function structuredRelation(question, {read, envelope}) {
  const plan=structuredRequest(question);
  if (!plan) return null;
  const reads=[], deadline=Date.now()+18000;
  const unavailable=message => {const e=new Error(message);e.reads=reads;throw e;};
  const wikiURL=WIKI+'?'+new URLSearchParams({action:'query',prop:'extracts|info|revisions|pageprops',
    explaintext:'1',inprop:'url',rvprop:'ids|timestamp',redirects:'1',format:'json',titles:plan.subject});
  const page=exactPage(await read(wikiURL,reads,300000,'json',deadline),plan.subject);
  if (!page) return unavailable('The exact subject has no unambiguous encyclopedia identity; no nearby page was substituted.');
  const id=page.pageprops.wikibase_item;
  const wdURL=WD+'?'+new URLSearchParams({action:'wbgetentities',ids:id,props:'claims|labels|sitelinks',languages:'en',sitefilter:'enwiki',format:'json'});
  const data=await read(wdURL,reads,300000,'json',deadline), entity=data?.entities?.[id];
  if (data.error || entity?.id !== id || entity.type !== 'item' || key(entity.sitelinks?.enwiki?.title) !== key(page.title))
    return unavailable('The Wikidata entity and exact encyclopedia sitelink disagree; no claim was projected.');
  let labels={}, labelURL=null;
  if (plan.operation === 'author') {
    const claims=(entity.claims?.P50 || []).filter(c => c.rank !== 'deprecated');
    const ids=[...new Set(claims.map(c => c.mainsnak?.datavalue?.value?.id))];
    if (!ids.length || ids.length > 10 || ids.some(id => !item(id)))
      return unavailable('A complete, bounded list of explicit author identities is unavailable.');
    labelURL=WD+'?'+new URLSearchParams({action:'wbgetentities',ids:ids.join('|'),props:'labels',languages:'en',format:'json'});
    labels=(await read(labelURL,reads,300000,'json',deadline))?.entities || {};
    if (ids.some(id => labels[id]?.id !== id || labels[id]?.type !== 'item'))
      return unavailable('An exact author identity could not be resolved to its source label.');
  }
  const projected=factualProjection(plan,page,entity,labels);
  if (!projected) return unavailable('The exact subject has no complete, unconditional supported source value; unknown values or substantive qualifiers were not guessed.');
  const source='https://www.wikidata.org/wiki/'+id;
  return envelope(question, {answer:projected.answer,brief:projected.brief,brief_limitation:projected.brief_limitation,
    status:'exact_subject_structured_fact',title:page.title,topic:plan.subject,page_url:page.fullurl,
    sources:[source,page.fullurl,...projected.values.filter(v => v?.id).map(v => 'https://www.wikidata.org/wiki/'+v.id)],
    source_api:wdURL,source_revision:page.revisions[0].revid,source_timestamp:page.revisions[0].timestamp,
    entity_id:id,property_id:plan.property,property_values:projected.values,property_statements:projected.statements,
    brief_provenance:{kind:'explicit_wikidata_statement_projection',source_url:source,property:plan.property,source_values:projected.values},
    request_interpretation:{request_operation:plan.operation,exact_subject:plan.subject,exact_lookup:page.title,
      scope:'A complete factual-request grammar resolves an exact Wikipedia identity and verifies the reciprocal Wikidata sitelink. Only the named property is projected. No fuzzy topic substitute, unknown value, substantive qualifier, inferred date component or calendar conversion is used.'},
    verification:{status:'exact_entity_sitelink_verified',entity_sitelink_agrees:true,
      scope:'Wikipedia verifies entity identity, not independent factual corroboration. Wikidata statements, qualifiers, references and ranks are retained; this is not a claim of independent source replication.'},
    uncertainty:[...(projected.brief_limitation ? [projected.brief_limitation] : []),
      'The answer projects public Wikidata statements, whose references may share upstream sources; no independent replication is asserted.']},reads,
    ['Wikidata structured statements and labels: CC0 1.0 (https://www.wikidata.org/wiki/Wikidata:Licensing); names/formulas copied and quantities/dates formatted deterministically, retaining raw values, references, qualifiers, ranks and calendars. Wikipedia is used only for exact identity resolution.']);
}
