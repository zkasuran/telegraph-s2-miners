// Relation requests must resolve the requested subject, not the instruction's
// vocabulary. Answers quote complete licensed source paragraphs; no model is used.
import { datedParagraphs, datedBrief } from './discovery_event_dates.mjs';
const API = 'https://en.wikipedia.org/w/api.php';
const key = s => String(s).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();
const fits = s => [...s].length <= 80 && new TextEncoder().encode(s).length <= 256;

export function relationRequest(raw) {
  const question = clean(raw);
  // Complete grammars only: a scientific/date/source restriction is not consumed.
  // Exact article identifiers and quoted entities retain their existing routes.
  if (/https?:|\b(?:DOI|PMID|PMC\d+|arxiv)\b|["“”]|[;:]/i.test(question)) return null;
  let m, kind, subject, requestedDate = false;
  if ((m = question.match(/^Who discovered (?:the )?([\p{L}\p{N}][\p{L}\p{N} '\u2019-]{0,100}) and (?:when|in what year)[?!.]*$/iu))) {
    kind = 'discoverer'; subject = m[1]; requestedDate = true;
  } else if ((m = question.match(/^Who discovered (?:the )?([\p{L}\p{N}][\p{L}\p{N} '\u2019-]{0,100})[?!.]*$/iu))) {
    kind = 'discoverer'; subject = m[1];
  } else if ((m = question.match(/^When (?:was|were) (?:the )?([\p{L}\p{N}][\p{L}\p{N} '\u2019-]{0,100}) discovered[?!.]*$/iu))) {
    kind = 'discovery_date'; subject = m[1]; requestedDate = true;
  } else if ((m = question.match(/^Who proposed (?:the theory of |the )?([\p{L}\p{N}][\p{L}\p{N} '\u2019-]{0,100})[?!.]*$/iu))) {
    kind = 'proposer'; subject = m[1];
  } else if ((m = question.match(/^Who invented (?:the )?([\p{L}\p{N}][\p{L}\p{N} '\u2019-]{0,100})[?!.]*$/iu))) {
    kind = 'inventor'; subject = m[1];
  } else if ((m = question.match(/^What is the chemical symbol for ([\p{L}][\p{L} -]{0,60})[?!.]*$/iu))) {
    kind = 'chemical_symbol'; subject = m[1];
  } else if (/^What is the speed of light in (?:a )?vacuum[?!.]*$/i.test(question)) {
    kind = 'vacuum_light_speed'; subject = 'Speed of light';
  } else return null;
  // These are additional semantics, not part of an entity name. Leave the full
  // request to its existing route rather than silently reducing the question.
  if (/\b(?:and|or|before|after|during|between|since|according|using|only|among|versus|excluding|including|without|with|in|from|for|about)\b/i.test(subject)) return null;
  subject = subject.trim();
  return {question, kind, subject, requested_date:requestedDate,
    lookup:kind === 'inventor' ? 'Invention of the ' + subject : subject};
}

function matchingPage(data, lookup) {
  if (data?.error || !data?.query?.pages) return null;
  const pages = Object.values(data.query.pages);
  if (pages.length !== 1) return null;
  const p = pages[0];
  if (!Number.isSafeInteger(p.pageid) || p.pageid <= 0 || p.ns !== 0 || p.missing !== undefined ||
      p.pageprops?.disambiguation !== undefined || typeof p.extract !== 'string' || !p.extract.trim() ||
      p.extract.length > 160000 || !p.revisions?.[0]?.revid || !p.revisions[0].timestamp) return null;
  // Only the API's explicit normalization/redirect chain may change a title.
  let resolved = lookup;
  for (const field of ['normalized','redirects']) {
    for (const r of data.query[field] || []) {
      if (key(r.from) === key(resolved)) resolved = r.to;
    }
  }
  if (key(p.title) !== key(resolved)) return null;
  const u = new URL(p.fullurl || 'https://invalid.local');
  if (u.origin !== 'https://en.wikipedia.org' || !u.pathname.startsWith('/wiki/')) return null;
  return p;
}

export function relationParagraphs(extract, plan) {
  if (plan.kind === 'discovery_date') {
    const dated = datedParagraphs(extract, plan);
    if (dated) return dated;
  }
  const relation = plan.kind === 'chemical_symbol' ? /\b(?:chemical )?symbol\b/i :
    plan.kind === 'vacuum_light_speed' ? /\bexact(?:ly)?\b/i :
    plan.kind === 'proposer' ? /\b(?:proposed|published|formulated|developed|introduced)\b/i :
    plan.kind === 'inventor' ? /\b(?:inventors?|invention|invented|patent(?:ed)?)\b/i :
    plan.kind === 'discoverer' ? /\bdiscovered\b[^.]*\bby (?:the )?[\p{Lu}]|\bcredited\b[^.]*\bdiscovery\b|\bwas first isolated by\b|\bwas the first [^.]* discovered\.|\bNo one person discovered\b/u :
    /\b(?:discover(?:ed|y)|observed)\b/i;
  let section = 'Lead';
  const blocks = [];
  for (const line of extract.split(/\n+/)) {
    const heading = line.match(/^=+\s*(.*?)\s*=+$/);
    if (heading) {section = heading[1]; continue;}
    const quote = clean(line);
    // Never select captions, references, lists, equations or sentence fragments.
    if (!quote || quote.length > 2500 || !/[.!?]["\u201d')]*$/.test(quote) || /^\*|^\{|^[\d\s]+$/.test(quote) ||
        /\b(?:references|further reading|external links|bibliography)\b/i.test(section) || !relation.test(quote)) continue;
    if (plan.kind === 'vacuum_light_speed' && !/\bvacuum\b/i.test(quote)) continue;
    if (plan.kind === 'chemical_symbol' && !/\bchemical element\b/i.test(quote)) continue;
    const subjectTerms = key(plan.subject).split(' ');
    const containsSubject = subjectTerms.every(t => key(quote).split(' ').includes(t));
    // The exact source page binds pronouns in its historical section, but only
    // explicit subject mentions or its lead can win a generic relation query.
    if (!containsSubject && section !== 'Lead') continue;
    blocks.push({quote, section, index:blocks.length, contains_subject:containsSubject});
  }
  // Preserve an explicit no-sole-discoverer qualification when the exact source
  // supplies one. It is quoted with its paragraph, not inferred from a name list.
  const selected = blocks.slice(0,1);
  if (plan.kind === 'discoverer') {
    const qualification = blocks.find(b => b.quote.split(/(?<=[.!?])\s+/).some(s =>
      key(s) === key('No one person discovered '+plan.subject)));
    if (qualification && !selected.includes(qualification)) selected.push(qualification);
  }
  return selected;
}

export function relationBrief(plan, quote, additionalQuotes = []) {
  if (plan.kind === 'discoverer') {
    const qualification = [quote, ...additionalQuotes].flatMap(q => q.split(/(?<=[.!?])\s+/)).find(s =>
      key(s) === key('No one person discovered '+plan.subject));
    if (qualification && fits(qualification)) return {brief:qualification, kind:'intact_no_sole_discoverer_qualification'};
    const projection = discoveryProjection(plan, quote);
    if (projection) return projection;
    const credit = quote.match(/\bwas discovered in \d{4} by ((?:(?:the )?[A-Z][a-z]+ (?:physicist|physician|chemist|astronomer) )?(?:[\p{Lu}][\p{L}'\u2019-]+(?: [\p{Lu}][\p{L}'\u2019-]+){1,4}))(?=[.,]| as | who | while | in )/u);
    const sentence = credit ? `The source credits ${credit[1]} with discovery.` : null;
    if (sentence && fits(sentence)) return {brief:sentence, kind:'explicit_discovery_agent_projection', source_value:credit[1]};
    const attribution = quote.match(/\b([\p{Lu}][\p{L}'\u2019-]+(?: [\p{Lu}][\p{L}'\u2019-]+){0,3}) is credited with the discovery of (?:the )?([\p{L} -]+)\./u);
    const credited = attribution ? `The source credits ${attribution[1]} with the discovery of ${attribution[2]}.` : null;
    if (credited && key(attribution[2]) === key(plan.subject) && fits(credited)) {
      return {brief:credited, kind:'explicit_discovery_credit_projection', source_value:attribution[1],
        ...(plan.requested_date ? {limitation:'The source credits the discoverer but its passage distinguishes experiment dates; the brief does not assert an unqualified discovery year.'} : {})};
    }
  }
  if (plan.kind === 'discovery_date') {
    const event = quote.match(/\bwas (?:subsequently )?(directly )?(discovered|observed)\b[^.]*?\bon (\d{1,2} [A-Z][a-z]+ \d{4})\b/);
    const sentence = event ? `${event[2] === 'observed' ? (event[1] ? 'Direct observation' : 'Observation') : 'Discovery'} was recorded on ${event[3]}.` : null;
    if (sentence && fits(sentence)) return {brief:sentence, kind:'explicit_event_date_projection', source_value:event[3]};
  }
  if (plan.kind === 'proposer') {
    const jointly = quote.match(/\b(published|proposed|formulated|developed|introduced) by ([\p{Lu}][\p{L}'\u2019-]*(?: [\p{Lu}][\p{L}'\u2019-]*)* and [\p{Lu}][\p{L}'\u2019-]*(?: [\p{Lu}][\p{L}'\u2019-]*)*) in (?:a joint |\d{4})/u);
    const jointSentence = jointly ? `The source says it was ${jointly[1]} by ${jointly[2]}.` : null;
    if (jointSentence && fits(jointSentence)) return {brief:jointSentence, kind:'explicit_joint_authorship_projection', source_value:jointly[2]};
    const author = quote.match(/\b(published|proposed|formulated|developed|introduced) by ([A-Z][\p{L}'\u2019-]+(?: [A-Z][\p{L}'\u2019-]+){1,3})(?= in |[.,])/u);
    const sentence = author ? `The source says it was ${author[1]} by ${author[2]}.` : null;
    if (sentence && fits(sentence)) return {brief:sentence, kind:'explicit_authorship_agent_projection', source_value:author[2]};
  }
  if (plan.kind === 'inventor' && /\binvention\b[^.]*\bculmination\b[^.]*\bmany different people\b/i.test(quote) &&
      /\bconflicting patent claims\b/.test(quote)) {
    return {brief:'Several people contributed; the source records conflicting patent claims.',
      kind:'explicit_disputed_attribution_projection'};
  }
  if (plan.kind === 'chemical_symbol') {
    const symbol = quote.match(/\bchemical symbol (?:is )?([A-Z][a-z]?)\b/);
    const sentence = symbol ? `The chemical symbol for ${plan.subject} is ${symbol[1]}.` : null;
    if (sentence && fits(sentence)) return {brief:sentence, kind:'explicit_symbol_projection', source_value:symbol[1]};
  }
  if (plan.kind === 'vacuum_light_speed') {
    const quantity = quote.match(/\bexactly (?:equal to )?([\d,]+)\s+(?:m\u22c5s\u22121|metres per second|meters per second)\b/);
    const value = quantity?.[1].replace(/,/g,'');
    if (value && /^\d+$/.test(value) && Number.isSafeInteger(Number(value))) {
      const sentence = `In vacuum, light travels at exactly ${value} metres per second.`;
      if (fits(sentence)) return {brief:sentence, kind:'explicit_vacuum_si_projection', source_value:value};
    }
  }
  // Short source sentences are retained unchanged, including qualifiers. Do not
  // turn a patent, a bibliography or introductory prose into a discovery claim.
  const relation = plan.kind === 'discoverer' ? /\bdiscovered\b/i :
    plan.kind === 'discovery_date' ? /\b(?:discovered|observed)\b.*\b\d{4}\b/i :
    plan.kind === 'proposer' ? /\b(?:proposed|published|developed)\b/i : /\binvent/i;
  const short = quote.split(/(?<=[.!?])\s+(?=[A-Z])/).find(s => fits(s) && relation.test(s) &&
    !/\b(?:it|this|that|they|their|he|she|his|her)\b/i.test(s));
  if (short) return {brief:short, kind:'intact_source_sentence'};
  return {brief:'The full attributed source passage answers this historical question.',
    kind:'incomplete_brief', limitation:'The complete source passage does not fit an 80-character sentence; no inventor, date or attribution is inferred by shortening it.'};
}

// Only explicit passive discovery/first-isolation clauses are projected. Name
// lists and dates are copied from fetched text; experimental or patent dates are
// not recast as discovery dates. Full paragraphs retain the omitted context.
function discoveryProjection(plan, quote) {
  if (/\b(?:claimed|believed|alleged|disputed|controversial|traditionally|uncertain)\b/i.test(quote)) return null;
  const person = "[\\p{Lu}][\\p{L}.'\u2019-]*(?: (?:and )?[\\p{Lu}][\\p{L}.'\u2019-]*)*";
  const role = '(?:(?:the )?[\\p{Lu}][\\p{L}-]+ (?:physicist|physician|chemist|astronomer|scientist) )?';
  const passive = new RegExp('\\b(?:was|were) discovered(?: in (\\d{4}))? by '+role+'('+person+')(?= in |[,.]| as | who | while )', 'u');
  const discovery = quote.match(passive);
  if (discovery) {
    const after = quote.slice(discovery.index + discovery[0].length);
    const year = discovery[1] || after.match(/^ in (\d{4})\b/)?.[1];
    const sentence = `${discovery[2]} discovered ${plan.subject}${plan.requested_date && year ? ' in '+year : ''}.`;
    if (fits(sentence)) return {brief:sentence, kind:'explicit_passive_discovery_projection',
      source_value:discovery[2], source_year:year || null,
      ...(plan.requested_date && !year ? {limitation:'The requested discovery date is not explicitly bound to this clause; consult the full passage.'} : {})};
  }
  const isolated = quote.match(new RegExp('\\bwas first isolated by '+role+'('+person+') who, in (\\d{4}), discovered\\b', 'u'));
  if (isolated) {
    const sentence = `${isolated[1]} first isolated ${plan.subject}${plan.requested_date ? ' in '+isolated[2] : ''}.`;
    if (fits(sentence)) return {brief:sentence, kind:'explicit_first_isolation_projection',
      source_value:isolated[1], source_year:isolated[2]};
  }
  const team = quote.match(new RegExp('('+person+'), working [^.]*, were the first to isolate '+
    plan.subject.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+' from [^.]* in (\\d{4})\\.', 'u'));
  if (team && quote.startsWith(plan.subject[0].toUpperCase()+plan.subject.slice(1)+' was the first ')) {
    const sentence = `${team[1]} first isolated ${plan.subject} in ${team[2]}.`;
    if (fits(sentence)) return {brief:sentence, kind:'explicit_team_first_isolation_projection',
      source_value:team[1], source_year:team[2],
      limitation:'The brief states the documented first isolation, not a sole-discoverer claim; the full passage gives laboratory/team context.'};
  }
  return null;
}

export async function encyclopedicRelation(question, {read, envelope}) {
  const plan = relationRequest(question);
  if (!plan) return null;
  const reads = [], deadline = Date.now() + 18000;
  const params = new URLSearchParams({action:'query', prop:'extracts|info|revisions|pageprops',
    explaintext:'1', inprop:'url', rvprop:'ids|timestamp', redirects:'1', format:'json', titles:plan.lookup});
  const api = API + '?' + params;
  // read() enforces pacing, finite source deadlines, source caching and HTTP errors.
  const data = await read(api,reads,300000,'json',deadline);
  const page = matchingPage(data,plan.lookup);
  if (!page) {
    const e = new Error('No exact, non-disambiguation encyclopedia page with a revision and complete licensed text was returned for the requested subject.');
    e.reads = reads; throw e;
  }
  const excerpts = relationParagraphs(page.extract,plan);
  if (!excerpts.length) {
    const e = new Error('The exact source page contains no complete qualifying passage for the requested relation; unrelated background was not substituted.');
    e.reads = reads; throw e;
  }
  const brief = (plan.kind === 'discovery_date' && datedBrief(plan,excerpts)) ||
    relationBrief(plan,excerpts[0].quote,excerpts.slice(1).map(e => e.quote));
  return envelope(question, {answer:excerpts.map(e => e.quote).join(' '), brief:brief.brief,
    brief_limitation:brief.limitation || null, status:'exact_subject_relation_excerpt',
    title:page.title, topic:plan.subject, page_url:page.fullurl, sources:[page.fullurl], source_api:api,
    source_revision:page.revisions[0].revid, source_timestamp:page.revisions[0].timestamp,
    source_excerpts:excerpts.map(e => ({...e, source_url:page.fullurl, revision:page.revisions[0].revid})),
    brief_provenance:{kind:brief.kind, source_url:page.fullurl, source_value:brief.source_value || null,
      ...(brief.source_year ? {source_year:brief.source_year} : {})},
    request_interpretation:{request_operation:plan.kind, exact_subject:plan.subject,
      exact_lookup:plan.lookup, requested_date:plan.requested_date,
      scope:'The complete relation grammar binds the subject to an exact public page; full source paragraphs are quoted in source order. Discovery, first isolation, observation and patent status are not treated as interchangeable or sole-inventor claims.'},
    verification:{status:'single_encyclopedic_source', scope:'This is an attributed encyclopedia passage, not independent experimental replication.'},
    uncertainty:['Complete source paragraphs are reproduced; earlier observations, attribution disputes and qualifications in those paragraphs are retained.',
      ...(brief.limitation ? [brief.limitation] : [])]},reads,
    [`English Wikipedia, CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/), page ${page.fullurl}, revision ${page.revisions[0].revid}; selected complete paragraphs with whitespace normalized; bounded briefs are deterministic projections of explicit source values and qualifications.`]);
}
