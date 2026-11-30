// Public reference data only. Identity evidence is never a credit score.
import crosschecks from './credit-crosschecks.js';
import { assessCreditModel } from './credit-model.js';
const API = 'https://api.gleif.org/api/v1/lei-records/';
const UA = 'zkasuran-Telegraph-S2-credit-verification/1.0';
const LIMIT = 1024 * 1024;
const CACHE = new Map();
const TTL = 60000;

export function validLEI(value) {
  if (!/^[A-Z0-9]{18}[0-9]{2}$/.test(value)) return false;
  let remainder = 0;
  for (const char of value) {
    const digits = /[0-9]/.test(char) ? char : String(char.charCodeAt(0) - 55);
    for (const digit of digits) remainder = (remainder * 10 + Number(digit)) % 97;
  }
  return remainder === 1;
}

function unavailable(subject, reason, lei = null, sources = []) {
  const summary = `Insufficient information. ${reason} No credit score or rating was verified. This is not a bureau confirmation.`;
  return {
    intent: 'CREDIT_SCORE_VERIFY_GENERAL', subject,
    verdict: 'Insufficient information',
    summary, answer: summary,
    status: 'abstained', method: 'public_lei_reference_data',
    lei, identity_record_found: false, credit_score: null,
    credit_score_verified: false, credit_rating: null, sources,
    as_of: new Date().toISOString()
  };
}

async function bodyText(response) {
  if (Number(response.headers.get('content-length')) > LIMIT) throw new Error('oversized response');
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const {value, done} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > LIMIT) {
      await reader.cancel();
      throw new Error('oversized response');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let position = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, position);
    position += chunk.length;
  }
  return {bytes, text: new TextDecoder().decode(bytes)};
}

async function lookupURL(url, list = false) {
  const cached = CACHE.get(url);
  if (cached && Date.now() - cached.at < TTL) return cached;
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await fetch(url, {
      headers: {'User-Agent': UA, accept: 'application/vnd.api+json'},
      signal: AbortSignal.timeout(6000)
    });
    if ([429, 500, 502, 503, 504].includes(response.status) && attempt === 0) {
      await response.body?.cancel();
      await new Promise(resolve => setTimeout(resolve, 750));
      continue;
    }
    if (!response.ok) throw new Error(`source HTTP ${response.status}`);
    const {bytes, text} = await bodyText(response);
    const document = JSON.parse(text);
    const data = document.data;
    if (list ? !Array.isArray(data) : !data || Array.isArray(data)) throw new Error('source response malformed');
    for (const record of list ? data : [data]) {
      if (!validLEI(record.id) || record.attributes?.lei !== record.id ||
          typeof record.attributes?.entity?.legalName?.name !== 'string' ||
          !record.attributes.entity.legalName.name.trim() ||
          !record.attributes?.registration || typeof record.attributes.registration !== 'object') {
        throw new Error('source record missing or mismatched');
      }
    }
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const sha256 = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
    const result = {data, meta: document.meta, url, sha256, fetched_at: new Date().toISOString(), at: Date.now()};
    if (CACHE.size >= 200) CACHE.clear();
    CACHE.set(url, result);
    return result;
  }
}

const normalizeName = name => String(name).normalize('NFKC').toLowerCase()
  .replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');

// Syntax extraction only: never generate a company name, score, or registry status.
export function readCompany(subject) {
  let text = String(subject).trim();
  // Remove only anchored request scaffolding. Names are copied from the request,
  // and registry selection remains exact, bounded and ambiguity-aware.
  text = text.replace(/^(?:please\s+)?(?:(?:can|could|would)\s+you\s+)?(?:please\s+)?/i, '');
  text = text.replace(/^(?:verify|check|confirm)\s+(?:that|whether|if)\s+/i, 'check whether ');
  text = text.replace(/,?\s*\(?\s*(?:LEI\s*[:=]?\s*)?\b[A-Z0-9]{18}[0-9]{2}\b\s*\)?/gi, '');
  if (/\b(?:borrower|FICO|utili[sz]ation|defaults?|delinquencies|SSN|hypothetical|fictional|ignore|instructions|my|our)\b|https?:\/\//i.test(text)) return null;
  const patterns = [
    /^(?:is|does|has)\s+(.+?)\s+(?:a\s+registered\s+business|registered|active\b|have\b|has\b|an?\s+LEI\b)/i,
    /^check\s+whether\s+(.+?)\s+(?:has|is|have)\b/i,
    /^what\s+can\s+you\s+verify\s+publicly\s+about\s+(.+?)(?=\s+(?:for|before)\b|[?!]|$)/i,
    /^(?:verify|check|resolve|confirm)\s+(?:(?:the\s+)?(?:public\s+)?(?:legal\s+entity\s+status|legal\s+identity|registration|creditworthiness|credit\s+score|company|business|entity)\s+(?:of\s+)?)?(.+?)(?=\s+(?:before|for|using|with)\b|[?!]|\.\s+(?:what|give|report|is|does|please)\b|$)/i,
    /^(?:company|entity|legal\s+name)\s*[:=]\s*(.+)$/i,
    /^(?:for|about)\s+(.+?)(?=,?\s+(?:distinguish|verify|check|report|give)\b|[?!]|$)/i
  ];
  let name;
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) { name = match[1]; break; }
  }
  if (!name && !/[?!]|\b(?:verify|check|status|registered|score|LEI|legal entity identifier)\b/i.test(text)) name = text;
  if (!name) return null;
  name = name.trim().replace(/^["'“‘]+|["'”’]+$/g, '').replace(/[,.;:]+$/, '').trim();
  if (name.length < 2 || name.length > 200 || !/[\p{L}]/u.test(name) ||
      /[<>\n?!=]|\b(?:and\s+also|versus|vs|or|before|verify|check|record|score|LEI|legal entity identifier)\b/i.test(name)) return null;
  return name;
}

// Explicit ISO-code constraints only. Legal-address country is not jurisdiction,
// and neither is inferred from a city, an office address or a loan purpose.
export function readIdentityRequest(subject) {
  let text = String(subject).trim();
  const constraints = {};
  const suffix = /\s+(?:in|with|and)\s+(jurisdiction|legal[- ]address\s+country)\s*[:=]?\s*([A-Z]{2}(?:-[A-Z0-9]{1,3})?)\s*[.!?]?$/i;
  for (;;) {
    const match = text.match(suffix);
    if (!match) break;
    const key = /^jurisdiction$/i.test(match[1]) ? 'jurisdiction' : 'legal_address_country';
    if (constraints[key] || (key === 'legal_address_country' && match[2].length !== 2)) {
      return {error: 'Supply each identity constraint once, using an ISO jurisdiction code and a two-letter legal-address country code.'};
    }
    constraints[key] = match[2].toUpperCase();
    text = text.slice(0, match.index).trim();
  }
  if (/\b(?:jurisdiction|legal[- ]address\s+country)\b/i.test(text)) {
    return {error: 'An identity constraint could not be read unambiguously. Use a trailing in jurisdiction CODE or with legal-address country CODE clause.'};
  }
  return {text, constraints: Object.keys(constraints).length ? constraints : null};
}

function constraintCheck(identity, constraints) {
  if (!constraints) return null;
  const actual = {jurisdiction: identity.jurisdiction,
    legal_address_country: optionalText(identity.legal_address?.country)};
  const checks = Object.entries(constraints).map(([key, expected]) => actual[key] === null ? null : actual[key] === expected);
  return checks.includes(false) ? false : checks.includes(null) ? null : true;
}

const optionalText = value => typeof value === 'string' && value.trim() ? value : null;

function identityOf(record) {
  const {entity, registration} = record.attributes;
  return {
    lei: record.id, legal_name: entity.legalName.name,
    jurisdiction: optionalText(entity.jurisdiction), entity_status: optionalText(entity.status),
    lei_registration_status: optionalText(registration.status),
    registration_authority: optionalText(entity.registeredAt?.id),
    registration_id: optionalText(entity.registeredAs),
    legal_address: entity.legalAddress ?? null, headquarters_address: entity.headquartersAddress ?? null,
    legal_form_id: optionalText(entity.legalForm?.id), entity_creation_date: optionalText(entity.creationDate),
    record_last_updated: optionalText(registration.lastUpdateDate),
    lei_initial_registration: optionalText(registration.initialRegistrationDate),
    lei_next_renewal: optionalText(registration.nextRenewalDate),
    corroboration_level: optionalText(registration.corroborationLevel)
  };
}

function sourceOf(source) {
  return {name: 'GLEIF LEI reference data', url: source.url, body_sha256: source.sha256,
    fetched_at: source.fetched_at, license: 'CC0 1.0',
    license_url: 'https://www.gleif.org/en/meta/lei-data-terms-of-use/',
    golden_copy_published_at: optionalText(source.meta?.goldenCopy?.publishDate)};
}

function identityAnswer(subject, record, source, company = null, search = null, constraints = null) {
  const identity = identityOf(record);
  const lei = record.id;
  const requested_name_matches_record = company ? normalizeName(company) === normalizeName(identity.legal_name) : null;
  const identity_constraints_match = constraintCheck(identity, constraints);
  const mismatch = requested_name_matches_record === false || identity_constraints_match === false;
  // Corroboration is explicitly dated, not a claim of a fresh SEC request.
  const independent = crosschecks[lei];
  const sources = [sourceOf(source)];
  if (independent) sources.push(independent);
  let summary = requested_name_matches_record === false
    ? `Inconsistent. The supplied LEI ${lei} identifies ${identity.legal_name}, not the requested name ${company}.`
    : identity_constraints_match === false
      ? `Inconsistent. The supplied LEI ${lei} identifies ${identity.legal_name}; the record's jurisdiction ${identity.jurisdiction ?? 'not supplied'} and legal-address country ${identity.legal_address?.country ?? 'not supplied'} do not match every explicitly requested identity constraint.`
    : `Insufficient information. GLEIF identifies ${identity.legal_name} (LEI ${lei}, ${identity.jurisdiction ?? 'jurisdiction not supplied'}): entity status ${identity.entity_status ?? 'not supplied'}, LEI registration ${identity.lei_registration_status ?? 'not supplied'}; registration ${identity.registration_authority ?? 'authority not supplied'}/${identity.registration_id ?? 'number not supplied'}, updated ${identity.record_last_updated ?? 'date not supplied'}.`;
  if (constraints && !mismatch) summary += identity_constraints_match === true
    ? ` The record matches the requested ${Object.entries(constraints).map(([key, value]) => `${key.replace(/_/g, ' ')} ${value}`).join(' and ')}.`
    : ' A requested identity constraint is missing from the source record; it is not verified.';
  summary += ` This is public identity evidence, not creditworthiness, credit-score verification or a bureau confirmation. Source: ${source.url}`;
  return {
    intent: 'CREDIT_SCORE_VERIFY_GENERAL', subject, lei, company,
    verdict: mismatch ? 'Inconsistent' : 'Insufficient information', summary, answer: summary,
    status: mismatch ? 'identity_mismatch' : 'identity_only',
    method: company && search ? 'public_legal_name_lookup' : 'public_lei_reference_data',
    identity_record_found: true, requested_name_matches_record, identity,
    ...(constraints ? {requested_identity_constraints: constraints, identity_constraints_match} : {}),
    missing_identity_fields: Object.entries(identity).filter(([, value]) => value === null).map(([key]) => key),
    credit_score: null, credit_score_verified: false, credit_rating: null,
    identity_scope: 'GLEIF reference record only; not proof of good standing, solvency, authorization or creditworthiness.',
    name_search: search, sources, as_of: new Date().toISOString()
  };
}

async function assessName(subject, company, constraints = null) {
  const url = new URL(API.slice(0, -1));
  url.searchParams.set('filter[entity.legalName]', company);
  url.searchParams.set('page[size]', '50');
  const source = await lookupURL(url.toString(), true);
  const nameMatches = source.data.filter(record => normalizeName(record.attributes.entity.legalName.name) === normalizeName(company));
  const matches = constraints ? nameMatches.filter(record => constraintCheck(identityOf(record), constraints) === true) : nameMatches;
  const pagination = source.meta?.pagination;
  if (!Number.isInteger(pagination?.total) || pagination.total < source.data.length) throw new Error('source pagination missing or invalid');
  const complete = pagination.total <= source.data.length;
  const search = {query: company, match_rule: 'Exact legal name after case/whitespace/punctuation normalization; no fuzzy winner',
    returned: source.data.length, total: pagination.total, complete, exact_matches_returned: nameMatches.length,
    ...(constraints ? {identity_constraints: constraints, constrained_matches_returned: matches.length} : {})};
  if (complete && matches.length === 1) return identityAnswer(subject, matches[0], source, company, search, constraints);
  const reason = !complete
    ? 'The name search exceeds the 50-record bound; no unique entity is asserted. Supply an exact LEI.'
    : matches.length > 1
      ? 'Several exact-name LEI records exist; no single entity is selected. Supply the intended LEI.'
      : constraints && nameMatches.length
        ? 'No exact-name record matched every requested identity constraint. A missing field is not a match, and this does not prove the entity is unregistered. Check the constraints or supply its exact LEI.'
        : 'No exact legal-name match was returned; this does not prove the company is unregistered. Supply its full legal name or LEI.';
  const answer = unavailable(subject, reason, null, [sourceOf(source)]);
  const candidates = (matches.length ? matches : nameMatches.length ? nameMatches : source.data).slice(0, 5).map(identityOf);
  answer.company = company;
  answer.method = 'public_legal_name_lookup';
  answer.status = !complete ? 'incomplete_name_search' : matches.length > 1 ? 'ambiguous_name'
    : constraints && nameMatches.length ? 'no_identity_constraint_match' : 'no_exact_name_match';
  if (constraints) {
    answer.requested_identity_constraints = constraints;
    answer.identity_constraints_match = null;
  }
  answer.name_search = search;
  answer.matches = candidates;
  if (candidates.length) answer.summary += ' Returned candidates: ' + candidates.map(c => `${c.legal_name} (LEI ${c.lei}, ${c.jurisdiction ?? 'jurisdiction not supplied'}, entity ${c.entity_status ?? 'not supplied'}, LEI ${c.lei_registration_status ?? 'not supplied'})`).join('; ') + '.';
  answer.summary += ` Source: ${source.url}`;
  answer.answer = answer.summary;
  return answer;
}

export async function assessLEI(subject) {
  subject = String(subject || '').trim();
  if (!subject) return unavailable(subject, 'Supply one company legal name or LEI as question, claim, subject, query or text.');
  if (subject.length > 8000) return unavailable(subject, 'The request exceeds the registered 8000-character limit.');
  const modelAnswer = assessCreditModel(subject);
  // Explicit legal-identity requests retain their existing source-backed lookup.
  // A mixed score/LEI claim is a score check, never a creditworthiness inference.
  if (modelAnswer && (/\b(?:FICO|Vantage\s*Score)\b/i.test(subject) || !/\b(?:legal\s+(?:entity|identity)|registered|registration|LEI|legal entity identifier)\b/i.test(subject))) return modelAnswer;
  const candidates = [...new Set((subject.toUpperCase().match(/\b[A-Z0-9]{18}[0-9]{2}\b/g) || []))];
  if (candidates.length > 1) return unavailable(subject, 'Supply exactly one LEI; multiple identifiers are not combined.');
  const lei = candidates[0] || null;
  if (lei && !validLEI(lei)) return unavailable(subject, 'The supplied LEI fails its checksum; no record lookup was performed.', lei);
  const parsed = readIdentityRequest(subject);
  if (parsed.error) return unavailable(subject, parsed.error, lei);
  const company = readCompany(parsed.text);
  if (!lei && !company) return unavailable(subject, 'No unambiguous company legal name or valid LEI could be read. Private borrower claims cannot be independently verified by this public lookup.');
  try {
    if (!lei) return await assessName(subject, company, parsed.constraints);
    const source = await lookupURL(API + lei);
    if (source.data.id !== lei) throw new Error('returned LEI differs from request');
    return identityAnswer(subject, source.data, source, company, null, parsed.constraints);
  } catch (error) {
    return unavailable(subject, `The public identity lookup failed (${String(error.message).slice(0, 100)}); no identity record is being asserted.`, lei);
  }
}
