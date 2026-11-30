// Precision-aware biographical assertions. All factual dates come from fetched
// Nobel records, corroborated by the reciprocal-ID-linked Wikidata entity.
import { officialIdentity, NOBEL_LICENCE, WIKIDATA_LICENCE } from './nobel-evidence.mjs';

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const MONTH = MONTHS.join('|');
const DATE = `(?:[12][0-9]{3}-[0-9]{2}-[0-9]{2}|(?:${MONTH}) [0-9]{1,2}, [12][0-9]{3}|[0-9]{1,2} (?:${MONTH}) [12][0-9]{3})`;
const PERIOD = `(?:[12][0-9]{3}(?:-[0-9]{2})?|(?:${MONTH}) [12][0-9]{3})`;
const WHEN = `(?:on (?:${DATE})|in (?:${PERIOD}))`;
const NAME = "[\\p{L}\\p{M}][\\p{L}\\p{M} .’'()-]{0,149}";
const normalize = text => String(text || '').normalize('NFC').replace(/\s+/g, ' ').trim();

export function calendarDate(text) {
  let match = /^([12][0-9]{3})-([0-9]{2})-([0-9]{2})$/.exec(text);
  let year, month, day;
  if (match) [,year,month,day] = match;
  else {
    match = new RegExp(`^(${MONTH}) ([0-9]{1,2}), ([12][0-9]{3})$`, 'i').exec(text);
    if (match) {year = match[3]; month = MONTHS.findIndex(m => m.toLowerCase() === match[1].toLowerCase()) + 1; day = match[2];}
    else {
      match = new RegExp(`^([0-9]{1,2}) (${MONTH}) ([12][0-9]{3})$`, 'i').exec(text);
      if (!match) return null;
      year = match[3]; month = MONTHS.findIndex(m => m.toLowerCase() === match[2].toLowerCase()) + 1; day = match[1];
    }
  }
  const date = new Date(Date.UTC(Number(year), Number(month)-1, Number(day)));
  if (date.getUTCFullYear() !== Number(year) || date.getUTCMonth()+1 !== Number(month) || date.getUTCDate() !== Number(day)) return null;
  return date.toISOString().slice(0,10);
}

export function calendarPeriod(text) {
  if (/^[12][0-9]{3}$/.test(text)) return text;
  if (/^[12][0-9]{3}-(?:0[1-9]|1[0-2])$/.test(text)) return text;
  const m = new RegExp(`^(${MONTH}) ([12][0-9]{3})$`, 'i').exec(text);
  return m ? `${m[2]}-${String(MONTHS.findIndex(name => name.toLowerCase() === m[1].toLowerCase())+1).padStart(2,'0')}` : null;
}

function calendarClaim(text) {
  return text.startsWith('on ') ? calendarDate(text.slice(3)) : calendarPeriod(text.slice(3));
}

// Completed Gregorian years, not rounding days/365 or a legal-age ruling.
export function completedAge(birth, death) {
  if (calendarDate(birth) !== birth || calendarDate(death) !== death || birth > death)
    throw new Error('An age requires valid chronological exact birth/death dates.');
  // Leap-day anniversaries can be legally treated as February 28 or March 1.
  // Abstain at that boundary rather than assert a jurisdiction-dependent age.
  if (birth.slice(5) === '02-29' && death.slice(5) === '02-28' && !calendarDate(death.slice(0,4)+'-02-29'))
    throw new Error('The leap-day birthday boundary does not establish one age convention.');
  return Number(death.slice(0,4))-Number(birth.slice(0,4))-(death.slice(5) < birth.slice(5) ? 1 : 0);
}

export function parseBiographyAssertion(claim) {
  let text = normalize(claim).replace(/^(?:is it true that\s+|(?:please\s+)?fact[- ]check(?: (?:this|the)(?: following)? claim)?\s*:\s*)/i, '').replace(/[.?]$/, '');
  let q = new RegExp(`^Was (${NAME}) born (${WHEN})$`, 'iu').exec(text);
  if (q) text = `${q[1]} was born ${q[2]}`;
  q = new RegExp(`^Did (${NAME}) die (${WHEN})$`, 'iu').exec(text);
  if (q) text = `${q[1]} died ${q[2]}`;
  q = new RegExp(`^Did (${NAME}) die (at age|at the age of|aged) ([0-9]{1,3})(?: years old)?$`, 'iu').exec(text);
  if (q) text = `${q[1]} died ${q[2]} ${q[3]}`;
  const age = new RegExp(`^(${NAME}) (died|did not die) (?:at age|at the age of|aged) ([0-9]{1,3})(?: years old)?$`, 'iu').exec(text);
  if (age && !/\b(?:and|or|only|alone|also|never)\b/i.test(age[1]))
    return {subject:normalize(age[1]),fields:{age_at_death:Number(age[3])},negated:/not/i.test(age[2])};
  const compound = new RegExp(`^(${NAME}) was born (${WHEN}) and died (${WHEN})$`, 'iu').exec(text);
  const single = compound ? null : new RegExp(`^(${NAME}) (was born|was not born|died|did not die) (${WHEN})$`, 'iu').exec(text);
  const match = compound || single;
  if (!match || /\b(?:and|or|only|alone|also|never)\b/i.test(match[1])) return null;
  const fields = compound ? {birth: calendarClaim(match[2].toLowerCase()), death: calendarClaim(match[3].toLowerCase())}
    : {[single[2].toLowerCase().includes('born') ? 'birth' : 'death']: calendarClaim(single[3].toLowerCase())};
  if (Object.values(fields).some(date => !date)) return null;
  return {subject: normalize(match[1]), fields, negated: Boolean(single && /not/i.test(single[2]))};
}

const active = s => s?.type === 'statement' && s.rank !== 'deprecated';
const value = snak => snak?.snaktype === 'value' ? snak.datavalue?.value : undefined;

function unqualifiedDate(statement) {
  const qualifiers = statement.qualifiers || {};
  if (!Object.keys(qualifiers).length) return true;
  // P7452 = reason for preferred rank; Q71536040 = most precise value.
  // These fetched public schema definitions annotate precision, not when a
  // person was born/died. No approximate/disputed/conditional date qualifier
  // is accepted, and EVERY nondeprecated date still has to agree.
  const annotations = qualifiers.P7452;
  return statement.rank === 'preferred' && Object.keys(qualifiers).length === 1 &&
    Array.isArray(annotations) && annotations.length === 1 &&
    annotations[0].property === 'P7452' && annotations[0].datavalue?.type === 'wikibase-entityid' &&
    value(annotations[0])?.id === 'Q71536040';
}

export function corroboratedBiography(data, person, fields) {
  const entity = data.entities?.[person.wikidata.id];
  if (!entity || entity.id !== person.wikidata.id || entity.type !== 'item' || !Number.isSafeInteger(entity.lastrevid))
    throw new Error('Wikidata did not return the exact Nobel-linked entity and revision.');
  const ids = (entity.claims?.P8024 || []).filter(active);
  if (!ids.length || ids.some(s => value(s.mainsnak) !== person.id))
    throw new Error('Wikidata reciprocal Nobel recipient ID does not uniquely match.');
  if (person.orgName || !(entity.claims?.P31 || []).some(s => active(s) && value(s.mainsnak)?.id === 'Q5'))
    throw new Error('A person, rather than an organization or an ambiguous entity, was not established.');
  const dates = {}, statements = {};
  for (const event of Object.keys(fields)) {
    const date = person[event]?.date;
    if (!date || calendarDate(date) !== date || date > new Date().toISOString().slice(0,10))
      throw new Error(`Nobel has no exact elapsed ${event} date; absence does not disprove the claim.`);
    const candidates = (entity.claims?.[event === 'birth' ? 'P569' : 'P570'] || []).filter(active);
    if (!candidates.length) throw new Error(`Wikidata has no corroborating ${event} date.`);
    let exact = false;
    for (const s of candidates) {
      const d = value(s.mainsnak);
      // A year-only record consistent with an exact day is weaker evidence,
      // not a different birthday. Require at least one exact matching day,
      // and agreement with EVERY nondeprecated record at its own precision.
      if (s.mainsnak?.datavalue?.type !== 'time' || !d || ![9,10,11].includes(d.precision) ||
          d.before !== 0 || d.after !== 0 || d.timezone !== 0 || !unqualifiedDate(s) ||
          d.calendarmodel !== 'http://www.wikidata.org/entity/Q1985727' ||
          !/^\+[12][0-9]{3}-[0-9]{2}-[0-9]{2}T00:00:00Z$/.test(d.time))
        throw new Error(`Wikidata ${event} date has unsupported precision, qualification or calendar.`);
      const length = {9:4,10:7,11:10}[d.precision];
      if (d.time.slice(1,1+length) !== date.slice(0,length)) throw new Error(`Primary and secondary ${event} dates disagree.`);
      if (d.precision === 11) {
        if (calendarDate(d.time.slice(1,11)) !== date) throw new Error(`Wikidata ${event} day is invalid.`);
        exact = true;
      }
    }
    if (!exact) throw new Error(`The ${event} day lacks exact secondary corroboration.`);
    dates[event] = date; statements[event] = candidates;
  }
  if (dates.birth && dates.death && dates.birth > dates.death) throw new Error('The corroborated lifespan is inconsistent.');
  return {entity, dates, statements};
}

function evidence(record, publisher, licence, fields, extra = {}) {
  return {source:publisher, url:record.url, source_sha256:record.sha256, retrieved_at:record.fetched_at, licence, fields, ...extra};
}

export async function biographyEvidence(assertion, {source, read, signal}) {
  const items = [];
  try {
    const url = new URL('https://api.nobelprize.org/2.1/laureates');
    url.searchParams.set('name',assertion.subject); url.searchParams.set('limit','5');
    const primary = await source(url.toString(),'json',262144,signal,read);
    const {person,index} = officialIdentity(JSON.parse(primary.raw),assertion.subject);
    const ageClaim = Object.hasOwn(assertion.fields,'age_at_death');
    const events = ageClaim ? ['birth','death'] : Object.keys(assertion.fields);
    const dates = Object.fromEntries(events.map(event => [event,person[event]?.date || null]));
    items.push(evidence(primary,'NobelPrize.org',NOBEL_LICENCE,{recipient:assertion.subject,laureate_id:person.id,...dates},
      {json_pointers:Object.keys(dates).map(event => `/laureates/${index}/${event}/date`),role:'primary_person_event_dates'}));
    const secondary = await source(`https://www.wikidata.org/wiki/Special:EntityData/${person.wikidata.id}.json`,'json',1048576,signal,read);
    const checked = corroboratedBiography(JSON.parse(secondary.raw),person,dates);
    items.push(evidence(secondary,'Wikidata contributors',WIKIDATA_LICENCE,{nobel_laureate_id:person.id,...checked.dates},
      {entity_id:checked.entity.id,revision:checked.entity.lastrevid,
        article_url:`https://www.wikidata.org/w/index.php?title=${checked.entity.id}&oldid=${checked.entity.lastrevid}`,
        statements:checked.statements,role:'corroborates_person_identity_and_exact_event_days',
        independence:'Separately maintained structured source; references may include NobelPrize.org. Not an independent civil registry.'}));
    const actualAge = ageClaim ? completedAge(checked.dates.birth,checked.dates.death) : null;
    const comparisons = ageClaim ? [{field:'age_at_death',claimed:assertion.fields.age_at_death,primary:actualAge,secondary:actualAge,
      match:assertion.fields.age_at_death===actualAge,unit:'completed Gregorian years',derivation:'death year - birth year - (death month/day precedes birth month/day ? 1 : 0)',inputs:checked.dates}]
      : Object.entries(assertion.fields).map(([event,claimed]) => {
        const actual = checked.dates[event].slice(0,claimed.length);
        return {field:event+'_date',claimed,primary:actual,secondary:actual,match:claimed===actual,
          precision:{4:'year',7:'month',10:'day'}[claimed.length],exact_source_date:checked.dates[event]};
      });
    const matches = comparisons.every(c => c.match);
    const verdict = (assertion.negated ? !matches : matches) ? 'True' : 'False';
    const facts = Object.entries(checked.dates).map(([event,date]) => `${event==='birth'?'born':'died'} on ${date}`).join(' and ');
    return {verdict,reasoning:`NobelPrize.org records ${assertion.subject} as ${facts}; Wikidata corroborates the exact person and calendar day${comparisons.length>1?'s':''}.` +
      (ageClaim ? ` The completed Gregorian age at death calculated from those dates is ${actualAge} years.` : '') +
      (assertion.negated && matches ? ' This contradicts the stated negation.' : ''),items,
      extra:{scope:'Birth/death year, month or exact calendar day, or completed age at death of one Nobel-linked person; complete supplied assertion, not an award, ceremony, cause of death or organization date.',
        corroboration:'agrees_on_person_identity_and_exact_event_dates',field_comparisons:comparisons,retrieval_errors:[]}};
  } catch (error) {
    return {verdict:'Unverified',reasoning:`The complete biographical date claim was not settled: ${String(error.message).slice(0,200)} Missing or conflicting evidence is not falsity.`,items,
      extra:{corroboration:'not_established_for_entire_claim',retrieval_errors:[{source:'Nobel/Wikidata',error:String(error.message).slice(0,200)}]}};
  }
}
