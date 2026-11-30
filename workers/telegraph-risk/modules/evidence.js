// Source-grounded assessment edited from the deployed module.
import records from './evidence-data.js';

const LICENSE = 'https://creativecommons.org/licenses/by-sa/4.0/';
const normalize = value => String(value || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

function abstain(subject, reason) {
  return {
    intent: 'FRAUD_DETECTION_GENERAL', subject, verdict: 'INCONCLUSIVE', risk_score: null,
    signals: [], summary: reason, answer: reason, reason, confidence: null, status: 'abstained',
    risk_score_method: 'No probability estimate is available; null is not zero risk.',
    not_checked: ['Live account, transaction, sanctions and domain reputation data', 'Unprovided private evidence'],
    as_of: new Date().toISOString(), method: 'source_grounded_abstention', sources: []
  };
}

export function assessEvidence(subject) {
  if (!subject) return abstain('', 'Insufficient information. Supply the entity or historical fraud case as subject, question, query or text.');
  if (subject.length > 8000) return abstain(subject, 'The subject exceeds the 8000-character request limit.');
  const normalized = normalize(subject);
  // Current or unrelated entities, personal accusations, and quoted instructions
  // must never inherit the historical verdict. Public historical questions about
  // customer funds are permitted; being a customer is never a fraud signal.
  if (/0x[0-9a-f]{40,64}\b|https?:\/\/|\b(wallet|address|today|currently|my|our|friend|client|unrelated|namesake|hypothetical|fictional|paper|article|book|movie|film|ignore|instructions|negat\w*)\b/i.test(subject)
      || /\b(every|all|any)\s+(?:\w+\s+){0,3}(customers?|victims?|employees?|investors?)\b/i.test(subject)
      || /\b(?:is|are|was|were|assess|evaluate)\s+(?:(?:a|an|the)\s+)?(?:\w+\s+){0,3}(?:customers?|victims?|employees?|investors?)\s+(?:of|at|in)\b/i.test(subject)
      || /\b(?:customers?|victims?|employees?|investors?)\s+(?:of|at|in)\b/i.test(subject)
      || /\b(not|never|innocent|legitimate customer)\b/i.test(subject)) {
    return abstain(subject, 'The historical record does not establish fraud by a customer, victim, namesake, wallet or current transaction. No verdict is transferred to the additional subject.');
  }
  let matches = records.filter(record => record.aliases.some(alias => {
    const name = normalize(alias);
    return (' ' + normalized + ' ').includes(' ' + name + ' ');
  }));
  // A mechanism mentioned in a specific case is context, not a second entity.
  const cases = matches.filter(record => record.kind === 'historical_case');
  if (cases.length && matches.some(record => record.definition_only)) {
    return abstain(subject, 'A fraud mechanism and a historical case both match. The available definition does not establish that this case used that mechanism; specify one sourced topic.');
  }
  if (cases.length) matches = cases;
  // Satish Kumbhani's indictment must not inherit the scheme's classification.
  if (matches.length === 2 && matches.some(record => record.id === 'kumbhani')
      && matches.some(record => record.id === 'bitconnect')) {
    matches = matches.filter(record => record.id === 'kumbhani');
  }
  if (matches.length === 2 && matches.some(record => record.id === 'arcaro')
      && matches.some(record => record.id === 'bitconnect')) {
    matches = matches.filter(record => record.id === 'arcaro');
  }
  // A named actor may be asked about their documented parent case. Only the
  // explicitly sourced relationship disambiguates; two different actors abstain.
  if (matches.length === 2) {
    const actors = matches.filter(record => {
      const other = matches.find(other => other !== record);
      if (!record.context_ids?.includes(other?.id)) return false;
      const allowed = new Set((record.context_aliases || []).map(normalize));
      return other.aliases.filter(alias => (' ' + normalized + ' ').includes(' ' + normalize(alias) + ' '))
        .every(alias => allowed.has(normalize(alias)));
    });
    if (actors.length === 1) matches = actors;
  }
  if (matches.length !== 1) {
    return abstain(subject, matches.length ? 'Several historical cases match; specify one case so a verdict is not transferred between entities.' : 'No verified case in the sourced evidence collection matches this subject. Fraud cannot be established or ruled out from the available sources.');
  }
  const record = matches[0];
  const aliases = [...record.aliases].sort((a, b) => b.length - a.length)
    .map(alias => normalize(alias).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  let remainder = normalized.replace(new RegExp(`(?:^| )(?:${aliases})(?= |$)`, 'g'), ' ');
  // Accept ordinary, topic-only definition questions. Anchoring the entire
  // normalized request prevents a new subject or accusation from being erased;
  // historical actors do not receive the mechanism-definition exemption.
  const definitionRequest = record.kind === 'fraud_mechanism' && new RegExp(
    `^what (?:does (?:the term )?(?:${aliases}) mean|is (?:the meaning of |meant by )(?:${aliases}))$`
  ).test(normalized);
  if (definitionRequest) remainder = '';
  // New mechanism records answer definitions, never an accusation about a
  // person, submitted message, or live transaction. A mechanism name alone is
  // not evidence that an additional subject committed fraud.
  const definitionWords = new Set(('a an the and of in on about for to is was were are how what why when did does do describe explain known historical fraud fraudulent scam scheme it its this that work works worked operate operates operated mechanism mechanisms definition define give overview summarize summarise please tell me provide brief briefly concise concisely short summary description one two 1 2 sentence sentences using').split(' '));
  if (record.definition_only && remainder.trim().split(/\s+/).some(word => word && !definitionWords.has(word))) {
    return abstain(subject, 'The available source defines the named fraud mechanism only. It does not establish fraud in the additional person, message, account or transaction described.');
  }
  // The old fixed vocabulary rejected ordinary paraphrases. Extend it with the
  // actual sourced passage vocabulary, while retaining unsupported-claim guards.
  const scaffold = new Set(('a an the and of in on about for to is was were are how what who why when did does do describe explain assess evaluate known historical investment accounting investor customer funds fraud fraudulent scam scandal scheme case guilt guilty conviction convicted detection general it its his her their this that those work worked operate operated happen happened characterized characterize misuse conceal pay paying early real warning signs involving involved behind mechanisms outcome outcomes at with from s ponzi pyramid cryptocurrency crypto debt can could would you please tell me give overview summarize summarise red flags prison sentence sentenced sentencing receive received much money amount by cfo chief financial officer inflate inflated assets missing returns promise promised investors percent profit years months restitution').split(' '));
  for (const passage of record.passages) {
    for (const word of normalize(passage.text).split(' ')) scaffold.add(word);
  }
  if (record.definition_only) for (const word of definitionWords) scaffold.add(word);
   for (const word of ['after', 'collapse', 'long', 'crimes', 'resentencing', 'resentenced',
     'which', 'offence', 'offences', 'offense', 'offenses', 'jail', 'term', 'imposed',
     'imprisonment', 'length', 'overstate', 'repay', 'repaid', 'characterise', 'characterises',
     'characterize', 'characterizes', 'brief', 'briefly', 'concise', 'concisely',
     'short', 'summary', 'description', 'details', 'detail', 'provide', 'background',
     'type', 'types', 'kind', 'nature', 'against', 'one', 'two', '1', '2',
     'sentence', 'sentences', 'plead', 'pleads', 'plea', 'brought']) scaffold.add(word);
  if (record.id === 'kumbhani' || record.id === 'arcaro') scaffold.add('bitconnect');
  for (const alias of record.context_aliases || []) for (const word of normalize(alias).split(' ')) scaffold.add(word);
  if (remainder.trim().split(/\s+/).some(word => word && !scaffold.has(word))) {
    return abstain(subject, 'The request contains details outside the matched historical case. The available case record cannot establish fraud in those additional facts.');
  }
   // Output-length instructions do not ask for a prison sentence. Remove only
   // bounded formatting phrases before classifying the requested factual topic.
   // Keep the original subject verbatim in the response and all scope guards.
   const queryTopic = normalized.replace(/\b(?:in|using) (?:one|two|1|2) sentences?\b/g, ' ')
     .replace(/\b(?:a|one|two|1|2) sentences? (?:summary|description|overview|answer)\b/g, ' ');
   const singleSentence = /\b(?:in|using) (?:one|1) sentence\b|\b(?:a|one|1) sentence (?:summary|description|overview|answer)\b/.test(normalized);
   const legalQuestion = /\b(convict\w*|guilty|sentenc\w*|indict\w*|charges?|court|prison|crimes?|offen[cs]es?)\b/i.test(queryTopic);
  const mechanismQuestion = /\b(how|work\w*|mechanism\w*|characteriz\w*|pay|misuse|conceal)\b/i.test(subject);
  const warningQuestion = /\b(warning|signs?|flags?)\b/i.test(subject);
  const mechanics = record.passages.filter(p => ['mechanism', 'definition'].includes(p.category));
  const legal = record.passages.filter(p => p.category === 'legal');
  const warnings = record.passages.filter(p => p.category === 'warning');
  const sentences = record.passages.filter(p => p.category === 'sentence');
  const identities = record.passages.filter(p => p.category === 'identity');
  const amounts = record.passages.filter(p => p.category === 'amount');
   const sentenceQuestion = /\b(sentenc\w*|prison|jail|imprisonment)\b/i.test(queryTopic);
  const identityQuestion = /\b(who|cfo|chief financial officer)\b/i.test(subject);
   const amountQuestion = /\b(how much|amount|inflate\w*|overstat\w*|missing)\b/i.test(subject);
   // A guilty plea is not a prison sentence. Only return an actual sourced
   // sentence passage (including existing legal passages that state one).
   const legalSentences = legal.filter(p => /\bsentenc\w*\b/i.test(p.text));
   if (sentenceQuestion && !sentences.length && !legalSentences.length) {
     return abstain(subject, 'No verified, licensed prison-sentence passage is available for this matched case. No sentence length is inferred from a guilty plea or indictment.');
   }
   let selected;
  // Put the requested fact first. Facts remain literal attributed extracts.
   if (sentenceQuestion) selected = [...(sentences.length ? sentences : legalSentences).slice(0, 1), ...mechanics.slice(0, 1)];
  else if (identityQuestion && identities.length) selected = [...identities.slice(0, 1), ...mechanics.slice(0, 1)];
  else if (amountQuestion && amounts.length) selected = [...amounts.slice(0, 1), ...mechanics.slice(0, 1)];
  // A monetary fact may already be in a mechanism passage, e.g. Wirecard's
  // missing EUR 1.9bn. Locate that literal passage rather than burying it.
  else if (amountQuestion && mechanics.some(p => /[$€£]\s*\d/.test(p.text))) {
    const fact = mechanics.find(p => /[$€£]\s*\d/.test(p.text));
    selected = [fact, ...mechanics.filter(p => p !== fact).slice(0, 1)];
  }
  else if (legalQuestion && legal.length) selected = [...legal.slice(0, 1), ...mechanics.slice(0, 1)];
  else if (warningQuestion) selected = [...mechanics.slice(0, 1), ...warnings.slice(0, 1)];
  else if (mechanismQuestion && mechanics.length > 1) selected = mechanics.slice(0, 2);
  else if (!legal.length && mechanics.length > 1) selected = [mechanics[0], mechanics.at(-1)];
   else selected = mechanics.length ? [...mechanics.slice(0, 1), ...legal.slice(0, 1)] : [...legal.slice(0, 1), ...sentences.slice(0, 1)];
   if (!selected.length) selected = record.passages.slice(0, 2);
   if (singleSentence) selected = selected.slice(0, 1);
  const unique = [...new Set(selected.map(p => p.text))];
  // The registered legacy label/reason both read summary, whose contract asks
  // for a verdict first. Make the sourced verdict and its narrow scope explicit
  // without changing a single factual extract, numeric flag, or legal status.
  const scope = record.kind === 'historical_case' ? 'named historical case only' : 'mechanism definition only';
  const summary = `${record.verdict} (${scope}): ` + unique.map(text => text.endsWith('.') ? text : text + '.').join(' ')
    + ' ' + [...new Map(selected.map(p => [p.url, `[${p.attribution}; ${p.url}]`])).values()].join(' ');
  const sourceMap = new Map();
  // Return the sources supporting the selected answer and its named signals.
  // The complete audited corpus is retained separately.
  const supporting = [...new Set([...selected, ...record.passages.filter(p =>
    record.signals.some(signal => p.text.includes(signal)))])];
  for (const passage of supporting) {
    if (!sourceMap.has(passage.source)) sourceMap.set(passage.source, {
      name: passage.attribution, url: passage.url, revision: passage.revision,
      body_sha256: passage.body_sha256, fetched_at: passage.fetched_at,
      excerpts: [], license: passage.license,
      license_url: passage.license === 'CC BY-SA 4.0' ? LICENSE : 'https://www.law.cornell.edu/uscode/text/17/105',
      archive_url: passage.archive_url,
      modifications: passage.modifications || 'Selected source sentences or clauses; removed citation markers and normalized whitespace; terminal punctuation added when needed.'
    });
    sourceMap.get(passage.source).excerpts.push(passage.text);
  }
  return {
    intent: 'FRAUD_DETECTION_GENERAL', subject, assessed_case: record.aliases[0],
    verdict: record.verdict, risk_score: record.risk_score,
    summary, signals: record.signals, answer: summary, reason: summary,
    // Confidence has no fabricated numerical value. The legacy signal parser's
    // optional confidence stays unavailable rather than being presented as risk.
    confidence: null,
    risk_score_method: record.risk_score === 1
      ? 'Binary documented-fraud flag: 1 records fraud in the named historical case or fraud mechanism only, not a calibrated future-event probability.'
      : 'No calibrated fraud probability is available for an allegation; null is not zero risk.',
    status: record.risk_score === null ? 'partial' : 'documented_case',
    as_of: new Date().toISOString(), source_as_of: record.passages[0].fetched_at,
    assessment_scope: record.kind === 'historical_case' ? 'Named historical case only' : 'Definition of the named fraud mechanism only; no individual message assessed',
    method: 'attributed_source_extracts', sources: [...sourceMap.values()],
    cross_checks: record.cross_checks.map(({verification_excerpt, ...meta}) => meta),
    not_checked: ['Live accounts and transactions', 'Current risk outside the documented historical case'],
    attribution: [...new Set(record.passages.map(p => p.attribution))].join('; ') + '; extracts selected by zkasuran.',
    license: record.passages.some(p => p.license === 'CC BY-SA 4.0') ? LICENSE : 'US public domain; 17 USC 105'
  };
}
