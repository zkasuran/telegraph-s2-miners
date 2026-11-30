// Selected human-authored CC BY-SA 4.0 documentary clauses, not inferred risk labels.
const SOURCE = 'https://en.wikipedia.org/w/index.php?title=2021_Suez_Canal_obstruction&oldid=1381693159';
const SHA = 'd50b41869010584af6114771b0faa705491fd2163e6a16d053c9c55618212915';
const FETCHED = '2026-11-14T01:27:02.681892+00:00';
const REOPEN = 'https://www.cnbc.com/2021/03/29/suez-canal-traffic-resumes-after-cargo-ship-ever-given-is-removed.html';
const BLOCKAGE = 'https://www.theguardian.com/world/2021/mar/24/huge-container-ship-blocks-suez-canal-evergreen';
const FACTS = [
  {kind: 'blockage_duration', topic: /\b(?:blockage duration|duration of (?:the )?(?:blockage|obstruction)|how (?:long|many days))\b/i,
    statement: 'The Suez Canal was blocked for six days from 23 to 29 March 2021 by the Ever Given, a container ship that had run aground in the canal.',
    paragraph: 1, cross: 'https://www.theguardian.com/world/2021/jul/05/ever-given-ship-that-blocked-the-suez-canal-to-be-released-after-settlement-agreed'},
  {kind: 'single_channel_obstruction', topic: /\b(?:parallel channel|parallel bypass|two-channel|bypass channel)\b/i,
    statement: 'The obstruction occurred south of the two-channel section of the canal, so other ships could not pass.',
    paragraph: 1, cross: BLOCKAGE},
  {kind: 'qualified_grounding_cause', topic: /\b(?:weather|technical or human errors?|grounding cause|cause of (?:the )?grounding)\b/i,
    statement: 'Admiral Osama Rabie, SCA chairman, told a press conference that weather conditions were "not the main reasons" for the ship\'s grounding, adding that "there may have been technical or human errors", and that all factors would be investigated.',
    paragraph: 15, cross: REOPEN},
  {kind: 'navigation_suspension', topic: /\b(?:navigation suspension|suspended navigation|suspension of navigation)\b/i,
    statement: 'On 25 March, the Suez Canal Authority (SCA) suspended navigation through the canal until Ever Given could be refloated.',
    paragraph: 11, cross: 'https://www.bbc.com/news/world-middle-east-56522178'},
  {kind: 'navigation_resumption', topic: /\b(?:navigation|shipping|traffic)\s+(?:resum(?:e|ed|ption)|reopen(?:ed|ing)?)\b|\b(?:resume|resumed|resumption)\s+(?:of\s+)?(?:shipping|navigation|traffic)\b/i,
    statement: 'The SCA allowed shipping to resume at 19:00 EGY (17:00 UTC).',
    paragraph: 2, cross: REOPEN},
  {kind: 'backlog_clearance', topic: /\bbacklog\b[\s\S]*\b(?:clear(?:ed|ance)?|end(?:ed)?)\b|\b(?:clear(?:ed|ance)?|end(?:ed)?)\b[\s\S]*\bbacklog\b/i,
    statement: 'The backlog of ships delayed by the blockage was finally cleared by 3 April.',
    paragraph: 19, cross: 'https://www.theguardian.com/world/2021/apr/03/suez-canal-blockage-last-ships-expected-to-pass-through-today'},
  {kind: 'cape_diversion', topic: /\bCape of Good Hope\b|\b(?:diversion|alternative) route\b/i,
    statement: 'The default alternative route for maritime traffic between Asia and Europe is to go around Africa via the Cape of Good Hope, a trip which can add up to two weeks to journey time, with this alternative having been taken by some ships.',
    paragraph: 33, cross: 'https://www.bbc.com/news/world-middle-east-56559904'},
  {kind: 'downstream_port_congestion', topic: /\b(?:European ports?|knock-on congestion|downstream port congestion|port bunching)\b/i,
    statement: 'Knock-on effects were equally noticeable in several European ports: despite ports anticipating delays and using the week-long lull of the Ever Given blockage to prepare, many had difficulties handling the sudden spike in traffic.',
    paragraph: 32, cross: 'https://www.cnbc.com/2021/03/29/suez-canal-is-moving-but-the-supply-chain-impact-could-last-months.html'},
];

export function suezEvidence(subject) {
  if (typeof subject !== 'string' || !/\bSuez Canal\b/i.test(subject) || !/\bEver Given\b/i.test(subject)) return null;
  // Explicit retrospective scope prevents a historical incident becoming live lane status.
  if (!/\b2021\b/.test(subject) || !/\b(?:historical|documented|retrospective)\b/i.test(subject)) return null;
  const years = [...subject.matchAll(/\b\d{4}\b/g)].map(m => m[0]);
  if (years.some(y => y !== '2021')) return null;
  if (/\b(?:today|tomorrow|yesterday|current|currently|now|next|latest|live|forecast|predict|hypothetical|suppose|assume)\b/i.test(subject)) return null;
  // Single documentary facts cannot attest a requested point-in-time status/window.
  if (/\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}:\d{2}\b|\b\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan\w*|Feb\w*|Mar\w*|Apr\w*|May|Jun\w*|Jul\w*|Aug\w*|Sep\w*|Oct\w*|Nov\w*|Dec\w*)\b|\b(?:Jan\w*|Feb\w*|Mar\w*|Apr\w*|May|Jun\w*|Jul\w*|Aug\w*|Sep\w*|Oct\w*|Nov\w*|Dec\w*)\s+\d{1,2}\b/i.test(subject)) return null;
  if (/\b(?:not|excluding|except|avoid(?:s|ing)?)\s+(?:the\s+)?Suez\b/i.test(subject)) return null;
  const matches = FACTS.filter(f => f.topic.test(subject));
  if (matches.length !== 1) return null;
  const fact = matches[0];
  return {
    intent: 'SHIPMENT_DELAY_RISK', verdict: 'Insufficient Information', error: false,
    summary: `${fact.statement} Insufficient information for a shipment-specific delay grade or probability.`,
    factors: [{kind: fact.kind, source_extract: fact.statement, source_paragraph_index: fact.paragraph,
      event_year: 2021, applicability: 'Historical documentary fact, not verified exposure of a particular shipment.'}],
    model: 'none', detail: 'Selected historical public source evidence; no language-model provider was invoked.',
    provider_diagnostics: {invoked: false, reason: 'documented_historical_suez_evidence'},
    source: SOURCE, source_sha256: SHA, as_of: FETCHED, cross_check_source: fact.cross,
    attribution: 'Wikipedia contributors, 2021 Suez Canal obstruction; selected sentences with reference superscripts removed, CC BY-SA 4.0.',
    license: 'https://creativecommons.org/licenses/by-sa/4.0/',
    missing_fields: {risk_level: 'No shipment-specific source-issued grade.', delay_probability: 'No calibrated shipment-delay probability.'},
    scope: 'Historical 2021 documentary evidence only, not live tracking, a point-in-time access guarantee, a delivery commitment or a shipment outcome.'
  };
}
