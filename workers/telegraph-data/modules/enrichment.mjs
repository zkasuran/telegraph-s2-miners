// Deterministic extraction of public facts. No generated facts or model calls.
import {visibleText, extractTableEmployees, annualExhibits} from './employee-tables.mjs';
import {cachedIdentity, createIdentityIO} from './identity-io.mjs';
import annualObservations from './annual-observations.mjs';
import {norwegianOrganizationInput, resolveNorwegianIdentity, norwegianRegistryAnswer, norwegianRegistryLifecycle} from './national-identity.mjs';
const WD_API = "https://www.wikidata.org/w/api.php";
const GLEIF = "https://api.gleif.org/api/v1/lei-records";
const BRREG = "https://data.brreg.no/enhetsregisteret/api/enheter";
const SEC_UA = "zkasuran Telegraph DataWire miner zkasuran@gmail.com";
const CREDIT = "Identity and industry links: Wikidata structured data (CC0 1.0); legal entity data: GLEIF (CC0 1.0). SEC submissions classifications and factual headcounts extracted from company filings. Contains data under the Norwegian Licence for Open Government Data (NLOD 2.0) distributed by Brønnøysundregistrene; fields selected and reformatted.";

const value = s => s?.mainsnak?.snaktype === "value" ? s.mainsnak.datavalue?.value : null;
function active(entity, property) {
  const today = new Date().toISOString().slice(0, 10);
  return (entity?.claims?.[property] || []).filter(s => {
    if (s.rank === "deprecated" || value(s) == null) return false;
    // Never merge historical legal names, domains, identifiers or headquarters.
    const end = s.qualifiers?.P582?.[0]?.datavalue?.value?.time?.slice(1, 11);
    const start = s.qualifiers?.P580?.[0]?.datavalue?.value?.time?.slice(1, 11);
    return (!end || end >= today) && (!start || start <= today);
  });
}
function best(entity, property) {
  const all = active(entity, property);
  const preferred = all.filter(s => s.rank === "preferred");
  return preferred.length ? preferred : all;
}
export function normalizeName(text) {
  return String(text || "").normalize("NFKC").toLowerCase()
    .replace(/[.,]/g, " ").replace(/\s+/g, " ").trim()
    .replace(/\s+(?:incorporated|inc|corporation|corp|llc|limited|ltd|asa|as|se|plc|ag)$/i, "").trim();
}
// Exact legal identity keeps the legal form. Brand normalization must never
// equate a supplied legal entity with another entity or a renamed successor.
export function legalNameKey(text) {
  return String(text || '').normalize('NFKC').toLowerCase()
    .replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim();
}
export function hasLegalForm(text) {
  // Legal-form syntax selects strict registry verification; it is neither a
  // jurisdiction assertion nor permission to strip the form from the name.
  // Dotted continental forms used to bypass current-name alias checks entirely.
  return /(?:^|\s)(?:incorporated|inc|corporation|corp|llc|limited|ltd|asa|as|ab|oy|oyj|se|plc|ag|aktiengesellschaft|gmbh|kg|kgaa|s\.?\s?a|s\.?\s?a\.?\s?s|s\.?\s?r\.?\s?l|n\.?\s?v|b\.?\s?v|a\/s)\.?$/i.test(String(text || '').trim());
}
export function registrySearchName(text) {
  // GLEIF treats commas as alternative filter values, even when URL-encoded
  // or quoted. Search the same name tokens without that delimiter, then verify
  // the ORIGINAL full legal name below. Never broaden the accepted identity.
  return String(text || '').replace(/,/g, ' ').replace(/\s+/g, ' ').trim();
}
export function currentRegistryNames(record) {
  const entity = record?.attributes?.entity;
  // These name types denote the SAME legal entity in another language/script.
  // Former legal names and trading names cannot confirm a current legal name.
  return [entity?.legalName,
    ...(entity?.otherNames || []).filter(n => n.type === 'ALTERNATIVE_LANGUAGE_LEGAL_NAME'),
    ...(entity?.transliteratedOtherNames || []).filter(n =>
      ['PREFERRED_ASCII_TRANSLITERATED_LEGAL_NAME', 'AUTO_ASCII_TRANSLITERATED_LEGAL_NAME'].includes(n.type))]
    .filter(n => typeof n?.name === 'string' && n.name.trim());
}
export function canonicalExactRegistryRecords(records) {
  // DUPLICATE is a registry correction for the same entity, not a merger or
  // permission to follow arbitrary successor entities. Fold only a direct,
  // unambiguous duplicate whose matching canonical record is already present
  // in this complete exact-name result. Missing/conflicting evidence stays put.
  const valid = r => /^[0-9A-Z]{18}[0-9]{2}$/.test(r?.id || '') && r.attributes?.lei === r.id;
  const byId = new Map(records.filter(valid).map(r => [r.id, r]));
  const duplicates = [];
  const canonical = records.filter(record => {
    const entity = record?.attributes?.entity;
    if (!valid(record) || record.attributes.registration?.status !== 'DUPLICATE') return true;
    const ids = [...new Set([entity?.successorEntity?.lei,
      ...(entity?.successorEntities || []).map(s => s.lei)].filter(Boolean))];
    if (ids.length !== 1 || ids[0] === record.id) return true;
    const target = byId.get(ids[0]), current = target?.attributes?.entity;
    if (!target || !['ISSUED', 'LAPSED'].includes(target.attributes.registration?.status) ||
        !entity?.legalName?.name || !current?.legalName?.name ||
        legalNameKey(entity.legalName.name) !== legalNameKey(current.legalName.name) ||
        !entity.jurisdiction || entity.jurisdiction !== current.jurisdiction) return true;
    const number = text => String(text || '').replace(/\s/g, '').toUpperCase();
    if (entity.registeredAs && current.registeredAs && number(entity.registeredAs) !== number(current.registeredAs)) return true;
    // Older DUPLICATE records can advertise a different registration authority
    // and no national number. Do not treat an authority alone as an entity ID.
    // If both national numbers exist, require the same namespace as well.
    if (entity.registeredAs && current.registeredAs && entity.registeredAt?.id &&
        current.registeredAt?.id && entity.registeredAt.id !== current.registeredAt.id) return true;
    const address = a => a && [a.country, a.city, a.postalCode, ...(a.addressLines || [])]
      .every(v => typeof v === 'string' && v.trim()) && a.addressLines?.length ?
      [a.country, a.city, a.postalCode, ...a.addressLines].map(legalNameKey).join('|') : null;
    if (!address(entity.legalAddress) || address(entity.legalAddress) !== address(current.legalAddress)) return true;
    if (entity.legalForm?.id && current.legalForm?.id && entity.legalForm.id !== current.legalForm.id) return true;
    duplicates.push({duplicate_lei:record.id, canonical_lei:target.id,
      name:entity.legalName.name, registration_status:'DUPLICATE'});
    return false;
  });
  return {records:canonical, duplicates};
}
export function companyDomain(text) {
  try {
    const input = String(text || "").trim();
    // Parse syntax only: never fetch user URLs or infer a parent domain. A DNS
    // root dot, URL path/query/fragment, case and www do not change this identity.
    if (!input || /[\s\\]/.test(input)) return null;
    const url = new URL(/^https?:\/\//i.test(input) ? input : "https://" + input);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.port) return null;
    const domain = url.hostname.toLowerCase().replace(/\.$/, "").replace(/^www\./, "");
    if (domain.length > 253 || !domain.includes('.') || /^\d+(?:\.\d+){3}$/.test(domain)) return null;
    if (!domain.split('.').every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) return null;
    return domain;
  } catch { return null; }
}
const host = companyDomain;
export function workforceCompanyInput(raw) {
  // Whole-question syntax only. Extract the supplied company verbatim; facts,
  // legal forms, domains and identity ambiguity still go through source checks.
  const text = String(raw || '').trim().replace(/^please\s+/i, '');
  const patterns = [
    /^what is (?:the )?(?:employee count|headcount|workforce size|number of employees) (?:of|for|at)\s+(.+?)[?!]*$/i,
    /^how many (?:employees|people) (?:work|are working|are employed) (?:at|for|by)\s+(.+?)[?!]*$/i,
    /^how many people does\s+(.+?)\s+(?:have|employ)[?.!]*$/i,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (!match) continue;
    const company = match[1].trim();
    const quoted = company.match(/^["“]([^"”]+)["”]$/);
    return quoted ? quoted[1].trim() : company;
  }
  return null;
}
export function requestedWorkforcePeriod(raw) {
  // Do not turn a historical/future question into the latest reported count,
  // even when a quoted name could otherwise be extracted by the old parser.
  const text = String(raw || '').trim();
  if (!/^(?:please\s+)?(?:what (?:is|was)|how many)\b/i.test(text) ||
      !/\b(?:employees?|employee count|headcount|workforce|people)\b/i.test(text)) return null;
  return text.match(/\b(?:as of|in|during|for (?:the )?(?:fiscal )?year)\s+((?:19|20)\d{2}(?:-\d{2}-\d{2})?)\b/i)?.[1] || null;
}
export function companyInput(raw) {
  let text = String(raw || "").trim();
  // Bounded, transparent input parsing rather than guessing facts from a prompt.
  const workforce = workforceCompanyInput(text);
  if (workforce) return workforce;
  const quoted = text.match(/^(?:enrich|look up|identify|find|what is|give me)[\s\S]*?["“]([^"”]+)["”]/i);
  if (quoted) return quoted[1].trim();
  text = text.replace(/^(?:please\s+)?(?:enrich|look up|identify|find|give me)\s+(?:(?:the\s+)?(?:business|b2b|company)\s+(?:identity|profile|information)\s+(?:of|for)\s+)?/i, "");
  text = text.replace(/^how many employees (?:does|did)\s+(.+?)\s+(?:have|employ)[?.!]*$/i, '$1');
  text = text.replace(/\s+and\s+(?:please\s+)?(?:provide|report|give)\s+(?:its|the)\s+(?:employee(?:\s+count)?|industry|domain|headquarters)\b[\s\S]*$/i, "");
  text = text.replace(/\s*[,;:]\s*(?:including|with|give|report|provide|employee|industry|headquarters)[\s\S]*$/i, "");
  return text.replace(/[?!]+$/, "").trim();
}
export function companyIdentityInput(raw) {
  // Only a labelled, trailing ISO jurisdiction qualifier is syntax. Do not
  // strip ordinary parentheses which may be part of a registered legal name.
  const text = String(raw || '').trim();
  const qualified = text.match(/^(.*?)\s*\(\s*jurisdiction\s*:\s*([A-Z]{2}(?:-[A-Z0-9]{1,3})?)\s*\)\s*[?!]*$/i);
  return {name:companyInput(qualified ? qualified[1] : text),
    jurisdiction:qualified ? qualified[2].toUpperCase() : null};
}
export function sameJurisdiction(actual, requested) {
  return typeof actual === 'string' && (actual === requested ||
    /^[A-Z]{2}$/.test(requested) && actual.startsWith(requested + '-'));
}
export function leiIdentityInput(input, suppliedLei) {
  // An identifier disambiguates a name; it must not silently replace that name.
  // Accept a standalone LEI, the existing separate lei parameter, or a labelled
  // trailing qualifier. Other compound syntax is not a verified identity join.
  const text = String(input || '').trim();
  const parameter = String(suppliedLei || '').trim().toUpperCase();
  const pattern = /\b[0-9A-Z]{18}[0-9]{2}\b/g;
  const ids = [...new Set([...(text.toUpperCase().match(pattern) || []),
    ...(parameter.match(pattern) || [])])];
  if (parameter && !/^[0-9A-Z]{18}[0-9]{2}$/.test(parameter)) {
    return {status:'invalid_explicit_lei'};
  }
  if (ids.length > 1) return {status:'conflicting_explicit_leis'};
  if (!ids.length) return {lei:null, name:null};
  const lei = ids[0];
  if (!text || text.toUpperCase() === lei ||
      /^LEI\s*:\s*[0-9A-Z]{18}[0-9]{2}$/i.test(text)) return {lei, name:null};
  const labelled = text.match(/^(.*?)\s*\(\s*lei\s*:\s*([0-9A-Z]{18}[0-9]{2})\s*\)\s*$/i);
  if (labelled && labelled[1].trim() && labelled[2].toUpperCase() === lei) {
    return {lei, name:labelled[1].trim()};
  }
  if (parameter && !(text.toUpperCase().match(pattern) || []).length) return {lei, name:text};
  return {status:'compound_lei_name_not_confirmed'};
}
function officialSites(entity) {
  return active(entity, "P856").map(value).filter(v => typeof v === "string" && /^https?:\/\//.test(v));
}
function names(entity) {
  return [...Object.values(entity.labels || {}).map(v => v.value),
    ...Object.values(entity.aliases || {}).flat().map(v => v.value),
    ...active(entity, "P1448").map(s => value(s).text)].filter(Boolean);
}
function entityMatches(entity, input, domain, lei) {
  if (lei) return active(entity, "P1278").some(s => value(s) === lei);
  const companyMarkers = active(entity, "P1278").length || active(entity, "P5531").length || active(entity, "P1128").length;
  if (domain) return companyMarkers && officialSites(entity).some(site => host(site) === domain);
  const n = normalizeName(input);
  const tickerMatch = /^[a-z0-9.\-]{1,6}$/i.test(input) && active(entity, "P249").some(s => String(value(s)).toUpperCase() === input.toUpperCase());
  const nameMatch = hasLegalForm(input)
    ? names(entity).some(name => legalNameKey(name) === legalNameKey(input))
    : names(entity).some(name => normalizeName(name) === n);
  return (tickerMatch || nameMatch) &&
    companyMarkers;
}
export async function confirmCurrentProfileLegalName(entity, input, io) {
  // A profile alias can be an old legal name or a trading name. When the caller
  // supplies a legal form, require the complete current registry name even if
  // that alias is an exact Wikidata match. Check all advertised active LEIs;
  // an incomplete read cannot establish a unique current-name join.
  const ids = [...new Set(active(entity, 'P1278').map(value)
    .filter(id => /^[0-9A-Z]{18}[0-9]{2}$/.test(id)))];
  const result = {status:'legal_name_registry_unavailable_or_incomplete', sources:[], candidates:[]};
  if (!ids.length || ids.length > 4) return result;
  const confirmed = [];
  for (const id of ids) {
    const source = `${GLEIF}/${id}`;
    result.sources.push(source);
    const record = (await io.get(source))?.data;
    if (!record || record.id !== id || record.attributes?.lei !== id ||
        !currentRegistryNames(record).length) return result;
    const currentNames = currentRegistryNames(record);
    const entityRecord = record.attributes.entity;
    result.candidates.push({wikidata_id:entity.id, lei:id,
      current_legal_names:currentNames, jurisdiction:entityRecord.jurisdiction || null,
      other_exact_names:(entityRecord.otherNames || []).filter(n =>
        typeof n.name === 'string' && legalNameKey(n.name) === legalNameKey(input)),
      source});
    if (currentNames.some(n => legalNameKey(n.name) === legalNameKey(input))) {
      confirmed.push({entity, id, record, source});
    }
  }
  if (confirmed.length === 1) return {...result, status:'current_legal_name_confirmed', match:confirmed[0]};
  return {...result, status:confirmed.length > 1 ? 'multiple_current_legal_name_records' : 'legal_name_not_current_registry_name'};
}
async function resolveWikidata(input, domain, lei, io) {
  const terms = [input];
  if (domain) terms.unshift(domain.split(".")[0]);
  const stripped = normalizeName(input);
  if (stripped !== input.toLowerCase()) terms.push(stripped);
  for (const term of [...new Set(terms)].slice(0, 2)) {
    if (!term || term.length > 256) continue;
    // Interactive request: MediaWiki Manual:Maxlag_parameter permits omitting
    // optional replica-lag gating while a caller is waiting for this result.
    const params = new URLSearchParams({ action: "wbsearchentities", search: term, language: "en", format: "json", limit: "5" });
    const found = await io.get(`${WD_API}?${params}`).catch(() => null);
    const ids = (found?.search || []).map(h => h.id).filter(id => /^Q\d+$/.test(id));
    if (!ids.length) continue;
    const entities = await io.entities(ids).catch(() => null);
    if (!entities) continue;
    // wbgetentities can return redirected IDs with the same canonical entity.
    // That is one identity, not two competing matches (e.g. Amazon).
    const unique = [...new Map(ids.map(id => entities[id]).filter(Boolean).map(e => [e.id, e])).values()];
    const matches = unique.filter(e => entityMatches(e, input, domain, lei));
    if (matches.length === 1) {
      if (!domain && !lei && hasLegalForm(input)) {
        const verified = await confirmCurrentProfileLegalName(matches[0], input, io);
        if (verified.match) io.registryMatch = verified.match;
        else { io.unconfirmedLegalName = verified; return null; }
      }
      return matches[0];
    }
    if (matches.length > 1) {
      // A shared corporate website does not identify which legal entity is
      // meant. Retain the public evidence for disambiguation, not a guess.
      io.ambiguities.push({input, domain, candidates: matches.map(e => ({
        wikidata_id: e.id, name: e.labels?.en?.value || e.labels?.nb?.value || null,
        leis: active(e, 'P1278').map(value), official_sites: officialSites(e),
        source: `https://www.wikidata.org/wiki/${e.id}`
      }))});
      return null;
    }
    if (!matches.length && !domain && !lei && hasLegalForm(input)) {
      // A public search hit is discovery only. Confirm the complete supplied
      // legal name against current names in EACH advertised active LEI record,
      // so an English name can resolve a Japanese/Korean registry entry without
      // equating a brand with a subsidiary or relying on a fuzzy search rank.
      const candidates = unique.flatMap(entity => active(entity, 'P1278')
        .map(value).filter(id => /^[0-9A-Z]{18}[0-9]{2}$/.test(id))
        .map(id => ({entity, id})));
      const ids = [...new Set(candidates.map(c => c.id))];
      if (!ids.length || ids.length > 4) continue;
      const confirmed = [];
      let complete = true;
      for (const id of ids) {
        const source = `${GLEIF}/${id}`;
        const record = (await io.get(source))?.data;
        if (!record || record.id !== id || record.attributes?.lei !== id) { complete = false; break; }
        if (currentRegistryNames(record).some(n => legalNameKey(n.name) === legalNameKey(input))) {
          confirmed.push(...candidates.filter(c => c.id === id).map(c => ({...c, record, source})));
        }
      }
      if (!complete) continue;
      const identities = [...new Map(confirmed.map(c => [c.entity.id + ':' + c.id, c])).values()];
      if (identities.length === 1) {
        io.registryMatch = identities[0];
        return identities[0].entity;
      }
      if (identities.length > 1) {
        io.ambiguities.push({input, domain:null, candidates:identities.map(c => ({
          wikidata_id:c.entity.id, name:c.record.attributes.entity.legalName.name,
          leis:[c.id], official_sites:officialSites(c.entity), source:c.source
        }))});
        return null;
      }
    }
  }
  return null;
}
const htmlText = visibleText;
export function extractEmployeeCount(html, reportDate) {
  const text = htmlText(html);
  // Match only explicit total-workforce prose, never financial XBRL values,
  // subgroup counts, percentages, benefits, stock awards or share counts.
  const patterns = [
    /\b(?:we|the company|the group|IBM)\s+(?:had|have|has|employed|employs?)\s+(?:a total of\s+)?(?:approximately\s+|about\s+)?([0-9][0-9,]*)\s+(?:full[ -]time(?:\s+equivalent|\s+and\s+part[ -]time)?\s+)?(?:regular\s+)?(?:employees|people\s+on\s+a\s+full[ -]time\s+basis)\b/gi,
    /\b(?:our\s+)?(?:total\s+)?employee\s+headcount\s+(?:worldwide\s+)?(?:was|is|totaled)\s+(?:approximately\s+)?([0-9][0-9,]*)\b/gi,
    /\bour\s+(?:highly\s+skilled\s+)?workforce,?\s+which\s+was\s+comprised\s+of\s+([0-9][0-9,]*)\s+people\s+as\s+of\b/gi,
  ];
  const matches = [];
  // Some human-capital disclosures use "people" or "global workforce".
  // Require an explicit observation date matching this filing's report date,
  // and workforce context for "people", rather than treating audience counts
  // or a regional staffing statement as employees.
  const date = '(January|February|March|April|May|June|July|August|September|October|November|December)\\s+(\\d{1,2}),\\s+(20\\d{2})';
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const datedPatterns = [
    {pattern: new RegExp('\\bAs of ' + date + ',?\\s+(?:we|the company|the group)\\s+employed\\s+(?:approximately\\s+|about\\s+)?([0-9][0-9,]*)\\s+people\\b(?!\\s+on a full[ -]time basis)', 'gi'), people: true},
    {pattern: new RegExp('\\b(?:we|the company|the group)\\s+had\\s+a\\s+global workforce of\\s+(?:approximately\\s+|about\\s+)?([0-9][0-9,]*)\\s+employees\\s+as of ' + date, 'gi'), people: false}
  ];
  for (const {pattern, people} of datedPatterns) {
    for (const match of text.matchAll(pattern)) {
      const [month, day, year] = people ? match.slice(1,4) : match.slice(2,5);
      const monthNumber = months.findIndex(m => m.toLowerCase() === month.toLowerCase()) + 1;
      const as_of = `${year}-${String(monthNumber).padStart(2,'0')}-${day.padStart(2,'0')}`;
      if (!reportDate || as_of !== reportDate) continue;
      const context = text.slice(Math.max(0,match.index - 400),match.index);
      if (people && !/\b(?:global workforce|human capital|employees)\b/i.test(context)) continue;
      const after = text.slice(match.index + match[0].length);
      if (people && /^\s+(?:in|within|across|for)\b/i.test(after)) continue;
      const count = Number((people ? match[4] : match[1]).replace(/,/g,''));
      if (!Number.isSafeInteger(count) || count < 0 || count > 100000000) continue;
      const end = text.indexOf('. ',match.index + match[0].length);
      const quote = text.slice(match.index,end < 0 ? match.index + match[0].length : Math.min(end + 1,match.index + match[0].length + 600)).trim();
      if (/\b(?:contractors|temporary personnel|contingent workers)\b/i.test(quote)) continue;
      matches.push({count, quote, approximate:/approximately|about\s+\d/i.test(match[0]), as_of,
        method:people ? 'annual_dated_employed_people' : 'annual_dated_global_workforce'});
    }
  }
  const isoDate = (month,day,year) => `${year}-${String(months.findIndex(m => m.toLowerCase() === month.toLowerCase()) + 1).padStart(2,'0')}-${day.padStart(2,'0')}`;
  // A two-year disclosure with "respectively" explicitly maps both values to
  // dates. Accept the current report-date column only, not the larger prior total.
  const respective = new RegExp('\\bAs of ' + date + ' and (20\\d{2}),?\\s+(?:our company|the company|the group|we)\\s+had\\s+(?:approximately\\s+|about\\s+)?([0-9][0-9,]*) and ([0-9][0-9,]*) employees,? respectively\\b', 'gi');
  for (const match of text.matchAll(respective)) {
    const as_of = isoDate(match[1],match[2],match[3]);
    if (!reportDate || as_of !== reportDate || match[4] >= match[3]) continue;
    const count = Number(match[5].replace(/,/g,'')), previous = Number(match[6].replace(/,/g,''));
    if (![count,previous].every(n => Number.isSafeInteger(n) && n >= 0 && n <= 100000000)) continue;
    matches.push({count, quote:match[0], approximate:/approximately|about\s+\d/i.test(match[0]), as_of,
      method:'annual_dated_respective_workforce', previous_observation:{as_of:isoDate(match[1],match[2],match[4]), count:previous}});
  }
  // "Associates" is usable only when a dated scaled total is independently
  // corroborated by the same filing's explicit WORLDWIDE workforce sentence.
  // Regional counts and financial values cannot satisfy both expressions.
  const scaledAssociates = new RegExp('\\b(?:approximately|about)\\s+([0-9]+(?:\\.[0-9]+)?)\\s+(million|thousand)\\s+associates as of ' + date, 'gi');
  for (const match of text.matchAll(scaledAssociates)) {
    const as_of = isoDate(match[3],match[4],match[5]);
    if (!reportDate || as_of !== reportDate) continue;
    const supporting = [...text.matchAll(/\bour\s+(?:approximately|about)\s+([0-9]+(?:\.[0-9]+)?)\s+(million|thousand)\s+associates\s+around the world\b/gi)]
      .filter(m => m[1] === match[1] && m[2].toLowerCase() === match[2].toLowerCase());
    if (supporting.length !== 1) continue;
    const count = Number(match[1]) * (match[2].toLowerCase() === 'million' ? 1000000 : 1000);
    if (!Number.isSafeInteger(count) || count < 0 || count > 100000000) continue;
    matches.push({count, quote:match[0], supporting_quote:supporting[0][0], approximate:true, as_of,
      method:'annual_dated_scaled_worldwide_associates', reported_value:match[1], reported_unit:`${match[2].toLowerCase()} associates`,
      scope:'Consolidated company, worldwide associates as stated in annual filing'});
  }
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) {
      const count = Number(match[1].replace(/,/g, ""));
      if (Number.isSafeInteger(count) && count >= 0 && count <= 100000000) {
        const begin = Math.max(text.lastIndexOf(". ", match.index) + 2, match.index - 180, 0);
        const end = text.indexOf(". ", match.index + match[0].length);
        const quote = text.slice(begin, end < 0 ? match.index + match[0].length : end + 1).trim();
        // Avoid describing a regional/business-unit workforce as company-wide.
        if (/^\s+(?:in|within|across)\s+(?!total\b|the world\b|all\b|\d+\s+countries\b)/i.test(text.slice(match.index + match[0].length))) continue;
        matches.push({ count, quote, approximate: /approximately|about\s+\d/i.test(match[0]) });
      }
    }
  }
  // Contradictory or multiple dated totals require a person to disambiguate.
  const unique = new Set(matches.map(m => m.count));
  return unique.size === 1 ? matches[0] : null;
}
export function extractDatedIssuerEmployees(html, reportDate, issuerNames) {
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(reportDate || '')) return null;
  const subjects = [...new Set((issuerNames || []).flatMap(n => [n, normalizeName(n)]))]
    .filter(n => typeof n === 'string' && n.length >= 3 && n.length <= 100)
    .map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!subjects.length) return null;
  const subject = '(?:' + subjects.join('|') + ')';
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const date = '(' + months.join('|') + ')\\s+(\\d{1,2}),\\s+(20\\d{2})';
  const patterns = [
    {regex:new RegExp('\\bAs of ' + date + ',?\\s+' + subject + '\\s+had\\s+(approximately\\s+|about\\s+)?([0-9][0-9,]*)\\s+employees\\b', 'gi'), count:5, month:1, day:2, year:3},
    {regex:new RegExp('\\bThe total number of ' + subject + '\\s+employees,?\\s+on a consolidated basis,?\\s+was\\s+(approximately\\s+|about\\s+)?([0-9][0-9,]*)\\s+as of ' + date, 'gi'), count:2, month:3, day:4, year:5}
  ];
  const text = htmlText(html), observations = [];
  for (const p of patterns) for (const match of text.matchAll(p.regex)) {
    const month = months.findIndex(m => m.toLowerCase() === match[p.month].toLowerCase()) + 1;
    const as_of = `${match[p.year]}-${String(month).padStart(2,'0')}-${match[p.day].padStart(2,'0')}`;
    if (as_of !== reportDate) continue;
    const count = Number(match[p.count].replace(/,/g,''));
    if (!Number.isSafeInteger(count) || count < 0 || count > 100000000) continue;
    const context = text.slice(Math.max(0,match.index - 180),match.index);
    if (!/\b(?:employees|human capital|workforce)\b/i.test(context)) continue;
    const following = text.slice(match.index + match[0].length);
    if (/^\s+(?:in|within|across|for|including)\b/i.test(following)) continue;
    const end = text.indexOf('. ',match.index + match[0].length);
    const quote = text.slice(match.index,end < 0 ? match.index + match[0].length : Math.min(end + 1,match.index + match[0].length + 600));
    observations.push({count,as_of,quote,approximate:/approximately|about\s+\d/i.test(match[0]),
      method:'annual_dated_identity_confirmed_issuer_workforce',
      scope:'Consolidated company workforce as stated in annual filing; temporary-worker averages are not added'});
  }
  return new Set(observations.map(o => o.count)).size === 1 ? observations[0] : null;
}
export function secNameKey(text) {
  // SEC issuer names commonly abbreviate Company/Corporation and omit articles.
  // This syntax normalization is used ONLY after the independently supplied CIK
  // matches the returned SEC CIK; it is not company discovery or LEI selection.
  return normalizeName(String(text || '').replace(/^the\s+/i,'').replace(/[-‐‑–]/g,' ')
    .replace(/\/+\s*$/,'').replace(/\b([nb])\s*\.\s*v\.?\s*$/i,'$1v'))
    .replace(/\s+(?:company|co)$/i,'').trim();
}
async function secProfile(entity, io, registry) {
  const ids = best(entity, "P5531").map(value).filter(id => /^\d{1,10}$/.test(String(id)));
  if (ids.length !== 1) return null;
  const cik = String(ids[0]).padStart(10, "0");
  const url = `https://data.sec.gov/submissions/CIK${cik}.json`;
  const data = await io.get(url, { "user-agent": SEC_UA }).catch(() => null);
  if (!data || String(data.cik).padStart(10, "0") !== cik) return null;
  const lei = registry?.attributes?.lei || registry?.id;
  const legalName = registry?.attributes?.entity?.legalName?.name;
  const registryJoined = legalName && active(entity, 'P1278').some(s => value(s) === lei);
  const identityNames = [...names(entity), ...(registryJoined ? currentRegistryNames(registry).map(n => n.name) : [])];
  if (!identityNames.some(name => secNameKey(name) === secNameKey(data.name))) return null;
  const b = data.addresses?.business;
  const result = { cik, source: url, complete: false,
    industry: data.sicDescription || null,
    headquarters: b ? [b.city, b.stateOrCountryDescription || b.stateOrCountry].filter(Boolean).join(", ") : null };
  const recent = data.filings?.recent || {};
  const index = (recent.form || []).findIndex(form => form === "10-K" || form === "20-F");
  if (index < 0) { result.complete = true; return result; }
  result.report_date = recent.reportDate?.[index] || null;
  const accession = recent.accessionNumber?.[index]?.replace(/-/g, "");
  const document = recent.primaryDocument?.[index];
  if (!/^\d+$/.test(accession || "") || !/^[\w.\-]+\.html?$/i.test(document || "")) return result;
  const directory = `https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${accession}/`;
  const annualUrl = directory + document;
  result.annual_source = annualUrl;
  const annual = await io.text(annualUrl, { "user-agent": SEC_UA }).catch(() => null);
  if (!annual) return result;
  result.complete = true;
  const reportDate = recent.reportDate?.[index];
  let employee = extractTableEmployees(annual, reportDate) || extractEmployeeCount(annual, reportDate) ||
    extractDatedIssuerEmployees(annual, reportDate, identityNames);
  let employeeUrl = annualUrl;
  // Some issuers incorporate the workforce table in Exhibit 13.
  if (!employee) {
    const exhibits = annualExhibits(annual, directory);
    if (exhibits.length) {
      employeeUrl = exhibits[0];
      const exhibit = await io.text(employeeUrl, { "user-agent": SEC_UA }).catch(() => null);
      if (!exhibit) result.complete = false;
      if (exhibit) employee = extractTableEmployees(exhibit, reportDate) || extractEmployeeCount(exhibit, reportDate);
    }
  }
  if (employee) {
    result.employee = { ...employee, source: employeeUrl,
      as_of: recent.reportDate?.[index] || null,
      scope: employee.scope || (/full[ -]time equivalent/i.test(employee.quote) ? "Consolidated company, full-time-equivalent employees" : "Consolidated company workforce as stated in annual filing"),
      filed: recent.filingDate?.[index] || null };
  }
  return result;
}

async function officialMicrosoftEmployees(io) {
  // Independent issuer publication, actually fetched and cross-checked against
  // the SEC filing. This fixed archive remains explicitly dated, never current
  // by inference. No estimate or count is embedded in this source adapter.
  const source = 'https://www.microsoft.com/investor/reports/ar26/index.html';
  const annual = await io.text(source).catch(() => null);
  if (!annual) return null;
  const text = htmlText(annual);
  if (!/Microsoft Corporation/i.test(text)) return null;
  const dated = text.match(/\bAs of June 30, (20\d{2}), we employed (?:approximately\s+)?([\d,]+) people on a full[ -]time basis\b/i);
  const employee = extractEmployeeCount(annual);
  if (!dated || dated[1] !== '2026' || !employee || employee.count !== Number(dated[2].replace(/,/g,''))) return null;
  const as_of = `${dated[1]}-06-30`;
  if (as_of > new Date().toISOString().slice(0,10)) return null;
  return {...employee, source, as_of, scope:'Consolidated Microsoft company, full-time employees as stated in the issuer annual report',
    date_kind:'Issuer annual-report workforce observation date; not the date of this source read'};
}

// A single non-deprecated Wikidata CIK statement is source evidence, not an
// independent SEC confirmation. Conflicting, malformed or temporally qualified
// claims are deliberately left unresolved on this fallback path.
export function wikidataCik(entity) {
  const statements = (entity?.claims?.P5531 || []).filter(s => s.rank !== 'deprecated');
  if (!statements.length || statements.some(s =>
      typeof value(s) !== 'string' || !/^\d{1,10}$/.test(value(s)) ||
      /^0+$/.test(value(s)) || s.qualifiers?.P580?.length || s.qualifiers?.P582?.length)) return null;
  const ids = [...new Set(statements.map(s => value(s).padStart(10, '0')))];
  return ids.length === 1 ? {cik:ids[0], statement_ids:statements.map(s => s.id).filter(Boolean)} : null;
}

export function archivedEmployeeObservation(wikidataId, lei, legalName, sec, today = new Date().toISOString().slice(0,10)) {
  // A source outage cannot erase a verified historical observation. It also
  // cannot make that observation current. Match both identity keys and the
  // full legal name; refuse a later/different known annual filing or future date.
  const observation = annualObservations.find(o => o.wikidata_id === wikidataId &&
    o.lei === lei && legalNameKey(o.legal_name) === legalNameKey(legalName));
  if (!observation || observation.employee.as_of > today) return null;
  if (sec?.report_date && sec.report_date > observation.employee.as_of) return null;
  if (sec?.annual_source && sec.annual_source !== observation.annual_source) return null;
  return {...observation.employee};
}

// Request-local transport diagnostics are an explicit report, even when no
// errors occurred. Cache hits do not reassert failures from an earlier read.
// Keep the underlying error entries separately for array-oriented consumers.
export function sourceReadErrorReport(errors) {
  return {
    get status() { return errors.length ? 'errors_observed' : 'no_errors_observed'; },
    get count() { return errors.length; },
    entries: errors,
    scope: 'Current request only; successful cache hits do not repeat historical failures'
  };
}

export async function enrichIdentity(raw, qName, qLei, qTicker, deps) {
  const io = createIdentityIO();
  io.ambiguities = [];
  const query = String(qName || qTicker || raw || qLei || "").trim();
  const identityInput = companyIdentityInput(query);
  const organizationInput = norwegianOrganizationInput(query);
  let input = organizationInput ? companyInput(organizationInput.name) : identityInput.name;
  const requestedJurisdiction = organizationInput ? 'NO' : identityInput.jurisdiction;
  const leiInput = leiIdentityInput(input, qLei);
  const explicitLei = leiInput.lei;
  const domain = companyDomain(input);
  const base = { intent: "B2B_IDENTITY_ENRICHMENT", query, company: null, domain: null,
    employee_count: null, industry: null, headquarters: null, found: false,
    attribution: CREDIT, as_of: new Date().toISOString(), sources: [], field_provenance: {},
    source_read_errors: sourceReadErrorReport(io.errors),
    source_read_error_entries: io.errors, source_read_recoveries: io.recoveries,
    identity_ambiguities: io.ambiguities };
  const requestedPeriod = requestedWorkforcePeriod(query);
  if (requestedPeriod) {
    return {...base, requested_employee_count_period:requestedPeriod,
      identity_status:'requested_workforce_period_not_supported', confidence:0.4,
      summary:`This enrichment endpoint returns the latest available dated workforce observation, not a period-specific historical series. The requested period ${requestedPeriod} is not verified; no different-period employee count is substituted.`};
  }
  if ((!input && !organizationInput) || /^(?:\{.*\}|company|name|question)$/i.test(input)) {
    return { ...base, summary: "No company was supplied; provide a company name, official domain or LEI.", confidence: 0.4 };
  }
  if (leiInput.status) {
    return {...base, identity_status:leiInput.status, confidence:0.4,
      summary:'The supplied name and LEI syntax or identifiers are not jointly verified. Supply one LEI, optionally with the exact legal name in a trailing (lei: ...) qualifier; no company or employee count is selected.'};
  }
  let registry = explicitLei ? (await io.get(`${GLEIF}/${explicitLei}`))?.data : null;
  if (explicitLei && !registry) return { ...base, summary: `The supplied LEI ${explicitLei} could not be read; no identity or employee count is asserted.`, confidence: 0.4 };
  if (explicitLei) {
    const source = `${GLEIF}/${explicitLei}`;
    base.sources.push(source);
    if (registry.id !== explicitLei || registry.attributes?.lei !== explicitLei ||
        !currentRegistryNames(registry).length) {
      return {...base, identity_status:'explicit_lei_record_mismatch', confidence:0.4,
        summary:'The public registry response did not confirm the requested LEI and legal name. No company or employee count is selected.'};
    }
    const matchedName = leiInput.name && currentRegistryNames(registry)
      .find(n => legalNameKey(n.name) === legalNameKey(leiInput.name));
    if (leiInput.name && !matchedName) {
      return {...base, identity_status:'explicit_lei_name_mismatch', supplied_legal_name:leiInput.name,
        requested_lei:explicitLei, confidence:0.4,
        field_provenance:{explicit_lei_name_check:{source,
          paths:['data.id','data.attributes.lei','data.attributes.entity.legalName',
            'data.attributes.entity.otherNames','data.attributes.entity.transliteratedOtherNames'],
          scope:'No current legal name matches the supplied name; legal forms are preserved and former/trading names do not confirm identity'}},
        summary:`The supplied LEI does not confirm the requested legal name "${leiInput.name}" in the current public registry names. No different legal entity or employee count is substituted.`};
    }
    base.field_provenance.identity_match = {source, paths:['data.id','data.attributes.lei'],
      match:leiInput.name ? 'Explicit LEI and exact current legal name, with legal form preserved' : 'Explicit LEI confirmed by direct record',
      ...(leiInput.name ? {supplied_name:leiInput.name, matched_name:matchedName} : {})};
  }
  if (requestedJurisdiction) base.requested_jurisdiction = requestedJurisdiction;
  if (organizationInput && explicitLei) {
    return {...base, identity_status:'compound_identifiers_not_confirmed', confidence:0.4,
      summary:'A Norwegian organization-number qualifier and a separate LEI were both supplied. Their joint identity is not verified on this path; supply one identifier per request.'};
  }
  let national = null;
  if (requestedJurisdiction === 'NO' && !domain && !explicitLei) {
    national = await resolveNorwegianIdentity(input, organizationInput?.organization_number, io, legalNameKey);
    base.sources.push(...national.sources);
    if (national.candidates?.length) {
      return {...base, identity_status:national.status, national_identity_candidates:national.candidates, confidence:0.4,
        summary:`Multiple distinct Norwegian legal entities have the exact name "${input}". Supply a Norwegian organization number or a LEI; no company or employee count is selected.`};
    }
    if (organizationInput) {
      return national.record ? norwegianRegistryAnswer(base,national) : {...base, identity_status:national.status, confidence:0.4,
        summary:'The supplied Norwegian organization number could not be verified against the supplied legal name and domestic legal form. No different company or employee count is substituted.'};
    }
    if (national.status === 'national_name_search_unavailable_or_incomplete' ||
        national.status === 'organization_number_unavailable_or_name_mismatch') {
      return {...base, identity_status:national.status, confidence:0.4,
        summary:'The national legal-name search was unavailable, incomplete, or not confirmed by its direct entity record. A GLEIF-only search cannot prove national name uniqueness. Supply a LEI or Norwegian organization number.'};
    }
  }
  if (registry && requestedJurisdiction && !sameJurisdiction(registry.attributes?.entity?.jurisdiction, requestedJurisdiction)) {
    base.sources.push(`${GLEIF}/${explicitLei}`);
    return {...base, identity_status:'jurisdiction_mismatch', confidence:0.4,
      summary:'The supplied LEI belongs to a different jurisdiction. No company or employee count is selected for the requested jurisdiction.'};
  }
  if (registry) input = registry.attributes?.entity?.legalName?.name || input;
  if (requestedJurisdiction && domain && !registry) {
    return {...base, identity_status:'unverified_jurisdiction', confidence:0.4,
      summary:'An official domain alone does not establish a legal jurisdiction. Supply the full legal name with the jurisdiction qualifier, or a LEI.'};
  }
  if (!registry && !domain && !explicitLei && (hasLegalForm(input) || requestedJurisdiction)) {
    const searchName = registrySearchName(input);
    const searchParams = {'filter[entity.legalName]':searchName,'page[size]':'20',
      ...(requestedJurisdiction ? {'filter[entity.jurisdiction]':requestedJurisdiction} : {})};
    const source = `${GLEIF}?${new URLSearchParams(searchParams)}`;
    const data = await io.get(source);
    let records = Array.isArray(data?.data) ? [...data.data] : null;
    const pages = data?.meta?.pagination?.lastPage || 1;
    // GLEIF's name filter is substring-based. Inspect at most three advertised
    // pages before asserting uniqueness, so e.g. Apple Inc. is not confused
    // with longer similarly named entities beyond the first search page.
    if (records && Number.isInteger(pages) && pages > 1 && pages <= 3) {
      for (let page = 2; page <= pages; page++) {
        const pageSource = `${GLEIF}?${new URLSearchParams({...searchParams, 'page[number]':String(page)})}`;
        const next = await io.get(pageSource);
        base.sources.push(pageSource);
        if (!Array.isArray(next?.data) || next.meta?.pagination?.currentPage !== page) { records = null; break; }
        records.push(...next.data);
      }
    }
    if (!records || !Number.isInteger(data?.meta?.pagination?.total) || data.meta.pagination.total > records.length) {
      base.sources.push(source);
      if (national?.record) return norwegianRegistryAnswer(base,national);
      return {...base, summary:`The exact legal-name registry lookup for "${input}" was unavailable or incomplete. No company identity or employee count is selected. Supply a LEI or retry when the public source is available.`, confidence:0.4};
    }
    io.completeGlobalLegalNameSearch = source;
    const exactRecords = [...new Map(records.filter(r =>
      legalNameKey(r.attributes?.entity?.legalName?.name) === legalNameKey(input) &&
      (!requestedJurisdiction || sameJurisdiction(r.attributes?.entity?.jurisdiction, requestedJurisdiction)))
      .map(r => [r.id,r])).values()];
    const canonical = canonicalExactRegistryRecords(exactRecords);
    const exact = canonical.records;
    if (canonical.duplicates.length) base.field_provenance.duplicate_lei_corrections = {
      source, paths:['data.attributes.registration.status','data.attributes.entity.successorEntity',
        'data.attributes.entity.successorEntities','data.attributes.entity.legalName','data.attributes.entity.jurisdiction'],
      scope:'Explicit DUPLICATE LEI correction only; same legal name and jurisdiction; canonical record present in the complete search',
      records:canonical.duplicates};
    if (exact.length > 1) {
      base.sources.push(source);
      base.legal_identity_ambiguities = exact.map(r => ({lei:r.id, name:r.attributes?.entity?.legalName?.name, jurisdiction:r.attributes?.entity?.jurisdiction}));
      return {...base, summary:`Multiple exact legal-name records match "${input}". Supply a LEI or jurisdiction; no legal entity or employee count is selected.`, confidence:0.4};
    }
    if (exact.length === 1) {
      registry = exact[0];
      base.sources.push(source);
      base.field_provenance.identity_match = {source, path:'data.attributes.entity.legalName.name', match:'Exact legal name with legal form preserved; linked profiles must have the same active LEI',
        ...(requestedJurisdiction ? {jurisdiction:requestedJurisdiction, jurisdiction_path:'data.attributes.entity.jurisdiction'} : {})};
    }
    if (requestedJurisdiction && !registry) {
      base.sources.push(source);
      if (national?.record) return norwegianRegistryAnswer(base,national);
      return {...base, identity_status:'no_exact_name_in_requested_jurisdiction', confidence:0.4,
        summary:`No exact legal-name record for "${input}" in the supplied jurisdiction ${requestedJurisdiction} was found in the bounded complete registry search. No different jurisdiction, company or employee count is substituted.`};
    }
  }
  if (registry && national?.record && String(registry.attributes?.entity?.registeredAs || '').replace(/\s/g,'') !== national.record.organisasjonsnummer) {
    return {...base, identity_status:'national_registry_identifier_mismatch', confidence:0.4,
      summary:'The national registry and GLEIF records do not share the same Norwegian organization number. No cross-entity enrichment or employee count is selected.'};
  }
  // A registry-first exact legal-name match is authoritative for entity identity.
  // Enrich only a Wikidata profile with the same active LEI, never a brand alias
  // pointing to a distinct successor/subsidiary (DNB ASA versus DNB BANK ASA).
  const matchedLei = registry?.attributes?.lei || registry?.id || explicitLei;
  // A bare registry name can identify a different national company from a
  // same-spelling Wikidata brand. For jurisdiction-qualified names without a
  // legal form, serve registry identity only, without borrowing firmographics.
  const wd = requestedJurisdiction && !hasLegalForm(input) ? null :
    await resolveWikidata(input, domain, matchedLei, io);
  if (io.unconfirmedLegalName) {
    const check = io.unconfirmedLegalName;
    base.sources.push(...check.sources);
    if (io.completeGlobalLegalNameSearch) base.sources.push(io.completeGlobalLegalNameSearch);
    return {...base, identity_status:check.status, supplied_legal_name:input,
      legal_name_candidates:check.candidates, confidence:0.4,
      field_provenance:{legal_name_check:{sources:[...base.sources],
        paths:['data.id','data.attributes.lei','data.attributes.entity.legalName',
          'data.attributes.entity.otherNames','data.attributes.entity.transliteratedOtherNames'],
        scope:'A profile alias is discovery only. The full supplied legal name must uniquely match a current registry legal name; former and trading names cannot confirm it'}},
      summary:`The supplied legal name "${input}" was not uniquely confirmed by complete current registry legal-name records. A profile alias, former name or trading name does not establish the requested current legal identity. Supply the current legal name or a LEI; no company or employee count is selected.`};
  }
  if (!registry && io.registryMatch) {
    registry = io.registryMatch.record;
    base.sources.push(io.registryMatch.source);
    base.field_provenance.identity_match = {source:io.registryMatch.source,
      paths:['data.attributes.entity.legalName', 'data.attributes.entity.otherNames', 'data.attributes.entity.transliteratedOtherNames'],
      match:'Complete legal name in a current registry name/language variant; independently linked active Wikidata LEI',
      supplied_name:input, matched_name:currentRegistryNames(registry).find(n => legalNameKey(n.name) === legalNameKey(input))};
  }
  if (io.ambiguities.length) {
    base.sources.push(...io.ambiguities.flatMap(a => a.candidates.map(c => c.source)));
    base.field_provenance.identity_ambiguities = {sources: [...base.sources],
      properties: ['label', 'P1278', 'P856'], scope: 'Multiple distinct matching public records; no entity selected'};
  }
  if (wd) {
    base.company = wd.labels?.en?.value || wd.labels?.nb?.value || input;
    base.wikidata_id = wd.id;
    const wdSource = `https://www.wikidata.org/wiki/${wd.id}`;
    base.sources.push(wdSource);
    base.field_provenance.company = { source: wdSource, property: "label" };
    const score = site => {
      const u = new URL(site);
      return (u.pathname !== "/" && u.pathname !== "" ? 1000 : 0) + (host(site).endsWith(".com") ? 0 : 100) + site.length;
    };
    const sites = officialSites(wd).sort((a, b) => score(a) - score(b));
    base.domain = domain || (sites.length ? host(sites[0]) : null);
    if (base.domain) base.field_provenance.domain = { source: wdSource, property: "P856" };
    const leis = active(wd, "P1278").map(value).filter(v => /^[0-9A-Z]{18}[0-9]{2}$/.test(v));
    if (!registry && leis.length === 1) registry = (await io.get(`${GLEIF}/${leis[0]}`))?.data;
  }
  if (!registry && !domain && !explicitLei && !io.ambiguities.length) {
    const params = {'filter[entity.legalName]':registrySearchName(input),'page[size]':'20'};
    const source = `${GLEIF}?${new URLSearchParams(params)}`;
    const data = await io.get(source);
    let records = Array.isArray(data?.data) ? [...data.data] : null;
    const pages = data?.meta?.pagination?.lastPage || 1;
    if (records && Number.isInteger(pages) && pages > 1 && pages <= 3) {
      for (let page=2; page<=pages; page++) {
        const pageSource = `${GLEIF}?${new URLSearchParams({...params,'page[number]':String(page)})}`;
        const next = await io.get(pageSource);
        base.sources.push(pageSource);
        if (!Array.isArray(next?.data) || next.meta?.pagination?.currentPage !== page) {records=null; break;}
        records.push(...next.data);
      }
    }
    const complete = records && Number.isInteger(data?.meta?.pagination?.total) && data.meta.pagination.total <= records.length;
    const exactRecords = complete ? [...new Map(records.filter(r => legalNameKey(r.attributes?.entity?.legalName?.name) === legalNameKey(input)).map(r => [r.id,r])).values()] : [];
    const canonical = canonicalExactRegistryRecords(exactRecords);
    const exact = canonical.records;
    // An exact brand spelling alone cannot bind a registry entry to a company profile.
    if (exact.length === 1 && !wd) {
      registry = exact[0];
      base.sources.push(source);
      base.field_provenance.identity_match = {source, path:'data.attributes.entity.legalName.name', match:'Unique exact name in the bounded complete registry search; no conflicting company-profile match'};
      if (canonical.duplicates.length) base.field_provenance.duplicate_lei_corrections = {source,
        paths:['data.attributes.registration.status','data.attributes.entity.successorEntity','data.attributes.entity.successorEntities'],
        scope:'Explicit DUPLICATE correction only; same legal name and jurisdiction; canonical record present in the complete search', records:canonical.duplicates};
    }
  }
  // AS/ASA name syntax admits a Norwegian source lookup, not a jurisdiction
  // inference. Only recover an otherwise unresolved name after the existing
  // complete global lookup and profile checks. Conflicts and incomplete global
  // searches already abstain above; no foreign identity is overridden.
  if (!registry && !wd && !domain && !explicitLei && !requestedJurisdiction &&
      !io.ambiguities.length && io.completeGlobalLegalNameSearch && /\s+(?:AS|ASA)$/i.test(input)) {
    base.sources.push(io.completeGlobalLegalNameSearch);
    base.field_provenance.national_name_discovery = {source:io.completeGlobalLegalNameSearch,
      scope:'Complete bounded GLEIF legal-name search selected no exact identity; Norwegian jurisdiction comes from the national record, not the suffix'};
    national = await resolveNorwegianIdentity(input, null, io, legalNameKey);
    base.sources.push(...national.sources);
    if (national.record) return norwegianRegistryAnswer(base, national);
    if (national.candidates?.length) return {...base, identity_status:national.status,
      national_identity_candidates:national.candidates, confidence:0.4,
      summary:`Multiple distinct registered Norwegian legal entities have the exact name "${input}". Supply an organization number or a LEI; no company or employee count is selected.`};
  }
  let ent = registry?.attributes?.entity;
  if (registry && wd && !active(wd, "P1278").some(s => value(s) === (registry.attributes?.lei || registry.id))) {
    // Never combine group staffing with a different subsidiary's LEI.
    registry = null; ent = null;
  }
  if (registry) {
    const legal = deps.gleifRecordSummary(registry, query);
    for (const key of ["legal_name", "lei", "jurisdiction", "entity_status", "registration_status", "legal_form", "last_update", "initial_registration"]) base[key] = legal[key];
    base.company ||= legal.legal_name;
    const hq = ent.headquartersAddress;
    base.headquarters_address = hq ? [hq.city, hq.region, hq.country].filter(Boolean).join(", ") : null;
    const source = `${GLEIF}/${legal.lei}`;
    base.sources.push(source);
    base.field_provenance.legal_name = { source, path: "attributes.entity.legalName.name" };
    base.entity_category = ent.category || null;
    base.legal_address = [ent.legalAddress?.city, ent.legalAddress?.region, ent.legalAddress?.country].filter(Boolean).join(", ") || null;
    const a = registry.attributes || {};
    base.identifiers = {};
    if (a.bic?.length) base.identifiers.bic = a.bic;
    if (a.mic?.length) base.identifiers.mic = a.mic;
    if (a.ocid) base.identifiers.open_corporates_id = a.ocid;
    if (a.spglobal?.length) base.identifiers.sp_global = a.spglobal;
    base.ultimate_parent = null;
    base.parent_status = "not available from this read; no absence inferred";
    // GLEIF advertises either a parent LEI record or a reporting exception.
    // Calling /ultimate-parent unconditionally produces an expected 404 for
    // exceptions and loses the actual public disclosure on every request.
    const links = registry.relationships?.['ultimate-parent']?.links || {};
    const upSource = `${GLEIF}/${legal.lei}/ultimate-parent`;
    const exceptionSource = `${GLEIF}/${legal.lei}/ultimate-parent-reporting-exception`;
    if (links['lei-record'] === upSource) {
      const parent = (await io.get(upSource))?.data;
      const up = parent?.attributes;
      if (up?.lei && parent.id === up.lei && /^[0-9A-Z]{18}[0-9]{2}$/.test(up.lei)) {
        base.ultimate_parent = { lei: up.lei, name: up.entity?.legalName?.name || null };
        base.parent_status = "reported";
        base.sources.push(upSource);
        base.field_provenance.ultimate_parent = {source: upSource, path: 'data.attributes'};
      }
    } else if (links['reporting-exception'] === exceptionSource) {
      const exception = (await io.get(exceptionSource))?.data;
      if (exception?.attributes?.lei === legal.lei) {
        base.parent_reporting_exception = exception.attributes;
        base.parent_status = "reporting exception disclosed; no absence of a parent inferred";
        base.sources.push(exceptionSource);
        base.field_provenance.parent_reporting_exception = {source: exceptionSource, path: 'data.attributes'};
      }
    }
  }
  // Cache the small extracted profile; retaining multi-MB annual HTML per issuer
  // would exceed a Worker's memory budget under diverse traffic.
  const sec = wd ? await cachedIdentity('sec-profile-v6:' + wd.id + ':' + (registry?.id || ''),
    () => secProfile(wd, io, registry), profile => profile?.complete === true) : null;
  if (sec) {
    base.cik = sec.cik;
    base.cik_basis = 'sec_submissions_name_and_identifier_confirmed';
    base.field_provenance.cik = {source:sec.source, path:'cik',
      scope:'SEC submissions identifier and company name confirmed by a successful source read or unexpired source cache'};
    base.industry = sec.industry;
    base.headquarters = sec.headquarters;
    base.sources.push(sec.source);
    if (base.industry) base.field_provenance.industry = { source: sec.source, path: "sicDescription", classification: "SEC SIC" };
    if (base.headquarters) base.field_provenance.headquarters = { source: sec.source, path: "addresses.business", scope: "Principal business address, not registered agent" };
    if (sec.employee) {
      base.employee_count = sec.employee.count;
      base.employee_count_as_of = sec.employee.as_of;
      base.employee_count_scope = sec.employee.scope;
      base.employee_count_approximate = sec.employee.approximate || false;
      base.field_provenance.employee_count = sec.employee;
      base.sources.push(sec.employee.source);
    }
  }
  if (!sec && wd) {
    const candidate = wikidataCik(wd);
    const secUrl = candidate && `https://data.sec.gov/submissions/CIK${candidate.cik}.json`;
    const unavailable = candidate && io.errors.some(e => e.source === secUrl &&
      (e.status === null || [403,429,500,502,503,504].includes(e.status)));
    // Only an actual transport/service failure permits the separately sourced
    // identifier. A successful but conflicting SEC document does not.
    if (unavailable) {
      base.cik = candidate.cik;
      base.cik_basis = 'wikidata_statement_sec_lookup_unavailable';
      base.field_provenance.cik = {source:`https://www.wikidata.org/wiki/${wd.id}`, property:'P5531',
        statement_ids:candidate.statement_ids,
        scope:'Wikidata-stated identifier only; current SEC lookup unavailable, not independent SEC confirmation'};
    }
  }
  if (base.employee_count == null && wd?.id === 'Q2283' && base.lei === 'INR2EJN1ERAN0W5ZP974') {
    const employee = await cachedIdentity('microsoft-official-ar26-employees-v1', () => officialMicrosoftEmployees(io));
    // An issuer archive must not replace a later-period missing SEC count.
    if (employee && (!sec?.report_date || sec.report_date <= employee.as_of)) {
      base.employee_count = employee.count;
      base.employee_count_as_of = employee.as_of;
      base.employee_count_scope = employee.scope;
      base.employee_count_approximate = employee.approximate || false;
      base.field_provenance.employee_count = employee;
      base.sources.push(employee.source);
    }
  }
  if (base.employee_count == null && wd && base.lei && base.legal_name) {
    const employee = archivedEmployeeObservation(wd.id, base.lei, base.legal_name, sec);
    if (employee) {
      base.employee_count = employee.count;
      base.employee_count_as_of = employee.as_of;
      base.employee_count_scope = employee.scope;
      base.employee_count_approximate = employee.approximate || false;
      base.employee_count_basis = employee.basis;
      base.field_provenance.employee_count = employee;
      base.sources.push(employee.source);
    }
  }
  // The Norway entity number is joined from its independently fetched LEI record.
  const org = String(ent?.registeredAs || "").replace(/\s/g, "");
  if (ent?.jurisdiction === "NO" && /^\d{9}$/.test(org)) {
    const source = `${BRREG}/${org}`;
    const no = await io.get(source);
    if (no?.organisasjonsnummer === org && legalNameKey(no.navn) === legalNameKey(ent.legalName?.name)) {
      base.organization_number = no.organisasjonsnummer;
      base.sources.push(source);
      norwegianRegistryLifecycle(base, no, source);
    }
    if (no?.organisasjonsnummer === org && legalNameKey(no.navn) === legalNameKey(ent.legalName?.name) && ["ASA", "AS"].includes(no.organisasjonsform?.kode) && !no.slettedato) {
      if (!domain && no.hjemmeside && host(no.hjemmeside)) {
        base.domain = host(no.hjemmeside);
        base.field_provenance.domain = { source, path: "hjemmeside" };
      }
      if (no.harRegistrertAntallAnsatte === true && Number.isSafeInteger(no.antallAnsatte) && no.antallAnsatte >= 0 && no.antallAnsatte <= 100000000) {
        base.employee_count = no.antallAnsatte;
        base.employee_count_as_of = no.registreringsdatoAntallAnsatteNAVAaregisteret || no.registreringsdatoAntallAnsatteEnhetsregisteret || null;
        base.employee_count_date_kind = "Registry employee-count registration/update date, not a fiscal-period end";
        base.employee_count_scope = "Norwegian legal entity, registry-reported employees; not consolidated group";
        base.field_provenance.employee_count = { source, path: "antallAnsatte", updated: base.employee_count_as_of, date_kind: base.employee_count_date_kind, register_read_at: base.as_of };
      }
      if (no.naeringskode1?.beskrivelse) {
        base.industry = no.naeringskode1.beskrivelse;
        base.field_provenance.industry = { source, path: "naeringskode1.beskrivelse", code: no.naeringskode1.kode, language: "nb", classification: "Norwegian registered industry code" };
      }
    }
  }
  if (wd && (!base.industry || !base.headquarters)) {
    const industries = best(wd, "P452").map(s => value(s).id).filter(Boolean);
    const headquarters = best(wd, "P159").map(s => value(s).id).filter(Boolean);
    const labels = await io.entities([...industries, ...headquarters]).catch(() => null);
    const name = id => labels?.[id]?.labels?.en?.value || labels?.[id]?.labels?.nb?.value;
    if (!base.industry) {
      base.industry = industries.map(name).filter(Boolean).join("; ") || null;
      if (base.industry) base.field_provenance.industry = { source: `https://www.wikidata.org/wiki/${wd.id}`, property: "P452", items: industries };
    }
    if (!base.headquarters) {
      base.headquarters = headquarters.map(name).filter(Boolean).join("; ") || base.headquarters_address || null;
      if (base.headquarters) base.field_provenance.headquarters = { source: `https://www.wikidata.org/wiki/${wd.id}`, property: "P159", items: headquarters };
    }
  }
  base.headquarters ||= base.headquarters_address || null;
  base.found = Boolean(wd || registry);
  base.confidence = base.found ? 0.9 : 0.4;
  base.source = base.sources.join("; ") || "Public identity sources unavailable or ambiguous";
  const staffing = base.employee_count == null ? "Employee count is not verified in the latest available public filing or entity register; no estimate is asserted." :
    `${base.employee_count_approximate ? 'Approximately ' : ''}${base.employee_count.toLocaleString("en-US")} employees (${base.employee_count_date_kind ? "registry updated" : "as of"} ${base.employee_count_as_of || 'date unavailable'}; ${base.employee_count_scope}).`;
  base.summary = base.found ? `${base.company}${base.domain ? ` (${base.domain})` : ""}. Industry: ${base.industry || "not verified"}. Headquarters: ${base.headquarters || "not verified"}. ${staffing}${base.lei ? ` Legal entity: ${base.legal_name}, LEI ${base.lei}, ${base.entity_status}.` : ""}` :
    `No unambiguous public company identity was resolved for "${query}". Supply the full legal name, official domain or LEI; no employee count is guessed.`;
  if (!base.found && io.ambiguities.length) {
    const candidates = io.ambiguities[0].candidates.map(c => `${c.name || c.wikidata_id}${c.leis.length ? ` (LEI ${c.leis.join(', ')})` : ''}`).join('; ');
    base.summary = `The supplied ${domain ? `domain ${domain}` : 'name'} matches multiple distinct public company records: ${candidates}. Supply the full legal name or LEI; no company identity or employee count is selected.`;
  }
  if (base.cik_basis === 'wikidata_statement_sec_lookup_unavailable') {
    base.summary += ` CIK ${base.cik} is stated by Wikidata; the current SEC lookup was unavailable and did not independently confirm it.`;
  }
  if (base.employee_count_basis === 'source_verified_archived_annual_filing_observation') {
    base.summary += ' Employee count is a source-verified archived annual-filing observation, not a current source read or live staffing estimate.';
  }
  if (base.national_registry_deleted_at) {
    base.summary += ` National registry deletion date: ${base.national_registry_deleted_at}; no current workforce or successor-company staffing is asserted.`;
  }
  return base;
}
