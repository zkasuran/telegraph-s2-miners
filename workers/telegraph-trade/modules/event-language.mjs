import {resolveWorldSeries} from './world-series-source.mjs';
import {resolveAwards} from './awards-source.mjs';
import {resolveTennis} from './tennis-source.mjs';
import {resolveFastest} from './fastest-source.mjs';
import {resolveMargin} from './margin-source.mjs';
import {resolveTeam} from './team-source.mjs';
import {resolveReferendum} from './referenda-source.mjs';
import {resolveKnockout} from './knockout-source.mjs';
// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Grammar and Boolean composition only. No factual records or model calls.
import { resolveNobel } from './nobel-source.mjs';
import { resolveSprint } from './sprint-source.mjs';
import { resolveStateElection } from './state-source.mjs';
import { resolveElection } from './election-source.mjs';
import { resolveForwardPhrase } from './forward-source.mjs';
import { resolveFomc } from './fomc-source.mjs';
import { resolveConditional } from './conditional-source.mjs';
import { resolveClassification } from './classification-source.mjs';
import { resolveF1 } from './f1-source.mjs';
import { resolveExtendedFixture, resolveExtendedRace, resolveLeague } from './event-extended.mjs';

export function abstain(event, reason, sources=[]) {
  return {event,outcome:'unresolved',resolved:false,winner:null,resolved_at:null,sources,
    summary:`Unresolved. ${reason}`,intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',
    answered_from:'source-preserving-language-abstention',as_of:new Date().toISOString()};
}
const ending = s => s.trim().replace(/[?.!]+$/,'');
// Leading contracted auxiliaries are questions, not declarative subjects.
// Preserve their complete wording for the strict per-source resolver, which
// decides whether it supports that negated proposition.
const question = s => /^(?:Did|Has|Didn['’]t|Hasn['’]t|Was|Were|Will|Who|What|How)\s/i.test(s);

export function statement(s) {
  // Exact tense inversion, preserving every word in subject, predicate and tail.
  // No free-form parsing: unsupported tails still reach the complete-record parser.
  let m;
  // Expand only a declarative subject + negative auxiliary. Negative questions
  // ("Didn't X win?") remain intact for strict source-specific parsing rather
  // than being inverted as if the auxiliary were part of a person's name.
  if ((m=s.match(/^(.+?) (didn['’]t|hasn['’]t|haven['’]t|wasn['’]t|weren['’]t) (.+)$/i))) {
    const auxiliary={"didn't":'did',"hasn't":'has',"haven't":'have',"wasn't":'was',"weren't":'were'};
    s=`${m[1]} ${auxiliary[m[2].toLowerCase().replace('’',"'")]} not ${m[3]}`;
  }
  // "set" has the same spelling in simple past and present perfect. Delegate
  // the complete predicate and all conditions to the strict source resolver.
  if ((m=s.match(/^(.+?) (?:has|have) (not )?set ((?:the )?fastest lap .+)$/i)))
    return `Did ${m[1]} ${m[2]||''}set ${m[3]}?`;
  if ((m=s.match(/^(.+?) did not set ((?:the )?fastest lap .+)$/i)))
    return `Did ${m[1]} not set ${m[2]}?`;
  if ((m=s.match(/^(.+?) set ((?:the )?fastest lap .+)$/i)))return `Did ${m[1]} set ${m[2]}?`;
  if ((m=s.match(/^(.+?) (?:has|have) (not )?had ((?:the )?fastest lap .+)$/i)))
    return `Did ${m[1]} ${m[2]||''}have ${m[3]}?`;
  if ((m=s.match(/^(.+?) did not have ((?:the )?fastest lap .+)$/i)))
    return `Did ${m[1]} not have ${m[2]}?`;
  if ((m=s.match(/^(.+?) had ((?:the )?fastest lap .+)$/i)))return `Did ${m[1]} have ${m[2]}?`;
  if ((m=s.match(/^(.+\bNobel\b.+?) was (not )?awarded (.+)$/i)))
    return `Was ${m[1]} ${m[2]||''}awarded ${m[3]}?`;
  if ((m=s.match(/^(.+?) (?:was|were) (not )?(classified|disqualified) (.+)$/i)))
    return `Was ${m[1]} ${m[2]||''}${m[3]} ${m[4]}?`;
  if ((m=s.match(/^(.+?) did not (win|receive|beat|defeat|lose|cut|raise|hold|occur|finish|score|complete|retire|qualify) (.+)$/i)))
    return `Did ${m[1]} not ${m[2]} ${m[3]}?`;
  if ((m=s.match(/^(.+?) (?:has|have) (not )?(won|received|beaten|defeated|lost|cut|raised|held|occurred|finished|scored|completed|retired|qualified) (.+)$/i))) {
    const verbs={won:'win',received:'receive',beaten:'beat',defeated:'defeat',lost:'lose',cut:'cut',raised:'raise',held:'hold',occurred:'occur',finished:'finish',scored:'score',completed:'complete',retired:'retire',qualified:'qualify'};
    return `Did ${m[1]} ${m[2]||''}${verbs[m[3].toLowerCase()]} ${m[4]}?`;
  }
  if ((m=s.match(/^(.+?) (won|received|beat|defeated|lost|cut|raised|held|occurred|finished|scored|completed|retired|qualified) (.+)$/i))) {
    const verbs={won:'win',received:'receive',beat:'beat',defeated:'defeat',lost:'lose',cut:'cut',raised:'raise',held:'hold',occurred:'occur',finished:'finish',scored:'score',completed:'complete',retired:'retire',qualified:'qualify'};
    return `Did ${m[1]} ${verbs[m[2].toLowerCase()]} ${m[3]}?`;
  }
  return null;
}
export function normalizeEvent(event) {
  const s=ending(event);let m;
  if ((m=s.match(/^(?:(?:Resolve|Verify)(?: this event| this question)?|True or false)\s*:\s*(.+)$/i)))
    return question(m[1])?ending(m[1])+'?':statement(m[1]);
  if ((m=s.match(/^(?:Resolve|Verify|Determine|Check) whether (.+)$/i)))
    return statement(m[1]);
  if ((m=s.match(/^Is it true that (.+)$/i)))return statement(m[1]);
  if ((m=s.match(/^Who was the winner of (.+)$/i)))return `Who won ${m[1]}?`;
  if ((m=s.match(/^Was (.+?) the winner of (.+)$/i)))return `Did ${m[1]} win ${m[2]}?`;
  if ((m=s.match(/^(?:Verify|Determine|Check) the outcome of (.+)$/i)))return `What was the outcome of ${m[1]}?`;
  return (!question(s)&&statement(s))||s+'?';
}
function archived(event) {
  // Never dispatch normalized unknown prose to a generic article/winner search.
   return resolveAwards(event)||resolveTennis(event)||resolveWorldSeries(event)||resolveFastest(event)||resolveMargin(event)||resolveTeam(event)||resolveReferendum(event)||resolveKnockout(event)||resolveSprint(event)||resolveNobel(event)||resolveStateElection(event)||resolveElection(event)||
    resolveForwardPhrase(event)||resolveFomc(event)||resolveConditional(event)||
    resolveClassification(event)||resolveF1(event)||resolveExtendedFixture(event)||
    resolveExtendedRace(event)||resolveLeague(event);
}
function atomic(event) {
  const normalized=normalizeEvent(event);
  if (!normalized)return abstain(event,'The wrapper does not contain a supported complete historical proposition.');
  let answer=archived(normalized);
  let dateConstraint=null;
  const dated=ending(normalized).match(/^(.+\bGrand Prix) on (\d{4}-\d{2}-\d{2})$/i);
  if (dated && !answer?.resolved) {
    dateConstraint=dated[2];
    const value=Date.parse(dateConstraint);
    if (!Number.isFinite(value)||new Date(value).toISOString().slice(0,10)!==dateConstraint)
      return abstain(event,'The explicit calendar date is invalid.');
    answer=archived(dated[1]+'?');
    if (!answer?.resolved || answer.event_date!==dateConstraint)
      return abstain(event,'The supplied date does not match a uniquely verified race calendar day.',answer?.sources||[]);
  }
  if (!answer)return abstain(event,'No supported independently verified archived proposition matches the complete request.');
  return {...answer,event,normalized_event:normalized,
    ...(dateConstraint?{date_constraint:dateConstraint,date_scope:answer.session==='main-race-qualifying'?'Verified qualifying calendar day; not race day or market settlement time.':'Verified race local calendar day; not market settlement time.'}:{}),
    interpretation_scope:'Exact grammar normalization over source-checked records; all proposition words and negation retained.'};
}
export function resolveLanguage(event) {
  if (typeof event!=='string'||event.length>300||/[\x00-\x1f]/.test(event))
    return abstain(event,'The event must be a bounded complete textual question.');
  const wrapped=/^(?:(?:Resolve|Verify)(?: this event| this question)?\s*:|True or false\s*:|(?:Resolve|Verify|Determine|Check) whether\b|(?:Verify|Determine|Check) the outcome of\b|Is it true that\b|Who was the winner of\b|Was .+ the winner of\b)/i.test(event.trim());
  // A Boolean operator must introduce a second complete interrogative. Do not
  // split category names, people, team names, or conditions such as "and caused".
  const operators=[...ending(event).matchAll(/\s+(and|or)\s+(?=(?:did|has|was|were|will)\s)/gi)];
  const dated=/\bGrand Prix on \d{4}-\d{2}-\d{2}[?.!]*$/i.test(event.trim());
  const declarative=!question(ending(event))&&statement(ending(event));
  if (!wrapped&&!operators.length&&!dated&&!declarative)return null;
  if (!operators.length)return atomic(event);
  if (operators.length!==1||/[()]/.test(event))
    return abstain(event,'Only two explicit atomic questions with one AND or OR are supported; nested or mixed logic is not inferred.');
  const s=ending(event),op=operators[0],left=s.slice(0,op.index),right=s.slice(op.index+op[0].length);
  if (!/^(?:Did|Has|Was|Were|Will)\s/i.test(left.trim())&&!statement(left.trim()))
    return abstain(event,'Boolean composition requires two complete historical propositions.');
  const components=[atomic(left+'?'),atomic(right+'?')];
  const sources=[...new Set(components.flatMap(a=>a.sources||[]))];
  // Both components must resolve; an unknown component is never false.
  if (!components.every(a=>a.resolved===true&&typeof a.resolved_yes==='boolean'&&
      a.outcome===(a.resolved_yes?'yes':'no')&&a.sources?.length>=2))
    return {...abstain(event,'Both atomic propositions must independently resolve from source records; no missing component is treated as false.',sources),components};
  const operator=op[1].toUpperCase();
  const yes=operator==='AND'?components.every(a=>a.resolved_yes):components.some(a=>a.resolved_yes);
  return {event,outcome:yes?'yes':'no',resolved_yes:yes,resolved:true,winner:null,resolved_at:null,
    summary:`${yes?'Yes':'No'}. ${operator} of the two fully resolved propositions: (1) ${components[0].summary} (2) ${components[1].summary}`,
    sources,components,operator,predicate:'explicit-two-proposition-boolean',
    intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',answered_from:'source-checked-boolean-composition',
    interpretation_scope:'Boolean combination of observed events only; no platform settlement, causal relationship, order or timing rule is inferred.',
    response_text_license:'CC-BY-SA-4.0',license_url:'https://creativecommons.org/licenses/by-sa/4.0/',
    attribution:'Source-specific attribution, licences, snapshots and modifications are retained in each component; propositions combined arithmetically, no endorsement.',
    as_of:new Date().toISOString()};
}
