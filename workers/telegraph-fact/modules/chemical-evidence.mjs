// Chemistry facts are read from NIST and revision-tagged Wikipedia at runtime.
// No embedded element-to-answer table, model-generated facts, or truth labels.
const normalize = value => String(value).normalize('NFC').replace(/\s+/g, ' ').trim();
const NIST_ROOT = 'https://physics.nist.gov/PhysRefData/Handbook/';
// Source locations/spellings only. Their equivalence must also be stated by
// the fetched Wikipedia definition; these maps contain no factual answers.
const NIST_SPELLINGS = {aluminium: 'aluminum', caesium: 'cesium'};
const WIKI_TITLES = {Aluminum: 'Aluminium', Cesium: 'Caesium'};
const TTL = 300000;
const edgeCache = () => typeof caches === 'undefined' ? null : caches.default;
const recordKey = url => new Request('https://telegraph-fact.margyn.workers.dev/__chemistry-verified-record-v1?url=' + encodeURIComponent(url));

async function recordHash(raw) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw)))].map(x => x.toString(16).padStart(2, '0')).join('');
}

export async function cachedChemicalSource(url, kind, limit, signal, source, read) {
  try {
    const hit = await edgeCache()?.match(recordKey(url));
    if (hit) {
      const record = await hit.json(), elapsed = Date.now() - Date.parse(record.fetched_at);
      if (record.url === url && typeof record.raw === 'string' && new TextEncoder().encode(record.raw).length <= limit &&
          elapsed >= 0 && elapsed < TTL && /^[a-f0-9]{64}$/.test(record.sha256) && await recordHash(record.raw) === record.sha256) return record;
    }
  } catch {}
  return source(url, kind, limit, signal, read);
}

async function retainVerifiedChemistry(records) {
  // Cache API only. The original retrieval time bounds lifetime, including
  // cache hits; a read cannot turn old evidence into a refreshed observation.
  for (const record of records) try {
    const elapsed = Date.now() - Date.parse(record.fetched_at);
    if (elapsed >= 0 && elapsed < TTL && edgeCache()) await edgeCache().put(recordKey(record.url), new Response(JSON.stringify(record),
      {headers: {'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${Math.floor((TTL - elapsed) / 1000)}`}}));
  } catch {}
}
export const NIST_LICENCE = {
  name: 'NIST public information reuse policy', url: 'https://www.nist.gov/copyrights-disclaimers',
  attribution: 'NIST Physical Measurement Laboratory, Handbook of Basic Atomic Spectroscopic Data. No endorsement implied.',
  clause: 'With the exception of material marked as copyrighted, information presented on NIST sites are considered public information and may be distributed or copied. Use of appropriate byline/photo/image credits is requested.',
  limits: 'Only element identity, symbol and atomic number are used; no copyrighted spectroscopic compilation, atomic weights, isotope or line tables are reproduced.'
};

export function parseChemicalAssertion(claim) {
  let text = normalize(claim).replace(/^(?:is it true that\s+|(?:please\s+)?fact[- ]check(?: the (?:following )?claim)?\s*:\s*)/i, '');
  let m = /^Does ([a-z]{2,20}) have (.+)\?$/i.exec(text);
  if (m) text = `${m[1]} has ${m[2]}`;
  m = /^Is (the (?:atomic number|chemical symbol) (?:of|for) [a-z]{2,20}) (.+)\?$/i.exec(text);
  if (m) text = `${m[1]} is ${m[2]}`;
  m = /^Is ([a-z]{2,20}) (a chemical element(?: with .+)?)\?$/i.exec(text);
  if (m) text = `${m[1]} is ${m[2]}`;
  text = text.replace(/[.?]$/, '');
  // A complete element definition can state its identity before a semicolon
  // and refer back with "it"/"its". Bind that local reference to the same
  // explicit subject, compare all three fields, and accept no trailing clause.
  m = /^([a-z]{2,20}) is a chemical element; (?:it has (?:the )?(?:chemical )?symbol|its (?:chemical )?symbol is) ([a-z]{1,2}) and (?:its )?atomic number (?:is |of )?([0-9]{1,3})$/i.exec(text);
  if (m) return {subject: m[1], negated: false, fields: {chemical_element: true, symbol: m[2], atomic_number: Number(m[3])}};
  m = /^([a-z]{2,20}) (has|does not have|doesn't have) (?:an? )?atomic number (?:of )?([0-9]{1,3})$/i.exec(text);
  if (m) return {subject: m[1], negated: m[2].toLowerCase() !== 'has', fields: {atomic_number: Number(m[3])}};
  m = /^The atomic number of ([a-z]{2,20}) is (not )?([0-9]{1,3})$/i.exec(text);
  if (m) return {subject: m[1], negated: Boolean(m[2]), fields: {atomic_number: Number(m[3])}};
  m = /^The chemical symbol (?:for|of) ([a-z]{2,20}) is (not )?([a-z]{1,2})$/i.exec(text);
  if (m) return {subject: m[1], negated: Boolean(m[2]), fields: {symbol: m[3]}};
  m = /^([a-z]{2,20}) has (?:the )?(?:chemical )?symbol ([a-z]{1,2})(?: and (?:an? )?atomic number (?:of )?([0-9]{1,3}))?$/i.exec(text);
  if (m) return {subject: m[1], negated: false, fields: {symbol: m[2], ...(m[3] ? {atomic_number: Number(m[3])} : {})}};
  m = /^([a-z]{2,20}) is (not )?a chemical element(?: with (?:the )?(?:chemical )?symbol ([a-z]{1,2}) and (?:an? )?atomic number (?:of )?([0-9]{1,3}))?$/i.exec(text);
  if (m && !(m[2] && m[3])) return {subject: m[1], negated: Boolean(m[2]), fields: {chemical_element: true,
    ...(m[3] ? {symbol: m[3], atomic_number: Number(m[4])} : {})}};
  return null;
}

export function nistChemicalFields(html, subject, plain) {
  const title = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  const headings = [...html.matchAll(/<h3\b[^>]*>([\s\S]*?)<\/h3>/gi)].map(x => normalize(plain(x[1])));
  const identity = /^Atomic Data for ([A-Za-z]+)\s+\(([A-Z][a-z]?)\)$/.exec(headings[0] || '');
  const number = /^Atomic Number\s*=\s*([0-9]{1,3})$/.exec(headings[1] || '');
  const titleIdentity = title && /^Atomic Data for ([A-Za-z]+)\s+\(\s*([A-Z][a-z]?)\s*\)$/.exec(normalize(plain(title[1])));
  if (!identity || !number || identity[1].toLowerCase() !== subject.toLowerCase() ||
      !titleIdentity || titleIdentity[1] !== identity[1] || titleIdentity[2] !== identity[2] || Number(number[1]) < 1 || Number(number[1]) > 118)
    throw new Error('NIST did not supply matching element identity, symbol and atomic-number headings.');
  return {name: identity[1], symbol: identity[2], atomic_number: Number(number[1]), chemical_element: true,
    quotes: headings.slice(0, 2)};
}

function firstSentence(extract) {
  // Parenthetical source etymologies contain abbreviations such as "lit.".
  // Keep them literally, without treating their punctuation as sentence ends.
  const paragraph = extract.split('\n')[0];
  let depth = 0;
  for (let i = 0; i < Math.min(paragraph.length, 1600); i++) {
    if (paragraph[i] === '(') depth++;
    if (paragraph[i] === ')') depth--;
    if (depth < 0) throw new Error('Unbalanced source parenthesis.');
    if (paragraph[i] === '.' && depth === 0 && /\s|$/.test(paragraph[i + 1] || '')) return normalize(paragraph.slice(0, i + 1));
  }
  throw new Error('Wikipedia did not supply a bounded complete lead sentence.');
}

export function wikiChemicalFields(raw, name) {
  const pages = JSON.parse(raw).query?.pages;
  if (!Array.isArray(pages) || pages.length !== 1) throw new Error('Wikipedia did not return exactly one article.');
  const page = pages[0];
  const expected = name === 'Mercury' ? 'Mercury (element)' : WIKI_TITLES[name] || name;
  if (page.title !== expected || page.missing || !Number.isSafeInteger(page.pageid) ||
      !Number.isSafeInteger(page.revisions?.[0]?.revid) || typeof page.extract !== 'string')
    throw new Error('Wikipedia did not supply an exact chemistry article identity and revision.');
  const quote = firstSentence(page.extract);
  // Validate the actually published spelling equivalence, not a search hit or
  // an unchecked redirect. A changed/absent spelling statement abstains.
  const definition = name === 'Aluminum'
    ? /^Aluminium \(the Commonwealth and preferred IUPAC name\) or aluminum \(North American English\) is a chemical element(?:[;, ]|$)/.test(quote)
    : name === 'Cesium'
      ? /^Caesium \(IUPAC spelling; also spelled cesium in American English\) is a chemical element(?:[;, ]|$)/.test(quote)
      : new RegExp(`^${name}(?: \\([^()]*\\)|, also spelled (?:as )?[A-Za-z]{2,20},)? is a chemical element(?:[;, ]|$)`).test(quote);
  if (!definition || /\b(?:not|formerly|once|thought|believed|claimed|alleged)\b/i.test(quote))
    throw new Error('Wikipedia lead did not explicitly define the requested chemical element.');
  const symbols = [...quote.matchAll(/\b(?:has (?:the )?symbol|(?:its )?(?:chemical )?symbol is|with (?:the )?symbol) ([A-Z][a-z]?)(?=\s|[,.])/g)].map(m => m[1]);
  const numbers = [...quote.matchAll(/\batomic number (?:is |of )?([0-9]{1,3})(?=[ .;,])/g)].map(m => Number(m[1]));
  if (new Set(symbols).size !== 1 || new Set(numbers).size !== 1 || numbers[0] < 1 || numbers[0] > 118)
    throw new Error('Wikipedia lead lacks unambiguous symbol and atomic number.');
  return {symbol: symbols[0], atomic_number: numbers[0], chemical_element: true, quote,
    title: expected, revision: page.revisions[0].revid,
    article_url: 'https://en.wikipedia.org/wiki/' + encodeURIComponent(expected.replaceAll(' ', '_'))};
}

export async function chemicalEvidence(assertion, {source, read, plain, signal, evidence, wikiLicence}) {
  const items = [], errors = [];
  let primary, secondary, a, b;
  const nistSubject = NIST_SPELLINGS[assertion.subject.toLowerCase()] || assertion.subject.toLowerCase();
  try {
    primary = await cachedChemicalSource(NIST_ROOT + 'Tables/' + nistSubject + 'table1.htm', 'html', 131072, signal, source, read);
    a = nistChemicalFields(primary.raw, nistSubject, plain);
    for (const quote of a.quotes) items.push(evidence(primary, 'NIST Physical Measurement Laboratory', quote, NIST_LICENCE, {role: 'primary_element_fields'}));
  } catch (error) { errors.push({source: 'NIST', error: String(error.message).slice(0, 160)}); }
  // Do not discover arbitrary articles or infer identity from a search hit.
  if (a) {
    try {
      const title = a.name === 'Mercury' ? 'Mercury (element)' : WIKI_TITLES[a.name] || a.name;
      const url = new URL('https://en.wikipedia.org/w/api.php');
      for (const [key, value] of Object.entries({action: 'query', prop: 'extracts|revisions', titles: title,
          exintro: '1', explaintext: '1', rvprop: 'ids', format: 'json', formatversion: '2'})) url.searchParams.set(key, value);
      secondary = await cachedChemicalSource(url.toString(), 'json', 131072, signal, source, read);
      b = wikiChemicalFields(secondary.raw, a.name);
      items.push(evidence(secondary, 'Wikipedia contributors', b.quote, wikiLicence,
        {article_url: b.article_url, title: b.title, revision: b.revision, role: 'secondary_element_fields'}));
    } catch (error) { errors.push({source: 'Wikipedia', error: String(error.message).slice(0, 160)}); }
  }
  const comparisons = Object.entries(assertion.fields).map(([field, claimed]) => ({field, claimed, primary: a?.[field], secondary: b?.[field]}));
  const disagreement = comparisons.some(c => c.primary !== undefined && c.secondary !== undefined && c.primary !== c.secondary);
  const agrees = comparisons.every(c => c.primary !== undefined && c.secondary !== undefined && c.primary === c.secondary);
  // Require the complete element definition to agree before retaining either
  // record, even when the request asks about only one of its fields.
  if (a && b && ['chemical_element', 'symbol', 'atomic_number'].every(field => a[field] === b[field]))
    await retainVerifiedChemistry([primary, secondary]);
  let verdict = 'Unverified';
  let reasoning = disagreement ? 'NIST and Wikipedia disagree on a requested chemistry field; the claim remains unresolved.'
    : 'Complete agreement on the requested chemical-element fields was not established; missing evidence does not establish falsity.';
  if (agrees) {
    const matches = comparisons.every(c => c.claimed === c.primary);
    verdict = (assertion.negated ? !matches : matches) ? 'True' : 'False';
    const fields = comparisons.map(c => `${c.field === 'atomic_number' ? 'atomic number' : c.field === 'chemical_element' ? 'chemical element' : 'chemical symbol'} ${c.primary === true ? 'yes' : c.primary}`).join('; ');
    reasoning = `NIST identifies ${a.name}: ${fields}. Wikipedia's revision-tagged element definition independently agrees on every requested field.` +
      (verdict === 'False' ? ` These source values contradict the complete assertion${assertion.negated ? ', including its negation' : ''}.` : '');
  }
  return {verdict, reasoning, items, extra: {scope: 'Complete chemical-element identity, symbol and atomic-number assertions only. Atomic number is not atomic weight or an isotope count. Other clauses are not discarded.',
    corroboration: agrees ? 'agrees_on_all_compared_fields' : disagreement ? 'source_disagreement' : 'not_established_for_entire_claim',
    field_comparisons: comparisons, retrieval_errors: errors}};
}
