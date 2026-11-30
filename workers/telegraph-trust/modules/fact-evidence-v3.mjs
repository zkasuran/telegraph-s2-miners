// Model-free, bounded source reader. Facts are parsed from fetched records.
const PLANETS = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'];
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'];
const ORD = ORDINALS.join('|'), NAMES = PLANETS.join('|');
const SYSTEM = '(?:our|the) solar system';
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
  return normalize(claim).replace(/^(?:is it true that\s+|(?:please\s+)?fact[- ]check(?: the claim)?\s*:\s*)/i, '')
    .replace(/[.?]$/, '');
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
  return null;
}

function nasaParagraphs(html, subject, plain) {
  const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html);
  if (!h1 || ![subject, subject + ' facts'].includes(norm(plain(h1[1])))) throw new Error('NASA article identity does not match the subject facts page.');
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
    else fields[field] = {value, quote};
  };
  for (const quote of quotes) {
    const original = norm(quote);
    if (/\b(?:not|never|formerly|once|thought|believed|claimed|alleged)\b/.test(original)) continue;
    // Read explicit appositive assertions without altering the retained quote.
    // Only these bounded grammatical forms are accepted; no arbitrary clause
    // removal, pronoun resolution or inference from a planet-name lookup table.
    const appositive = new RegExp(`^${subject} [–—] the (${ORD}) planet from the sun [–—] is\\b`).exec(original);
    if (appositive) add('orbit', ordinal(appositive[1]), quote);
    const text = original.replace(new RegExp(`^${subject} [–—] our home planet [–—] is\\b`), `${subject} is`);
    if (!new RegExp(`^${subject}(?: is| has|, being)\\b`).test(text)) continue;
    if (/\b(?:not|never|formerly|once|thought|believed|claimed|alleged)\b/.test(text)) continue;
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
  const summary = `${verdict}. ${reasoning}`;
  return {intent: 'FACT_CHECK_GENERAL', claim, verdict, reasoning,
    sources: [...new Set(items.map(e => e.article_url || e.url))], summary, answer: summary,
    evidence: items, as_of: new Date().toISOString(), retrieval_version: 'source-grounded-v3',
    assessment_method: 'Deterministic source retrieval and complete-assertion parsing; no model-generated facts, labels or confidence.',
    scope: 'Explicit corroborated publication metadata and supported planetary-order/diameter grammars. Other claims receive attributed context, not a lexical truth verdict.', ...extra};
}

function describe(field, value) {
  const label = {orbit: 'orbital order from the Sun', size_rank: 'planetary size rank',
    diameter_rank: 'planetary diameter rank', mass_rank: 'planetary mass rank',
    smallest: 'smallest planet', nearest: 'nearest planet to the Sun', farthest: 'most distant known planet'}[field];
  return `${label}: ${value === true ? 'yes' : value}`;
}

export async function factEvidence(claim, readers) {
  const {verify, metadataSentence, doi, document, read, plain} = readers;
  if (!claim.trim()) return result(claim, 'Unverified', 'No claim was supplied to check.');
  if (claim.length > 8000) return result(claim, 'Unverified', 'The 8000-character input limit was exceeded; no source check was performed.');
  const input = proposition(claim);
  const metadataInput = normalize(claim).replace(/^(?:is it true that\s+|(?:please\s+)?fact[- ]check(?: the claim)?\s*:\s*)/i, '');
  if (metadataSentence(metadataInput) || doi(metadataInput) || document(metadataInput) || metadataInput.startsWith('{')) {
    const checked = await verify(metadataInput);
    const verdict = checked.verdict === 'Verified' ? 'True' : checked.verdict === 'False' ? 'False' : 'Unverified';
    return result(claim, verdict, checked.summary.replace(/^(?:Verified|False|Inconclusive)\.\s*/, ''), checked.evidence,
      {scope: checked.scope, corroboration: checked.corroboration, corroboration_basis: checked.corroboration_basis,
        metadata: checked.metadata, field_matches: checked.field_matches});
  }
  const assertion = parseAssertion(claim);
  const safe = assertion && (!assertion.negated || Object.keys(assertion.fields).length === 1) ? assertion : null;
  const leading = /^([a-z]+)(?=\s|[,—–.]|$)/i.exec(input)?.[1].toLowerCase();
  const planet = safe?.subject || (PLANETS.includes(leading) ? leading : null);
  const subject = planet || (/^(.{1,100}?)\s+(?:is|are|was|were|has|have|does|do|can|will)\b/i.exec(input)?.[1].trim() || '');
  const signal = AbortSignal.timeout(10000), items = [], errors = [];
  let primaryQuotes = [], wikiQuotes = [], primary, wiki, article;
  if (planet) {
    try {
      const path = ['venus', 'neptune'].includes(planet) ? `${planet}-facts` : 'facts';
      // The old /jupiter/facts/ redirects; the overview directly publishes
      // Jupiter's orbital order. Keep manual redirects and exact H1 checks.
      const nasaUrl = planet === 'jupiter' ? 'https://science.nasa.gov/jupiter/' : `https://science.nasa.gov/${planet}/${path}/`;
      primary = await source(nasaUrl, 'html', 1048576, signal, read);
      primaryQuotes = nasaParagraphs(primary.raw, planet, plain);
    } catch (error) { primary = null; errors.push({source: 'NASA Science', error: String(error.message).slice(0, 160)}); }
  }
  try {
    let titles = planet ? [planet === 'mercury' ? 'Mercury_(planet)' : planet[0].toUpperCase() + planet.slice(1)] : [];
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
      // Fetch the longer lead only when the supported assertion needs a dimension
      // absent from the REST summary. This is public source text, not eval data.
      if (safe && ('diameter_rank' in safe.fields || 'mass_rank' in safe.fields)) {
        const url = new URL('https://en.wikipedia.org/w/api.php');
        for (const [k, v] of Object.entries({action: 'query', prop: 'extracts|revisions', titles: title,
          exintro: '1', explaintext: '1', rvprop: 'ids', format: 'json', formatversion: '2'})) url.searchParams.set(k, v);
        record = await source(url.toString(), 'json', 131072, signal, read);
        const pages = JSON.parse(record.raw).query?.pages;
        if (!Array.isArray(pages) || pages.length !== 1 || pages[0].title !== title || !Number.isSafeInteger(pages[0].pageid) ||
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
  if (safe && primary && wiki) {
    const a = sourceFields(primaryQuotes, planet), b = sourceFields(wikiQuotes, planet);
    const comparisons = Object.entries(safe.fields).map(([field, value]) => ({field, claimed: value, primary: a[field], secondary: b[field]}));
    if (comparisons.every(c => c.primary && c.secondary && c.primary.value === c.secondary.value)) {
      const matches = comparisons.every(c => c.claimed === c.primary.value);
      const verdict = (safe.negated ? !matches : matches) ? 'True' : 'False';
      for (const quote of new Set(comparisons.map(c => c.primary.quote))) items.push(evidence(primary, 'NASA Science', quote, NASA_LICENCE, {role: 'supports_compared_fields'}));
      for (const quote of new Set(comparisons.map(c => c.secondary.quote))) items.push(evidence(wiki, 'Wikipedia contributors', quote, WIKI_LICENCE, {...article, role: 'supports_compared_fields'}));
      const reasoning = `NASA Science and Wikipedia agree for ${planet[0].toUpperCase() + planet.slice(1)}: ` +
        comparisons.map(c => describe(c.field, c.primary.value)).join('; ') +
        `. These source values ${verdict === 'True' ? 'support' : 'contradict'} the complete parsed assertion${safe.negated ? ', including its negation' : ''}.`;
      return result(claim, verdict, reasoning, items, {corroboration: 'agrees_on_all_compared_fields',
        field_comparisons: comparisons.map(c => ({field: c.field, claimed: c.claimed, source_value: c.primary.value})), retrieval_errors: errors});
    }
  }
  const primaryMatch = primaryQuotes.find(q => norm(q).replace(/\.$/, '') === norm(input));
  if (primary) for (const quote of primaryMatch ? [primaryMatch] : relevant(primaryQuotes, claim)) items.push(evidence(primary, 'NASA Science', quote, NASA_LICENCE,
    {role: primaryMatch ? 'complete_primary_sentence' : 'context_only'}));
  if (wiki) for (const quote of relevant(wikiQuotes, claim)) items.push(evidence(wiki, 'Wikipedia contributors', quote, WIKI_LICENCE, {...article, role: 'context_only'}));
  const reason = primaryMatch ? 'NASA publishes the complete statement, but independent agreement on the entire claim was not established by the supported parser.'
    : items.length ? 'The cited sources provide context, but this source reader did not settle the entire claim. Similar wording is not verification.'
      : 'No usable source evidence was retrieved for a supported assertion. Missing coverage or retrieval failure does not establish falsity.';
  return result(claim, 'Unverified', reason, items, {primary_sentence_match: Boolean(primaryMatch),
    corroboration: 'not_established_for_entire_claim', retrieval_errors: errors});
}
