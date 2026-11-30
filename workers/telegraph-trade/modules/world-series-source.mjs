// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Facts: Retrosheet permissive-use notice and Wikipedia CC BY-SA 4.0.
import sourceText from './world-series-verified.json';
const archive = JSON.parse(sourceText);
const byYear = new Map(archive.records.map(r => [r.year, r]));
const norm = s => String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const end = s => s.trim().replace(/[?.!]+$/, '');
function unresolved(event, reason, sources=[]) {
  return {event, outcome:'unresolved', resolved:false, winner:null, resolved_at:null, sources,
    summary:`Unresolved. ${reason}`, intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',
    answered_from:'source-checked-world-series-abstention', as_of:new Date().toISOString()};
}
function edition(topic) {
  const m=topic.match(/^(?:the )?(?:(\d{4}) (?:MLB |Major League Baseball |baseball )?World Series|(?:MLB |Major League Baseball |baseball )?World Series (?:in |of )?(\d{4}))$/i);
  return m ? Number(m[1] || m[2]) : null;
}
function team(record, candidate) {
  // A grammatical definite article is not part of a finalist's identity.
  // Match the remaining complete name against edition-local sourced aliases.
  const key=norm(candidate).replace(/^the /, '');
  const matches=Object.entries(record.aliases).filter(([,aliases]) => aliases.some(alias => norm(alias)===key));
  return matches.length===1 ? matches[0][0] : null;
}
export function worldSeriesDatabase() { return archive; }
export function resolveWorldSeries(event) {
  if (typeof event!=='string' || !/\bWorld Series\b/i.test(event)) return null;
  if (event.length>300 || /[\x00-\x1f]/.test(event)) return unresolved(event,'A bounded complete textual question is required.');
  let text=end(event), date=null, m;
  if ((m=text.match(/^(.+) on (\d{4}-\d{2}-\d{2})$/i))) { text=m[1];date=m[2]; }
  let topic, candidate=null, opponent=null, negative=false, kind='result', amount=null, seriesScore=null, comparator=null;
  if ((m=text.match(/^(?:Who won|What was the (?:result|outcome) of) (?:the )?(.+)$/i))) topic=m[1];
  else if ((m=text.match(/^Was (?:the )?(.+?) (not )?won by (.+)$/i))) {
    topic=m[1];negative=Boolean(m[2]);candidate=m[3];kind='win';
  } else if ((m=text.match(/^(?:Did|Will) (?:the )?(.+?) (not )?(?:last|take) (exactly|at least|at most|more than|fewer than|less than) (\d+) games$/i))) {
    topic=m[1];negative=Boolean(m[2]);comparator=m[3].toLowerCase();amount=Number(m[4]);kind='games-count';
  } else if ((m=text.match(/^(?:Did|Has|Will) (.+?) (not )?(?:sweep|swept) (?:the )?(.+)$/i))) {
    candidate=m[1];negative=Boolean(m[2]);topic=m[3];kind='team-sweep';
  } else if ((m=text.match(/^(?:Did|Has|Will) (.+?) (not )?(?:win|won) (?:the )?(.+) in (\d+) games$/i))) {
    candidate=m[1];negative=Boolean(m[2]);topic=m[3];amount=Number(m[4]);kind='win-in-games';
  } else if ((m=text.match(/^(?:Did|Has|Will) (.+?) (not )?(?:win|won) (?:the )?(.+) (\d+)[\u2013-](\d+)$/i))) {
    candidate=m[1];negative=Boolean(m[2]);topic=m[3];seriesScore=[Number(m[4]),Number(m[5])];kind='win-series-score';
  } else if ((m=text.match(/^(?:Did|Will) (.+?) (not )?(beat|defeat|lose to) (.+?) in (?:the )?(.+)$/i))) {
    candidate=m[1];negative=Boolean(m[2]);kind=m[3].toLowerCase()==='lose to'?'lose':'win';opponent=m[4];topic=m[5];
  } else if ((m=text.match(/^(?:Did|Has|Will) (.+?) (not )?(win|won|lose|lost) (?:the )?(.+)$/i))) {
    candidate=m[1];negative=Boolean(m[2]);kind=/^los/i.test(m[3])?'lose':'win';topic=m[4];
  } else if ((m=text.match(/^Was (?:the )?(.+) a sweep$/i))) { topic=m[1];kind='sweep'; }
  else if ((m=text.match(/^How many games were played in (?:the )?(.+)$/i))) {topic=m[1];kind='games-played';}
  else if (edition(text)!==null) topic=text;
  else return unresolved(event,'The complete World Series proposition is not supported; no condition, game number, settlement rule or polarity is dropped.');
  if ((amount!==null && !Number.isSafeInteger(amount)) || seriesScore?.some(n=>!Number.isSafeInteger(n)))
    return unresolved(event,'An exact safely representable integer games count is required.');
  const year=edition(topic);
  if (year===null) return unresolved(event,'Name a single World Series edition with an exact year; all additional conditions must be supported.');
  const r=byYear.get(year);
  if (!r) return unresolved(event,'No independently agreeing archived World Series result is available for that edition.');
  // The source's last-date range can be a game-start date, not completion time.
  // Unknown dates (notably the 2025 midnight boundary) never settle a dated claim.
  if (date && (!r.date_agrees || r.resolved_at!==date)) return unresolved(event,'The stated date is not an independently agreeing series completion calendar day.',r.sources);
  const claimed=candidate ? team(r,candidate) : null;
  const against=opponent ? team(r,opponent) : null;
  if (candidate && !claimed) return unresolved(event,'The contender does not match one unique sourced finalist or its edition-local nickname.',r.sources);
  if (opponent && (!against || against===claimed)) return unresolved(event,'Both opponents must match the two distinct sourced finalists.',r.sources);
  let yes=true;
  if (kind==='win') yes=claimed===r.winner;
  else if (kind==='lose') yes=claimed===r.runner_up;
  else if (kind==='win-in-games') yes=claimed===r.winner && r.games_played===amount;
  else if (kind==='win-series-score') yes=claimed===r.winner && seriesScore[0]===r.series_wins[r.winner] && seriesScore[1]===r.series_wins[r.runner_up];
  else if (kind==='sweep') yes=r.series_wins[r.runner_up]===0;
  else if (kind==='team-sweep') yes=claimed===r.winner && r.series_wins[r.runner_up]===0;
  else if (kind==='games-count') {
    const n=r.games_played;
    yes=comparator==='exactly'?n===amount:comparator==='at least'?n>=amount:comparator==='at most'?n<=amount:
      comparator==='more than'?n>amount:n<amount;
  }
  if (negative) yes=!yes;
  const detail=`${r.winner} won the ${r.title}, defeating ${r.runner_up} ${r.series_wins[r.winner]}-${r.series_wins[r.runner_up]} in series games (${r.games_played} games played).`;
  return {event, outcome:yes?'yes':'no', resolved_yes:yes, resolved:true, winner:r.winner,
    runner_up:r.runner_up, participants:[r.winner,r.runner_up], resolved_at:r.resolved_at,
    event_date:r.resolved_at, year:r.year, series_wins:r.series_wins, games_played:r.games_played,
    score_unit:'series games won, not single-game runs', predicate:kind, negated:negative,
    ...(candidate?{contender:claimed}:{}), ...(opponent?{opponent:against}:{}),
    ...(date?{date_constraint:date}:{}),
    ...(comparator?{games_comparison:{operator:comparator,threshold:amount,observed:r.games_played,unit:'games played'}}:{}),
    summary:(kind==='result'?'':kind==='games-played'?`${r.games_played} games. `:yes?'Yes. ':'No. ')+detail,
    sources:r.sources, source_url:r.sources[0], source_revision:r.source_revision,
    evidence:r.evidence_fields, independently_checked_at:r.checked_at, source_snapshot_built_at:archive.built_at,
    date_scope:'Independently agreeing historical series completion calendar day only; no legal or prediction-market settlement time inferred. Unknown midnight-boundary completion dates remain null.',
    interpretation_scope:'Exact full proposition over the two sourced finalists; no other teams, individual games, records, causes or platform settlement rules inferred.',
    intent:'EVENT_OUTCOME_RESOLUTION_GENERAL', answered_from:'cross-checked-retrosheet-world-series',
    attribution:archive.retrosheet_notice+' '+archive.attribution,
    response_text_license:'CC-BY-SA-4.0', snapshot_database_license:archive.license,
    license_urls:['https://www.retrosheet.org/notice.txt','https://creativecommons.org/licenses/by-sa/4.0/'],
    database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/world-series', as_of:new Date().toISOString()};
}
