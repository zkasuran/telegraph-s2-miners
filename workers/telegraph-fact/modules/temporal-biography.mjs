// Historical age/life claims are compared with dated public event records,
// never with the person's present age or a hypothetical posthumous age.
import {calendarDate, completedAge, corroboratedBiography} from './biography-evidence.mjs';
import {officialIdentity, NOBEL_LICENCE, WIKIDATA_LICENCE} from './nobel-evidence.mjs';

const MONTH='January|February|March|April|May|June|July|August|September|October|November|December';
const DATE=`(?:[12][0-9]{3}-[0-9]{2}-[0-9]{2}|(?:${MONTH}) [0-9]{1,2}, [12][0-9]{3}|[0-9]{1,2} (?:${MONTH}) [12][0-9]{3})`;
const NAME="[\\p{L}\\p{M}][\\p{L}\\p{M} .’'()-]{0,149}?";
const normalize=text=>String(text || '').normalize('NFC').replace(/\s+/g,' ').trim();
const TTL=300000;
const cacheKey=url=>new Request('https://telegraph-fact.margyn.workers.dev/__temporal-public-record-v1?url='+encodeURIComponent(url));
const cache=()=>typeof caches==='undefined' ? null : caches.default;

async function cachedSource(url,kind,limit,signal,source,read) {
  // Cache API, not Workers KV. Retain original retrieval time and body hash;
  // every cached raw record is identity/date-checked again before a verdict.
  try {
    const hit=await cache()?.match(cacheKey(url));
    if (hit) {
      const r=await hit.json(),elapsed=Date.now()-Date.parse(r.fetched_at);
      if (r.url===url && typeof r.raw==='string' && new TextEncoder().encode(r.raw).length<=limit &&
          /^[a-f0-9]{64}$/.test(r.sha256) && elapsed>=0 && elapsed<TTL) return r;
    }
  } catch {}
  return source(url,kind,limit,signal,read);
}

async function retainVerified(records) {
  // Only retain records after both sources passed full identity/date agreement.
  // Failed, conflicting and incomplete records never get a fallback copy.
  for (const r of records) try {
    const elapsed=Date.now()-Date.parse(r.fetched_at);
    if (elapsed>=0 && elapsed<TTL && cache()) await cache().put(cacheKey(r.url),new Response(JSON.stringify(r),
      {headers:{'Content-Type':'application/json','Cache-Control':`public, max-age=${Math.floor((TTL-elapsed)/1000)}`}}));
  } catch {}
}

export function parseTemporalBiography(claim) {
  let text=normalize(claim).replace(/^(?:is it true that\s+|(?:please\s+)?fact[- ]check(?: (?:this|the)(?: following)? claim)?\s*:\s*)/i,'').replace(/[.?]$/,'');
  // Relocate only an anchored, explicit calendar prefix; never drop a clause.
  const prefix=new RegExp(`^As of (${DATE}), (.+)$`,'i').exec(text);
  if (prefix) text=`${prefix[2]} on ${prefix[1]}`;
  const question=new RegExp(`^Was (${NAME}) (not )?(alive|[0-9]{1,3} years old) on (${DATE})$`,'iu').exec(text);
  if (question) text=`${question[1]} was ${question[2] || ''}${question[3]} on ${question[4]}`;
  const match=new RegExp(`^(${NAME}) was (not )?(alive|([0-9]{1,3}) years old) on (${DATE})$`,'iu').exec(text);
  if (!match || /\b(?:and|or|only|alone|also|never)\b/i.test(match[1])) return null;
  const observation=calendarDate(match[5]);
  if (!observation) return null;
  return {subject:normalize(match[1]), observation_date:observation, negated:Boolean(match[2]),
    fields:match[3].toLowerCase()==='alive' ? {alive:true} : {age_at_date:Number(match[4])}};
}

export function temporalComparison(dates, observation, fields, today=new Date().toISOString().slice(0,10)) {
  if (typeof observation!=='string' || calendarDate(observation)!==observation || observation>today)
    throw new Error('The observation must be an elapsed exact Gregorian calendar date, not a future projection.');
  if (typeof dates.birth!=='string' || typeof dates.death!=='string' || calendarDate(dates.birth)!==dates.birth || calendarDate(dates.death)!==dates.death || dates.birth>dates.death || dates.death>today)
    throw new Error('Both exact elapsed event dates are required; absence of a death date is not evidence of life.');
  // A day-only record cannot settle whether a person was alive at an
  // unspecified instant on the actual birth/death day.
  if (observation===dates.birth || observation===dates.death)
    throw new Error('The actual birth/death day lacks time-of-day precision for an unspecified instant.');
  const life=observation<dates.birth ? 'not_yet_born' : observation>dates.death ? 'deceased' : 'alive';
  const field=Object.hasOwn(fields,'alive') ? 'alive' : 'age_at_date';
  const age=life==='alive' && field==='age_at_date' ? completedAge(dates.birth,observation) : null;
  const actual=field==='alive' ? life==='alive' : age;
  return {field,claimed:fields[field],source_value:actual,match:fields[field]===actual,
    observation_date:observation,life_status_at_date:life,current_status:'deceased',
    ...(field==='age_at_date' ? {unit:'completed Gregorian years',derivation:'observation year - birth year - (observation month/day precedes birth month/day ? 1 : 0); age is null outside the corroborated lifespan'} : {}),
    inputs:dates};
}

const evidence=(r,source,licence,fields,extra={})=>({source,url:r.url,source_sha256:r.sha256,retrieved_at:r.fetched_at,licence,fields,...extra});

export async function temporalBiographyEvidence(assertion,{source,read,signal}) {
  const items=[];
  try {
    // Reject future projections before any upstream calls.
    if (assertion.observation_date>new Date().toISOString().slice(0,10)) throw new Error('A future observation is not an elapsed public-record fact.');
    const url=new URL('https://api.nobelprize.org/2.1/laureates');url.searchParams.set('name',assertion.subject);url.searchParams.set('limit','5');
    const primary=await cachedSource(url.toString(),'json',262144,signal,source,read);
    const {person,index}=officialIdentity(JSON.parse(primary.raw),assertion.subject);
    const dates={birth:person.birth?.date || null,death:person.death?.date || null};
    items.push(evidence(primary,'NobelPrize.org',NOBEL_LICENCE,{recipient:assertion.subject,laureate_id:person.id,...dates},
      {json_pointers:[`/laureates/${index}/birth/date`,`/laureates/${index}/death/date`],role:'primary_dated_lifespan'}));
    const secondary=await cachedSource(`https://www.wikidata.org/wiki/Special:EntityData/${person.wikidata.id}.json`,'json',1048576,signal,source,read);
    const checked=corroboratedBiography(JSON.parse(secondary.raw),person,dates);
    await retainVerified([primary,secondary]);
    items.push(evidence(secondary,'Wikidata contributors',WIKIDATA_LICENCE,{nobel_laureate_id:person.id,...checked.dates},
      {entity_id:checked.entity.id,revision:checked.entity.lastrevid,article_url:`https://www.wikidata.org/w/index.php?title=${checked.entity.id}&oldid=${checked.entity.lastrevid}`,
        statements:checked.statements,role:'corroborates_person_identity_and_exact_lifespan',
        independence:'Separately maintained structured data; references may include NobelPrize.org. Not an independent civil registry.'}));
    const comparison=temporalComparison(checked.dates,assertion.observation_date,assertion.fields);
    const verdict=(assertion.negated ? !comparison.match : comparison.match) ? 'True' : 'False';
    const when=comparison.observation_date;
    const historical=comparison.life_status_at_date==='alive'
      ? `${assertion.subject} was alive${comparison.field==='age_at_date' ? ` and ${comparison.source_value} completed years old` : ''} on ${when}`
      : `${assertion.subject} was ${comparison.life_status_at_date==='deceased' ? 'already deceased' : 'not yet born'} on ${when}${comparison.field==='age_at_date' ? '; a posthumous or prenatal age is not a living age' : ''}`;
    return {verdict,reasoning:`NobelPrize.org records birth on ${dates.birth} and death on ${dates.death}; Wikidata corroborates both exact dates and person identity. ${historical}. This checks the stated historical date, not present-day life or age${assertion.negated ? ', and includes the stated negation' : ''}.`,items,
      extra:{scope:'One complete exact-date historical life or completed-age assertion for a Nobel-linked person with a corroborated closed lifespan. Not future life, hypothetical posthumous age, cause of death, or a birth/death time-of-day ruling.',
        corroboration:'agrees_on_person_identity_and_exact_lifespan',field_comparisons:[comparison],
        temporal_assessment:{claim_date:when,record_retrieved_at:primary.fetched_at,life_status_at_claim_date:comparison.life_status_at_date,current_status:'deceased'},retrieval_errors:[]}};
  } catch (error) {
    return {verdict:'Unverified',reasoning:`The complete historical life/age claim was not settled: ${String(error.message).slice(0,200)} Missing or ambiguous evidence is not falsity.`,items,
      extra:{corroboration:'not_established_for_entire_claim',retrieval_errors:[{source:'Nobel/Wikidata dated records',error:String(error.message).slice(0,200)}]}};
  }
}
