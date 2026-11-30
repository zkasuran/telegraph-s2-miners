// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Boolean composition of two complete, independently sourced fixture predicates.
import {resolveFootball} from './football-source.mjs';
import {presentation} from './response-format.mjs';

export function composeFootball(event) {
  if(typeof event!=='string'||event.length>300||/[\x00-\x1f()]/.test(event))return null;
  const envelope=presentation(event);
  const proposition=(envelope?.proposition||event).trim().replace(/[?.!]+$/,'');
  // The operator must introduce another complete question, never an entity
  // name, causal condition, implied shared subject, or settlement deadline.
  const operators=[...proposition.matchAll(/\s+(and|or)\s+(?=(?:did|has|have|was|were|will)\s)/gi)];
  if(operators.length!==1)return null;
  const op=operators[0];
  const atoms=[proposition.slice(0,op.index),proposition.slice(op.index+op[0].length)];
  if(!atoms.every(s=>/^(?:Did|Has|Have|Was|Were|Will)\s/i.test(s.trim())))return null;
  // Never dispatch unknown compounds to an article search or an inference API.
  // Each operand retains its complete competition, edition, identities, date,
  // score phase, negation and all additional conditions in the bounded parser.
  const components=atoms.map(s=>resolveFootball(s.trim().replace(/[?.!]+$/,'')+'?'));
  if(!components.every(a=>a?.resolved===true&&typeof a.resolved_yes==='boolean'&&
      a.outcome===(a.resolved_yes?'yes':'no')&&a.sources?.length>=2&&
      new Set(a.sources.map(u=>new URL(u).hostname)).size>=2))return null;
  const operator=op[1].toUpperCase();
  const yes=operator==='AND'?components.every(a=>a.resolved_yes):components.some(a=>a.resolved_yes);
  return {intent:'EVENT_OUTCOME_RESOLUTION_GENERAL',event,resolved:true,
    outcome:yes?'yes':'no',resolved_yes:yes,winner:null,resolved_at:null,
    predicate:'explicit-two-football-proposition-boolean',operator,components,
    summary:`${yes?'Yes':'No'}. ${operator} of the two fully resolved propositions: (1) ${components[0].summary} (2) ${components[1].summary}`,
    sources:[...new Set(components.flatMap(a=>a.sources))],
    answered_from:'source-checked-football-boolean-composition',
    interpretation_scope:'Boolean combination of two independently source-checked full-time fixture propositions only. Neither missing operand is treated as false. No causal, sequence, deadline or platform settlement condition is inferred.',
    attribution:'Source-specific attribution, database licences and access URLs are retained in each component. Boolean combination and response formatting added; no endorsement.',
    response_text_license:'CC0-1.0',
    ...(envelope?{answer:yes?'YES':'NO',requested_format:envelope.format,normalized_event:envelope.proposition}:{}),
    as_of:new Date().toISOString()};
}
