// Exact recipient/category/award-year checking against the public Nobel API.
// These IDs are schema vocabulary, not recipient facts or an answer table.
const CATEGORIES = {
  Physics: {code: 'phy', id: 'Q38104'}, Chemistry: {code: 'che', id: 'Q44585'},
  Literature: {code: 'lit', id: 'Q37922'}, Peace: {code: 'pea', id: 'Q35637'},
  'Physiology or Medicine': {code: 'med', id: 'Q80061'},
  'Economic Sciences': {code: 'eco', id: 'Q47170'}
};
const CATEGORY = Object.keys(CATEGORIES).filter(x => !['Peace', 'Economic Sciences'].includes(x)).join('|');
// Preserve the official memorial-prize identity in answers. Conventional
// abbreviated names identify the category, not a prize founded by Alfred Nobel.
const ECONOMICS = '(?:Sveriges Riksbank Prize in Economic Sciences in Memory of Alfred Nobel|Nobel Memorial Prize in Economic Sciences|Nobel Prize in (?:Economic Sciences|Economics))';
const PRIZE = `(?:Nobel (?:Peace Prize|Prize in (?:${CATEGORY}))|${ECONOMICS})`;
const NAME = "[\\p{L}\\p{M}][\\p{L}\\p{M} .’'()-]{0,149}";
const normalize = text => String(text || '').normalize('NFC').replace(/\s+/g, ' ').trim();
const norm = text => normalize(text).toLowerCase();
export const NOBEL_LICENCE = {name: 'CC0, subject to Nobel API terms',
  url: 'https://www.nobelprize.org/about/terms-of-use-for-api-nobelprize-org-and-data-nobelprize-org/',
  attribution: 'NobelPrize.org / Nobel Prize Outreach',
  clause: 'The Services are free to use according to the Creative Commons Zero (CC0) license.',
  limits: 'Terms prevail in a conflict. Do not alter data or mislead users; minimize API burden.'};
export const WIKIDATA_LICENCE = {name: 'CC0', url: 'https://www.wikidata.org/wiki/Wikidata:Licensing',
  attribution: 'Wikidata contributors; entity and revision supplied with each record.',
  clause: 'All structured data from the main, Property, Lexeme, and EntitySchema namespaces is available under the Creative Commons CC0 License.'};

export function parseNobelAssertion(claim) {
  const text = normalize(claim).replace(/^(?:is it true that\s+|(?:please\s+)?fact[- ]check(?: (?:this|the)(?: following)? claim)?\s*:\s*)/i, '').replace(/[.?]$/, '');
  // A named edition is an award year. Do NOT turn an unqualified calendar
  // date, a nomination, a ceremony date or an extra clause into an award year.
  let m = new RegExp(`^(${NAME}) (won|did not win|was awarded|was not awarded) the ([12][0-9]{3}) (${PRIZE})$`, 'iu').exec(text);
  if (!m) {
    const q = new RegExp(`^Did (${NAME}) win the ([12][0-9]{3}) (${PRIZE})$`, 'iu').exec(text);
    if (q) m = [q[0], q[1], 'won', q[2], q[3]];
  }
  if (!m || /\b(?:alone|only|jointly|also|never)\b/i.test(m[1])) return null;
  const category = new RegExp(`^${ECONOMICS}$`, 'i').test(m[4]) ? 'Economic Sciences'
    : Object.keys(CATEGORIES).find(c => norm(m[4]) === norm(c === 'Peace' ? 'Nobel Peace Prize' : 'Nobel Prize in ' + c));
  if (!category) return null;
  return {subject: normalize(m[1]), year: Number(m[3]), category, ...CATEGORIES[category], negated: /not/i.test(m[2])};
}

const names = laureate => ['knownName','fullName','orgName'].map(k => laureate[k]?.en).filter(x => typeof x === 'string' && x);
const active = statement => statement?.type === 'statement' && statement.rank !== 'deprecated' && statement.mainsnak?.snaktype === 'value';
const value = snak => snak?.snaktype === 'value' ? snak.datavalue?.value : undefined;

export function officialIdentity(data, subject) {
  // Search supplies candidates only. Identity requires ONE exact source name;
  // incomplete pagination or similarly named people cannot establish it.
  if (!Array.isArray(data.laureates) || data.laureates.length > 5 || data.links?.next ||
      !Number.isInteger(Number(data.meta?.count)) || Number(data.meta.count) !== data.laureates.length)
    throw new Error('Nobel name lookup is incomplete or malformed.');
  const exact = data.laureates.filter(x => names(x).some(n => norm(n) === norm(subject)));
  if (exact.length !== 1 || !/^[0-9]+$/.test(exact[0].id) || !/^Q[1-9][0-9]*$/.test(exact[0].wikidata?.id))
    throw new Error('No single exact Nobel recipient identity was established.');
  return {person: exact[0], index: data.laureates.indexOf(exact[0])};
}

export function officialLaureate(data, assertion) {
  const {person, index} = officialIdentity(data, assertion.subject);
  if (!Array.isArray(person.nobelPrizes) || !person.nobelPrizes.length || person.nobelPrizes.length > 10)
    throw new Error('Nobel recipient award history is missing or malformed.');
  const awards = person.nobelPrizes.filter(p => p.category?.en === assertion.category);
  if (!awards.length || awards.some(p => !/^[12][0-9]{3}$/.test(p.awardYear) || typeof p.categoryFullName?.en !== 'string'))
    throw new Error('The requested prize category has no complete source-backed history for this recipient.');
  return {person, awards, index};
}

export function corroboratedAwards(data, person, assertion, awards) {
  const entity = data.entities?.[person.wikidata.id];
  if (!entity || entity.id !== person.wikidata.id || entity.type !== 'item' || !Number.isSafeInteger(entity.lastrevid))
    throw new Error('Wikidata did not supply the exact Nobel-linked entity and revision.');
  const ids = (entity.claims?.P8024 || []).filter(active).map(s => value(s.mainsnak));
  if (!ids.length || ids.some(id => id !== person.id))
    throw new Error('Wikidata Nobel recipient ID does not uniquely match the primary record.');
  const statements = (entity.claims?.P166 || []).filter(s => active(s) && value(s.mainsnak)?.id === assertion.id);
  if (!statements.length) throw new Error('Wikidata has no corroborating statement for this prize category.');
  const years = statements.map(s => {
    const points = s.qualifiers?.P585;
    if (!Array.isArray(points) || points.length !== 1 || s.qualifiers.P1480 || s.qualifiers.P580 || s.qualifiers.P582)
      throw new Error('The award statement lacks one unqualified award year.');
    const date = value(points[0]);
    if (!date || ![9,10,11].includes(date.precision) || date.before !== 0 || date.after !== 0 ||
        date.calendarmodel !== 'http://www.wikidata.org/entity/Q1985727' || !/^\+[12][0-9]{3}-[0-9]{2}-[0-9]{2}T00:00:00Z$/.test(date.time))
      throw new Error('Wikidata award date is not an exact Gregorian year.');
    return Number(date.time.slice(1,5));
  });
  const unique = values => [...new Set(values)].sort((a,b) => a-b);
  if (JSON.stringify(unique(years)) !== JSON.stringify(unique(awards.map(a => Number(a.awardYear)))))
    throw new Error('Primary and secondary award-year histories disagree.');
  return {entity, statements, years: unique(years)};
}

export function completeRoster(data, assertion) {
  if (!Array.isArray(data) || data.length !== 1) throw new Error('No unique requested Nobel edition was returned.');
  const prize = data[0];
  if (prize.awardYear !== String(assertion.year) || prize.category?.en !== assertion.category ||
      !Array.isArray(prize.laureates) || !prize.laureates.length || prize.laureates.length > 3)
    throw new Error('Nobel edition identity or recipient roster is missing.');
  const ids = prize.laureates.map(x => x.id);
  let share = 0;
  for (const recipient of prize.laureates) {
    const fraction = /^1(?:\/([1-4]))?$/.exec(recipient.portion);
    if (!fraction || !/^[0-9]+$/.test(recipient.id) || !names(recipient).length)
      throw new Error('The official recipient roster is incomplete.');
    share += 1 / Number(fraction[1] || 1);
  }
  if (new Set(ids).size !== ids.length || Math.abs(share - 1) > 1e-9)
    throw new Error('The official prize shares do not form a complete recipient roster.');
  return prize;
}

function item(record, publisher, licence, fields, extra = {}) {
  return {source: publisher, url: record.url, source_sha256: record.sha256, retrieved_at: record.fetched_at,
    licence, fields, ...extra};
}

export async function nobelEvidence(assertion, {source, read, signal}) {
  const items = [];
  try {
    if (assertion.year < 1901 || assertion.year > new Date().getUTCFullYear())
      throw new Error('The requested edition is outside the elapsed Nobel award-year window.');
    const url = new URL('https://api.nobelprize.org/2.1/laureates');
    url.searchParams.set('name', assertion.subject); url.searchParams.set('limit','5');
    const primary = await source(url.toString(), 'json', 262144, signal, read);
    const {person, awards, index} = officialLaureate(JSON.parse(primary.raw), assertion);
    const title = awards[0].categoryFullName.en.replace(/^The /, '');
    if (assertion.category === 'Economic Sciences' && title !== 'Sveriges Riksbank Prize in Economic Sciences in Memory of Alfred Nobel')
      throw new Error('The primary record does not establish the requested memorial-prize identity.');
    const display = names(person)[0];
    items.push(item(primary, 'NobelPrize.org', NOBEL_LICENCE,
      {recipient: display, laureate_id: person.id, category: assertion.category, award_years: awards.map(a => Number(a.awardYear))},
      {json_pointer: `/laureates/${index}`, role: 'primary_award_history'}));
    const secondary = await source(`https://www.wikidata.org/wiki/Special:EntityData/${person.wikidata.id}.json`, 'json', 1048576, signal, read);
    const checked = corroboratedAwards(JSON.parse(secondary.raw), person, assertion, awards);
    items.push(item(secondary, 'Wikidata contributors', WIKIDATA_LICENCE,
      {nobel_laureate_id: person.id, award_entity: assertion.id, award_years: checked.years},
      {article_url: `https://www.wikidata.org/w/index.php?title=${checked.entity.id}&oldid=${checked.entity.lastrevid}`,
        entity_id: checked.entity.id, revision: checked.entity.lastrevid,
        statement_ids: checked.statements.map(s => s.id), statements: checked.statements,
        role: 'corroborates_identity_category_and_award_years',
        independence: 'Separately maintained structured source; its references may include NobelPrize.org. Not an independent award authority.'}));
    const matches = checked.years.includes(assertion.year);
    if (!matches) {
      // A different award year alone cannot disprove another award. Check the
      // complete requested edition, including all shared winners, before False.
      const roster = await source(`https://api.nobelprize.org/2.1/nobelPrize/${assertion.code}/${assertion.year}`, 'json', 65536, signal, read);
      const prize = completeRoster(JSON.parse(roster.raw), assertion);
      if (prize.laureates.some(x => x.id === person.id)) throw new Error('The official edition conflicts with the recipient award history.');
      items.push(item(roster, 'NobelPrize.org', NOBEL_LICENCE,
        {award_year: assertion.year, category: prize.category.en, recipient_ids: prize.laureates.map(x => x.id)},
        {json_pointer: '/0/laureates', role: 'complete_requested_edition_excludes_recipient'}));
    }
    const verdict = (assertion.negated ? !matches : matches) ? 'True' : 'False';
    const reasoning = `NobelPrize.org lists ${display} for the ${title}, award year${checked.years.length > 1 ? 's' : ''} ${checked.years.join(', ')}; Wikidata corroborates the recipient ID, category and award years.` +
      (!matches ? ` The complete official ${assertion.year} recipient roster does not include this recipient.` : '') +
      (assertion.negated && matches ? ' This contradicts the stated negation.' : '');
    return {verdict, reasoning, items, extra: {corroboration: 'agrees_on_identity_category_and_award_years',
      scope: 'Exact named Nobel recipient, prize category and award edition; award year is not ceremony or announcement date.',
      field_comparisons: [{field: 'recipient_id', primary: person.id, secondary: person.id},
        {field: 'category', claimed: assertion.category, primary: assertion.category, secondary_entity: assertion.id},
        {field: 'award_year', claimed: assertion.year, primary: awards.map(x => Number(x.awardYear)), secondary: checked.years}],
      retrieval_errors: []}};
  } catch (error) {
    return {verdict: 'Unverified', reasoning: `The complete dated Nobel claim was not settled: ${String(error.message).slice(0,200)} Missing or conflicting evidence is not falsity.`, items,
      extra: {corroboration: 'not_established_for_entire_claim', retrieval_errors: [{source:'Nobel/Wikidata',error:String(error.message).slice(0,200)}]}};
  }
}
