import { parseChemicalAssertion, chemicalEvidence } from './chemical-evidence.mjs';
import { hasDuplicateObjectKeys } from './document-evidence.mjs';
import { parseNobelAssertion, nobelEvidence } from './nobel-evidence.mjs';
import { parseBiographyAssertion, biographyEvidence } from './biography-evidence.mjs';
import { parseTemporalBiography, temporalBiographyEvidence } from './temporal-biography.mjs';
// Model-free, bounded source reader. Facts are parsed from fetched records.
const PLANETS = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'];
const ORD = ORDINALS.join('|'), NAMES = PLANETS.join('|');
const COUNTS = 'zero|one|two|three|four|five|six|seven|eight|nine|ten|[0-9]{1,4}';
const countNumber = word => /^\d+$/.test(word) ? Number(word) : ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'].indexOf(word.toLowerCase());
const SYSTEM = '(?:our|the) solar system';
// Public article locations, never a planet-to-answer table.
const MOON_PATHS = {jupiter: 'jupiter-moons', uranus: 'moons/facts', neptune: 'moons'};
const NASA_LICENCE = {name: 'NASA factual-information reuse policy; U.S. government work',
  url: 'https://www.nasa.gov/nasa-brand-center/images-and-media/',
  attribution: 'Source: NASA Science. No endorsement implied.',
  clause: 'NASA content used in a factual manner that does not imply endorsement may be used without needing explicit permission. NASA should be acknowledged as the source of the material.'};
const WIKI_LICENCE = {name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/',
  attribution: 'Wikipedia contributors; article URL and revision supplied with each quotation.',
  clause: 'Share — copy and redistribute the material in any medium or format for any purpose, even commercially.',
  limits: 'Quotations retain their source licence and attribution; adapted quotation text must remain CC BY-SA.'};
const CACHE = new Map(), INFLIGHT = new Map();
const normalize = text => String(text).normalize('NFC').replace(/\s+/g, ' ').trim();
const norm = text => normalize(text).toLowerCase();
const ordinal = word => ORDINALS.indexOf(word.toLowerCase()) + 1;
const sentences = text => [...new Intl.Segmenter('en', {granularity: 'sentence'}).segment(text)]
  .map(s => normalize(s.segment)).filter(s => s.length >= 16 && s.length <= 1400);

function proposition(claim) {
  let text = normalize(claim).replace(/^(?:is it true that\s+|(?:please\s+)?fact[- ]check(?: the (?:following )?claim)?\s*:\s*)/i, '');
  // Interpret complete yes/no questions without removing any asserted clause.
  const question = new RegExp(`^Is (${NAMES}) (.+)\\?$`, 'i').exec(text);
  if (question) text = `${question[1]} is ${question[2]}`;
  const has = new RegExp(`^Does (${NAMES}) have (.+)\\?$`, 'i').exec(text);
  if (has) text = `${has[1]} has ${has[2]}`;
  return text.replace(/[.?]$/, '');
}

export function parseAssertion(claim) {
  const text = proposition(claim);
  let m = new RegExp(`^(${NAMES}) is (not )?the (${ORD}) planet from the Sun(?:,? and (?:is )?the (${ORD})[- ]largest planet in ${SYSTEM})?$`, 'i').exec(text);
  if (m) return {subject: m[1].toLowerCase(), negated: Boolean(m[2]),
    fields: {orbit: ordinal(m[3]), ...(m[4] ? {size_rank: ordinal(m[4])} : {})}};
  m = new RegExp(`^(${NAMES}) is (not )?the smallest planet in ${SYSTEM} and (?:the )?(?:nearest|closest) to the Sun$`, 'i').exec(text);
  if (m) return {subject: m[1].toLowerCase(), negated: Boolean(m[2]), fields: {smallest: true, nearest: true}};
  m = new RegExp(`^(${NAMES}) is (not )?the (${ORD}) and (?:most distant|farthest) planet in ${SYSTEM}$`, 'i').exec(text);
  if (m) return {subject: m[1].toLowerCase(), negated: Boolean(m[2]), fields: {orbit: ordinal(m[3]), farthest: true}};
  m = new RegExp(`^(${NAMES}) is the (${ORD}) planet from the Sun,? and (?:it )?has the (${ORD})[- ]largest diameter of planets in ${SYSTEM}$`, 'i').exec(text);
  if (m) return {subject: m[1].toLowerCase(), negated: false,
    fields: {orbit: ordinal(m[2]), diameter_rank: ordinal(m[3])}};
  m = new RegExp(`^(${NAMES}) has the (${ORD})[- ]largest diameter(?: and (${ORD})[- ]largest mass)? among the Solar System's planets$`, 'i').exec(text);
  if (m) return {subject: m[1].toLowerCase(), negated: false,
    fields: {diameter_rank: ordinal(m[2]), ...(m[3] ? {mass_rank: ordinal(m[3])} : {})}};
  m = new RegExp(`^(${NAMES}) is (not )?the (?:biggest|largest) planet in ${SYSTEM}$`, 'i').exec(text);
  if (m) return {subject: m[1].toLowerCase(), negated: Boolean(m[2]), fields: {size_rank: 1}};
  m = new RegExp(`^(${NAMES}), being the (?:biggest|largest) planet, gets its name from the (.+)$`, 'i').exec(text);
  const role = m && mythologyRole(m[2]);
  if (role) return {subject: m[1].toLowerCase(), negated: false, fields: {size_rank: 1, name_origin_role: role}};
  m = new RegExp(`^(${NAMES}) is (not )?the hottest planet in ${SYSTEM}$`, 'i').exec(text);
  if (m) return {subject: m[1].toLowerCase(), negated: Boolean(m[2]), fields: {hottest_planet: true}};
  m = new RegExp(`^(${NAMES}) has (${COUNTS}) (?:known )?(small )?(?:moons|moon|natural satellites|natural satellite)$`, 'i').exec(text);
  if (m) return {subject: m[1].toLowerCase(), negated: false,
    fields: {moon_count: countNumber(m[2]), ...(m[3] ? {small_moons: true} : {})}};
  m = new RegExp(`^(${NAMES}) (?:has no (?:moons|natural satellites)|does(?: not|n't) have (?:any )?moons)$`, 'i').exec(text);
  if (m) return {subject: m[1].toLowerCase(), negated: false, fields: {moon_count: 0}};
  return null;
}

function supportedAtomic(claim) {
  const planet = parseAssertion(claim);
  return Boolean(parseChemicalAssertion(claim) || parseNobelAssertion(claim) ||
    parseBiographyAssertion(claim) || parseTemporalBiography(claim) ||
    (planet && (!planet.negated || Object.keys(planet.fields).length === 1)));
}

export function parseConjunction(claim) {
  const text = proposition(claim);
  // Existing complete grammars bind local "it/its" references and compound
  // fields to one subject. Preserve those checks rather than splitting them.
  if (supportedAtomic(text)) return null;
  const candidates = [];
  // Each side must independently parse as a complete supported assertion.
  // Never strip an unsupported tail, an OR, a conditional or global negation.
  // A maximum of two checks bounds upstream work and answer length.
  for (const match of text.matchAll(/;\s+|\.\s+|,?\s+and\s+/gi)) {
    const clauses = [text.slice(0, match.index), text.slice(match.index + match[0].length)];
    if (clauses.every(clause => clause && supportedAtomic(clause))) candidates.push(clauses);
  }
  return candidates.length === 1 ? candidates[0] : null;
}

function mythologyRole(text) {
  // This equivalence maps descriptions, never a planet to an invented fact.
  return /^(?:king of (?:the )?(?:ancient )?Roman gods|king of the gods in Roman mythology|(?:chief deity|king of the gods) of ancient Roman religion)$/i.test(text)
    ? 'chief deity of ancient Roman religion' : null;
}

function nasaParagraphs(html, subject, plain, moons = false) {
  const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  const titles = moons ? [subject + ' moons', subject + ' moons: facts'] : [subject, subject + ' facts'];
  if (!h1 || !titles.includes(norm(plain(h1[1])))) throw new Error('NASA article identity does not match the requested subject and topic.');
  const main = /<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(html);
  if (!main) throw new Error('NASA article has no bounded main element.');
  const paragraphs = [...main[1].matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
    .map(m => normalize(plain(m[1]))).filter(p => p.length >= 16 && p.length <= 5000);
  if (paragraphs.length > 500) throw new Error('NASA article exceeds the paragraph bound.');
  return paragraphs.flatMap(sentences);
}

export function sourceFields(quotes, subject) {
  const fields = {}, conflicts = new Set();
  const add = (field, value, quote) => {
    if (field in fields && fields[field].value !== value) conflicts.add(field);
    // Retain the first complete citation, including any explicit as-of date,
    // instead of overwriting it with a later abbreviated repetition.
    else if (!(field in fields)) fields[field] = {value, quote};
  };
  for (let index = 0; index < quotes.length; index++) {
    let quote = quotes[index];
    const text = norm(quote);
    const previous = quotes[index - 1];
    // Exact article-identified counts; "at least" and hypothetical/unnamed
    // moonlets are not exact known-moon assertions.
    const catalog = new RegExp(`^there are (?:currently )?(${COUNTS}) known moons of the planet ${subject}(?:[., ]|$)`).exec(text);
    if (catalog) add('moon_count', countNumber(catalog[1]), quote);
    // Explicit zero is source evidence, not an inference from an absent count.
    // Recognize it before the general negation guard, without weakening that guard.
    if (new RegExp(`^${subject} (?:has no (?:moons|natural satellites)(?:[., ]|$)|does(?: not|n't) have (?:any )?moons(?:[.,]|$)|is one of only two planets in ${SYSTEM} that doesn't have a moon(?:[.,]|$))`).test(text))
      add('moon_count', 0, quote);
    const smallCount = new RegExp(`^${subject} has (${COUNTS}) small moons(?:[.,]|$)`).exec(text);
    if (smallCount) {add('moon_count', countNumber(smallCount[1]), quote); add('small_moons', true, quote);}
    const satellites = new RegExp(`^${subject} has (${COUNTS}) natural satellites(?: that are small and irregular in shape)?(?:[.,:]|$)`).exec(text);
    if (satellites) {
      add('moon_count', countNumber(satellites[1]), quote);
      if (/natural satellites that are small and irregular in shape/.test(text)) add('small_moons', true, quote);
    }
    const single = new RegExp(`^${subject} (?:is the only planet in ${SYSTEM} with only (${COUNTS}) moon(?:[.,]|$)|is orbited by (${COUNTS}) permanent natural satellite(?:[.,]|$))`).exec(text);
    if (single) add('moon_count', countNumber(single[1] || single[2]), quote);
    const sameSubject = previous && new RegExp(`^${subject} is\\b`, 'i').test(previous);
    // This explicitly scoped temperature sentence in the identified article
    // states the superlative itself; temperature numbers alone cannot imply it.
    if (new RegExp(`^${subject} is\\b`, 'i').test(quotes[0] || '') &&
        /^at the mean surface level, the atmosphere reaches a temperature of .+, making it the hottest planet in the solar system/.test(text)) {
      add('hottest_planet', true, quote);
    }
    // Only an immediately adjacent explicitly identified subject can resolve It.
    // Retain both sentences as the actual evidence, not a reconstructed quotation.
    const resolved = sameSubject && /^it(?: is| was| has|'s)\b/.test(text);
    const named = new RegExp(`^${subject}(?: is| has|, being|'s)\\b`).test(text);
    if (!named && !resolved) continue;
    if (/\b(?:not|never|formerly|once|thought|believed|claimed|alleged)\b/.test(text)) continue;
    if (resolved) quote = previous + ' ' + quote;
    const orbit = new RegExp(`^${subject} is the (${ORD})(?: planet from the sun| and (?:most distant|farthest(?: known)?) planet (?:in ${SYSTEM}|orbiting the sun))`).exec(text);
    if (orbit) add('orbit', ordinal(orbit[1]), quote);
    if (new RegExp(`^${subject} is the smallest planet in ${SYSTEM}`).test(text) ||
        new RegExp(`^${subject} is the (${ORD}) planet from the sun and the smallest in the solar system`).test(text)) add('smallest', true, quote);
    if (new RegExp(`^${subject} is the smallest planet in ${SYSTEM} and (?:the )?(?:nearest|closest) to the sun`).test(text) || orbit?.[1] === 'first') add('nearest', true, quote);
    if (orbit && /\b(?:most distant|farthest(?: known)?) planet (?:in (?:our|the) solar system|orbiting the sun)\b/.test(text)) add('farthest', true, quote);
    const rank = new RegExp(`(?:^${subject} is the |^${subject} is the (${ORD}) planet from the sun,? and (?:is )?the )(${ORD})[- ]largest planet in ${SYSTEM}`).exec(text);
    if (rank) add('size_rank', ordinal(rank[2]), quote);
    // Diameter and mass are distinct dimensions; never infer one from the other.
    const diameter = new RegExp(`^${subject} (?:has the |is the (${ORD}) planet from the sun,? and (?:it )?has the )(${ORD})[- ]largest diameter(?: of planets in ${SYSTEM}|(?: and (${ORD})[- ]largest mass)? among the solar system's planets)`).exec(text);
    if (diameter) {
      add('diameter_rank', ordinal(diameter[2]), quote);
      if (diameter[3]) add('mass_rank', ordinal(diameter[3]), quote);
    }
    const subjectPrefix = resolved ? "it(?:'s| is)" : subject + ' is';
    if (new RegExp(`^${subjectPrefix} the largest planet in ${SYSTEM}`).test(text) ||
        new RegExp(`^${subject} is the (${ORD}) planet from the sun,? and the largest in the solar system`).test(text) ||
        new RegExp(`^${subject}, being the (?:biggest|largest) planet,`).test(text)) add('size_rank', 1, quote);
    const origin = new RegExp(`^${subject}, being the (?:biggest|largest) planet, gets its name from the (.+)\\.$`).exec(text);
    if (origin && mythologyRole(origin[1])) add('name_origin_role', mythologyRole(origin[1]), quote);
    const namedFor = /^(?:it was named after|[a-z]+ is named (?:after|for)) [a-z]+, the (.+)\.$/.exec(text);
    if (namedFor && mythologyRole(namedFor[1])) add('name_origin_role', mythologyRole(namedFor[1]), quote);
    if (new RegExp(`^${subject} is the hottest planet in ${SYSTEM}(?:,|\\.)`).test(text)) add('hottest_planet', true, quote);
    // The enclosing extract has exact article identity. A sentence still needs
    // an explicit planet name; arbitrary numbers elsewhere cannot be moon counts.
    const count = new RegExp(`^${subject}(?: has (${COUNTS}) (?:(?:known|officially recognized) )?moons(?:[., ]|$)|'s ([0-9]{1,4}) natural satellites\\b)`).exec(text);
    if (count) add('moon_count', countNumber(count[1] || count[2]), quote);
    const orbiting = new RegExp(`^(?:at least )?([0-9]{1,4}) moons orbit the planet`).exec(text);
    // 'At least' is a lower bound and must never be compared as an exact count.
    if (resolved && orbiting && !text.startsWith('at least')) add('moon_count', Number(orbiting[1]), quote);
  }
  for (const field of conflicts) delete fields[field];
  return fields;
}

function relevant(quotes, claim) {
  const stop = new Set(['this', 'that', 'with', 'from', 'have', 'been', 'were', 'they', 'their', 'what', 'which', 'true', 'claim', 'fact', 'check']);
  const tokens = new Set((norm(claim).match(/[\p{L}\p{N}]+/gu) || []).filter(t => t.length > 3 && !stop.has(t)));
  const scored = quotes.map((quote, index) => ({quote, index,
    score: [...new Set(norm(quote).match(/[\p{L}\p{N}]+/gu) || [])].filter(t => tokens.has(t)).length}));
  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.filter(s => s.score >= 1).slice(0, 2).map(s => s.quote);
}

async function source(url, kind, limit, signal, read) {
  const hit = CACHE.get(url);
  if (hit && Date.now() - hit.at < 300000) return hit.record;
  if (INFLIGHT.has(url)) return INFLIGHT.get(url);
  const promise = read(url, kind, limit, signal);
  INFLIGHT.set(url, promise);
  try {
    const record = await promise;
    if (CACHE.size >= 64) CACHE.delete(CACHE.keys().next().value);
    CACHE.set(url, {at: Date.now(), record});
    return record;
  } finally {INFLIGHT.delete(url);}
}

function evidence(record, publisher, quote, licence, extra = {}) {
  return {source: publisher, url: record.url, quote, source_sha256: record.sha256,
    retrieved_at: record.fetched_at, licence, ...extra};
}

function result(claim, verdict, reasoning, items = [], extra = {}) {
  const sources = [...new Set(items.map(e => e.article_url || e.url))];
  // The immutable legacy YAML reads summary as both label and explanation.
  // Keep real citations in that field as well as in the canonical sources list.
  const summary = `${verdict}. ${reasoning}${sources.length ? ` Sources: ${sources.join('; ')}.` : ''}`;
  return {verdict, reasoning, sources, summary, answer: summary,
    intent: 'FACT_CHECK_GENERAL', claim, evidence: items, as_of: new Date().toISOString(), retrieval_version: 'source-grounded-v18-complete-conjunctions',
    assessment_method: 'Deterministic source retrieval and complete-assertion parsing; no model-generated facts, labels or confidence.',
    scope: 'Explicit corroborated publication metadata, dated Nobel awards, Nobel-linked person birth/death periods, completed age at death and exact-date historical life/age with a closed lifespan, chemical-element identity/symbol/atomic-number assertions and supported planetary-order/size/naming/temperature/moon-count grammars; up to two complete supported assertions joined conjunctively. Other claims receive attributed context, not a lexical truth verdict.', ...extra};
}

function describe(field, value) {
  const label = {orbit: 'orbital order from the Sun', size_rank: 'planetary size rank',
    diameter_rank: 'planetary diameter rank', mass_rank: 'planetary mass rank',
    smallest: 'smallest planet', nearest: 'nearest planet to the Sun', farthest: 'most distant known planet',
    name_origin_role: 'naming origin', hottest_planet: 'hottest planet', moon_count: 'known moon count', small_moons: 'small moons'}[field];
  return `${label}: ${value === true ? 'yes' : value}`;
}

function settlingQuotation(quote, fields) {
  // Keep unrequested numerical temperatures and closest-neighbour claims out
  // of the answer. The full source sentence remains an attributed quotation
  // in evidence; these are literal source clauses, never synthesized quotes.
  if (fields.length === 1 && fields[0] === 'orbit') {
    return new RegExp(`^[a-z]+ is the (${ORD}) planet from the Sun`, 'i').exec(quote)?.[0] || quote;
  }
  if (fields.length === 1 && fields[0] === 'hottest_planet') {
    return /^[a-z]+ is the hottest planet in (?:our|the) solar system/i.exec(quote)?.[0] || quote;
  }
  return quote;
}

export async function factEvidence(claim, readers, component = false) {
  const {verify, metadataSentence, doi, document, read, plain} = readers;
  if (!claim.trim()) return result(claim, 'Unverified', 'No claim was supplied to check.');
  if (claim.length > 8000) return result(claim, 'Unverified', 'The 8000-character input limit was exceeded; no source check was performed.');
  const input = proposition(claim);
  const metadataInput = normalize(claim).replace(/^(?:is it true that\s+|(?:please\s+)?fact[- ]check(?: the claim)?\s*:\s*)/i, '');
  if (metadataInput.startsWith('{')) {
    try {
      // JSON.parse discards earlier duplicate keys. Validate the complete raw
      // claim before delegation, including equivalent escaped field names.
      JSON.parse(metadataInput);
      if (hasDuplicateObjectKeys(metadataInput)) return result(claim, 'Unverified',
        'The supplied JSON repeats an object field, so it does not define one unambiguous complete claim. No field was silently discarded and no source check was made. Supply each field once.', [],
        {input_issue: 'duplicate_json_fields', corroboration: 'not_checked_ambiguous_input'});
    } catch {
      return result(claim, 'Unverified', 'The supplied JSON is malformed; no source check was made.', [],
        {input_issue: 'malformed_json', corroboration: 'not_checked_malformed_input'});
    }
  }
  if (metadataSentence(metadataInput) || doi(metadataInput) || document(metadataInput) || metadataInput.startsWith('{')) {
    const checked = await verify(metadataInput);
    const verdict = checked.verdict === 'Verified' ? 'True' : checked.verdict === 'False' ? 'False' : 'Unverified';
    return result(claim, verdict, checked.summary.replace(/^(?:Verified|False|Inconclusive)\.\s*/, ''), checked.evidence,
      {scope: checked.scope, corroboration: checked.corroboration, corroboration_basis: checked.corroboration_basis,
         metadata: checked.metadata, field_matches: checked.field_matches});
  }
  const conjunction = !component && parseConjunction(claim);
  if (conjunction) {
    const checks = [];
    // Sequential source requests; each component keeps its own full identity,
    // agreement, edition/calendar and negation validation.
    for (const clause of conjunction) checks.push(await factEvidence(clause, readers, true));
    const settled = checks.every(check => ['True', 'False'].includes(check.verdict));
    const verdict = !settled ? 'Unverified' : checks.every(check => check.verdict === 'True') ? 'True' : 'False';
    const reasoning = checks.map((check, index) => `Assertion ${index + 1} (${check.verdict}): ${check.reasoning}`).join(' ') +
      (settled ? ' Both complete assertions were checked; the conjunction is true only if both are true.'
        : ' At least one complete assertion remains unresolved; the conjunction is not verified.');
    return result(claim, verdict, reasoning, checks.flatMap(check => check.evidence), {
      scope: 'One conjunction of two independently complete supported source-backed assertions. Every clause is checked; unsupported tails, alternatives, conditionals and ambiguous divisions are not discarded.',
      corroboration: settled ? 'all_complete_components_source_settled' : 'not_established_for_entire_claim',
      component_checks: checks.map(check => ({claim: check.claim, verdict: check.verdict, reasoning: check.reasoning,
        sources: check.sources, corroboration: check.corroboration, field_comparisons: check.field_comparisons,
        temporal_assessment: check.temporal_assessment})),
      retrieval_errors: checks.flatMap(check => check.retrieval_errors || []),
    });
  }
  const temporal = parseTemporalBiography(claim);
  if (temporal) {
    const checked = await temporalBiographyEvidence(temporal, {source, read, signal: AbortSignal.timeout(10000)});
    return result(claim, checked.verdict, checked.reasoning, checked.items, checked.extra);
  }
  const biography = parseBiographyAssertion(claim);
  if (biography) {
    const checked = await biographyEvidence(biography, {source, read, signal: AbortSignal.timeout(10000)});
    return result(claim, checked.verdict, checked.reasoning, checked.items, checked.extra);
  }
  const nobel = parseNobelAssertion(claim);
  if (nobel) {
    const checked = await nobelEvidence(nobel, {source, read, signal: AbortSignal.timeout(10000)});
    return result(claim, checked.verdict, checked.reasoning, checked.items, checked.extra);
  }
  const chemistry = parseChemicalAssertion(claim);
  if (chemistry) {
    const checked = await chemicalEvidence(chemistry, {source, read, plain, evidence, wikiLicence: WIKI_LICENCE, signal: AbortSignal.timeout(10000)});
    return result(claim, checked.verdict, checked.reasoning, checked.items, checked.extra);
  }
  const assertion = parseAssertion(claim);
  const safe = assertion && (!assertion.negated || Object.keys(assertion.fields).length === 1) ? assertion : null;
  const moonTopic = safe && Object.keys(safe.fields).length === 1 && 'moon_count' in safe.fields && MOON_PATHS[safe.subject];
  const leading = /^([a-z]+)(?=\s|[,—–.]|$)/i.exec(input)?.[1].toLowerCase();
  const temperature = temperatureAssertion(input);
  const planet = safe?.subject || temperature?.subject || (PLANETS.includes(leading) ? leading : null);
  const subject = planet || (/^(.{1,100}?)\s+(?:is|are|was|were|has|have|does|do|can|will)\b/i.exec(input)?.[1].trim() || '');
  const signal = AbortSignal.timeout(10000), items = [], errors = [];
  let primaryQuotes = [], wikiQuotes = [], primary, wiki, article, moonRecord, moonQuotes = [], sourceSelection;
  if (planet) {
    try {
      const path = ['venus', 'jupiter', 'neptune'].includes(planet) ? `${planet}-facts` : 'facts';
      primary = await source(`https://science.nasa.gov/${planet}/${path}/`, 'html', 1048576, signal, read);
      primaryQuotes = nasaParagraphs(primary.raw, planet, plain);
    } catch (error) { primary = null; errors.push({source: 'NASA Science', error: String(error.message).slice(0, 160)}); }
  }
  try {
    let titles = planet ? [moonTopic ? 'Moons_of_' + planet[0].toUpperCase() + planet.slice(1) : planet === 'mercury' ? 'Mercury_(planet)' : planet[0].toUpperCase() + planet.slice(1)] : [];
    if (!titles.length && subject) {
      const url = new URL('https://en.wikipedia.org/w/api.php');
      for (const [key, value] of Object.entries({action: 'query', list: 'search', srsearch: subject, srnamespace: '0', srlimit: '2', format: 'json'})) url.searchParams.set(key, value);
      const search = await source(url.toString(), 'json', 65536, signal, read);
      const data = JSON.parse(search.raw);
      if (!Array.isArray(data.query?.search) || data.query.search.length > 2) throw new Error('Malformed Wikipedia search response.');
      titles = data.query.search.map(s => s.title).filter(t => typeof t === 'string' && t.length <= 200);
    }
    for (const title of titles) {
      let record, data, quotes;
      // One bounded revision-tagged lead covers planetary statements without a
      // second summary request. This is public source text, not evaluation data.
      if (planet) {
        const displayTitle = title.replaceAll('_', ' ');
        const url = new URL('https://en.wikipedia.org/w/api.php');
        for (const [k, v] of Object.entries({action: 'query', prop: 'extracts|revisions', titles: displayTitle,
          exintro: '1', explaintext: '1', rvprop: 'ids', format: 'json', formatversion: '2'})) url.searchParams.set(k, v);
        record = await source(url.toString(), 'json', 131072, signal, read);
        const pages = JSON.parse(record.raw).query?.pages;
        if (!Array.isArray(pages) || pages.length !== 1 || pages[0].title !== displayTitle || !Number.isSafeInteger(pages[0].pageid) ||
            typeof pages[0].extract !== 'string' || !Number.isSafeInteger(pages[0].revisions?.[0]?.revid) || pages[0].missing)
          throw new Error('Wikipedia did not supply one exact article identity and revision.');
        data = {title, revision: pages[0].revisions[0].revid};
        quotes = sentences(pages[0].extract);
        article = {article_url: 'https://en.wikipedia.org/wiki/' + encodeURIComponent(title), title, revision: data.revision};
      } else {
        record = await source('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title), 'json', 131072, signal, read);
        data = JSON.parse(record.raw);
        if (data.type !== 'standard' || !Number.isSafeInteger(data.pageid) || typeof data.extract !== 'string' || data.title !== title.replaceAll('_', ' '))
          throw new Error('Unambiguous exact Wikipedia article identity was not supplied.');
        const link = new URL(data.content_urls?.desktop?.page || '');
        if (link.protocol !== 'https:' || link.hostname !== 'en.wikipedia.org' || !link.pathname.startsWith('/wiki/')) throw new Error('Invalid Wikipedia article link.');
        quotes = sentences(data.extract);
        article = {article_url: link.toString(), title: data.title, revision: data.revision};
      }
      if (planet) {wiki = record; wikiQuotes = quotes;}
      else for (const quote of relevant(quotes, claim)) items.push(evidence(record, 'Wikipedia contributors', quote, WIKI_LICENCE, {...article, role: 'context_only'}));
    }
  } catch (error) { wiki = null; errors.push({source: 'Wikipedia', error: String(error.message).slice(0, 160)}); }
  if (moonTopic) {
    try {
      moonRecord = await source(`https://science.nasa.gov/${planet}/${MOON_PATHS[planet]}/`, 'html', 1048576, signal, read);
      moonQuotes = nasaParagraphs(moonRecord.raw, planet, plain, true);
    } catch (error) {moonRecord = null; errors.push({source: 'NASA Science dedicated moon page', error: String(error.message).slice(0, 160)});}
  }
  let comparedPrimary = primary, comparedQuotes = primaryQuotes;
  if (moonTopic && moonRecord) {
    const general = sourceFields(primaryQuotes, planet).moon_count;
    const dedicated = sourceFields(moonQuotes, planet).moon_count;
    const dated = dedicated && /\bas of ([A-Za-z]+) (20[0-9]{2})\b/i.exec(dedicated.quote);
    const date = dated && Date.parse(`${dated[1]} 1, ${dated[2]} 00:00:00 GMT`);
    const currentDated = dated && Number.isFinite(date) && date <= Date.now();
    const conflict = general && dedicated && general.value !== dedicated.value;
    // Use a dedicated known/recognized tally consistently. Resolve a conflict
    // with the general page only when the specialist count is explicitly dated
    // and not in the future. Disclose and quote both records.
    const selectable = dedicated && (!dated || currentDated) && (!conflict || currentDated);
    sourceSelection = {policy: 'Dedicated known/officially-recognized moon tally corroborated by the exact moon article. A conflicting general tally requires an explicit non-future specialist date.',
      general_count: general?.value, dedicated_count: dedicated?.value,
      specialist_as_of: currentDated ? dated[1] + ' ' + dated[2] : undefined,
      general_page_disagrees: Boolean(conflict), dedicated_selected: Boolean(selectable)};
    if (selectable) {comparedPrimary = moonRecord; comparedQuotes = moonQuotes;}
    if (conflict) items.push(evidence(primary, 'NASA Science', general.quote, NASA_LICENCE, {role: 'conflicting_general_page_count'}));
  }
  if (safe && comparedPrimary && wiki && (!moonTopic || sourceSelection?.dedicated_selected)) {
    const a = sourceFields(comparedQuotes, planet), b = sourceFields(wikiQuotes, planet);
    const comparisons = Object.entries(safe.fields).map(([field, value]) => ({field, claimed: value, primary: a[field], secondary: b[field]}));
    if (comparisons.every(c => c.primary && c.secondary && c.primary.value === c.secondary.value)) {
      const matches = comparisons.every(c => c.claimed === c.primary.value);
      const verdict = (safe.negated ? !matches : matches) ? 'True' : 'False';
      for (const quote of new Set(comparisons.map(c => c.primary.quote))) items.push(evidence(comparedPrimary, 'NASA Science', quote, NASA_LICENCE, {role: 'supports_compared_fields'}));
      for (const quote of new Set(comparisons.map(c => c.secondary.quote))) items.push(evidence(wiki, 'Wikipedia contributors', quote, WIKI_LICENCE, {...article, role: 'supports_compared_fields'}));
      const sourceValues = comparisons.map(c => describe(c.field, c.primary.value)).join('; ');
      const direct = [...new Set(comparisons.map(c => settlingQuotation(c.primary.quote, comparisons.map(c => c.field))))].join(' ');
      const reasoning = `NASA Science${moonTopic ? "'s dedicated moon page" : ''} states: “${direct}” Wikipedia corroborates ${sourceValues}.` +
        (moonTopic ? ' This is the known/officially recognized tally, not a count of every possible moonlet.' : '') +
        (sourceSelection?.general_page_disagrees ? ` The general NASA facts page gives ${sourceSelection.general_count}; this answer uses the dedicated page's explicitly dated ${sourceSelection.specialist_as_of} tally and retains the conflicting quotation.` : '') +
        (verdict === 'False' ? ` These values contradict the complete assertion${safe.negated ? ', including its negation' : ''}.` : '');
      return result(claim, verdict, reasoning, items, {corroboration: 'agrees_on_all_compared_fields',
         field_comparisons: comparisons.map(c => ({field: c.field, claimed: c.claimed, source_value: c.primary.value})),
         ...(sourceSelection ? {source_selection: sourceSelection} : {}), retrieval_errors: errors});
    }
  }
  const primaryMatch = primaryQuotes.find(q => norm(q).replace(/\.$/, '') === norm(input));
  if (primary) for (const quote of primaryMatch ? [primaryMatch] : relevant(primaryQuotes, claim)) items.push(evidence(primary, 'NASA Science', quote, NASA_LICENCE,
    {role: primaryMatch ? 'complete_primary_sentence' : 'context_only'}));
  if (wiki) for (const quote of relevant(wikiQuotes, claim)) items.push(evidence(wiki, 'Wikipedia contributors', quote, WIKI_LICENCE, {...article, role: 'context_only'}));
  if (moonRecord) for (const quote of relevant(moonQuotes, claim)) items.push(evidence(moonRecord, 'NASA Science', quote, NASA_LICENCE, {role: 'context_only'}));
  const comparisons = safe && primary && wiki ? Object.entries(safe.fields).map(([field, claimed]) => ({field, claimed,
    primary: sourceFields(primaryQuotes, planet)[field]?.value,
    secondary: sourceFields(wikiQuotes, planet)[field]?.value})) : [];
  const disagreement = comparisons.filter(c => c.primary !== undefined && c.secondary !== undefined && c.primary !== c.secondary);
  const unitIssues = temperature && primaryMatch ? temperature.issues : [];
  const reason = unitIssues.length ? `NASA publishes the statement, but its paired temperature units are internally inconsistent: ${unitIssues.map(x => `${x.celsius} degrees Celsius converts to ${x.converted_fahrenheit} degrees Fahrenheit, not the stated ${x.fahrenheit}`).join('; ')}. The quotation is preserved as published; the entire claim remains Unverified.`
    : disagreement.length ? `The sources disagree for ${planet}: ${disagreement.map(c => `${describe(c.field, c.primary)} in NASA Science versus ${c.secondary} in Wikipedia`).join('; ')}. The claim remains unresolved; neither source was silently preferred.`
    : primaryMatch ? 'NASA publishes the complete statement, but independent agreement on the entire claim was not established by the supported parser.'
    : items.length ? 'The cited sources provide context, but this source reader did not settle the entire claim. Similar wording is not verification.'
      : 'No usable source evidence was retrieved for a supported assertion. Missing coverage or retrieval failure does not establish falsity.';
  return result(claim, 'Unverified', reason, items, {primary_sentence_match: Boolean(primaryMatch),
    corroboration: disagreement.length ? 'source_disagreement' : 'not_established_for_entire_claim',
     unresolved_field_comparisons: comparisons, source_unit_discrepancies: unitIssues,
     ...(sourceSelection ? {source_selection: sourceSelection} : {}), retrieval_errors: errors});
}

export function temperatureAssertion(text) {
  // Parse only this complete dimensional statement. No inferred temperature
  // verdict or equivalence between surface and atmospheric measurements.
  const m = new RegExp(`^The temperature on (${NAMES}) can be as high as (-?[0-9]+) degrees Fahrenheit \\((-?[0-9]+) degrees Celsius\\) or as low as about (-?[0-9]+) degrees Fahrenheit \\((-?[0-9]+) degrees Celsius\\)$`, 'i').exec(text);
  if (!m) return null;
  const pairs = [{fahrenheit: Number(m[2]), celsius: Number(m[3])}, {fahrenheit: Number(m[4]), celsius: Number(m[5])}];
  const issues = pairs.map(p => ({...p, converted_fahrenheit: Math.round((p.celsius * 9 / 5 + 32) * 10) / 10}))
    .filter(p => Math.abs(p.converted_fahrenheit - p.fahrenheit) > 2);
  return {subject: m[1].toLowerCase(), pairs, issues};
}
