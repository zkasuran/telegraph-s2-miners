// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Grammar only: retain the complete subject and topic; source facts are unchanged.
import {resolveQualifying} from './qualifying-source.mjs';
import {resolveSprint} from './sprint-source.mjs';
import {resolveDatedSession} from './dated-sessions.mjs';
import {presentation} from './response-format.mjs';
export function sessionWording(event){
  if(typeof event!=='string'||event.length>300||/[\x00-\x1f]/.test(event))return null;
  const envelope=presentation(event),s=(envelope?.proposition||event).trim().replace(/[?.!]+$/,'');
  let m,proposition;
  if((m=s.match(/^Who qualified in (\w+)(?: place| position)? (for|at) (.+)$/i)))
    proposition=`Who qualified ${m[1]} ${m[2]} ${m[3]}?`;
  else if((m=s.match(/^What was (.+?)[’']s qualifying position (for|at) (.+)$/i)))
    proposition=`Where did ${m[1]} qualify ${m[2]} ${m[3]}?`;
  else if((m=s.match(/^Did (.+?) (not )?qualify (?:in )?(\w+) (?:place|position) (for|at) (.+)$/i)))
    proposition=`Did ${m[1]} ${m[2]||''}qualify ${m[3]} ${m[4]} ${m[5]}?`;
  else if((m=s.match(/^What was (?:the )?qualifying order (for|of) (.+)$/i)))
    proposition=`What were the qualifying results ${m[1]} ${m[2]}?`;
  else if((m=s.match(/^Who finished in (\w+)(?: place| position)? (in|at) (.+)$/i)))
    proposition=`Who finished ${m[1]} ${m[2]} ${m[3]}?`;
  else if((m=s.match(/^Did (.+?) (not )?finish (?:in )?(\w+) (?:place|position) (in|at) (.+)$/i)))
    proposition=`Did ${m[1]} ${m[2]||''}finish ${m[3]} ${m[4]} ${m[5]}?`;
  else if((m=s.match(/^What was (.+?)[’']s finishing position (in|at) (.+)$/i)))
    proposition=`Where did ${m[1]} finish ${m[2]} ${m[3]}?`;
  else return null;
  return {proposition,envelope};
}
export function resolveSessionWording(event,date=null){
  const parsed=sessionWording(event);if(!parsed)return null;
  const {proposition,envelope}=parsed;
  // Supplied dates are mandatory selectors, never discarded or guessed.
  const answer=date?resolveDatedSession(proposition,date):
    (resolveDatedSession(proposition)||resolveQualifying(proposition)||resolveSprint(proposition));
  if(answer?.resolved!==true||typeof answer.resolved_yes!=='boolean')return null;
  return {...answer,event,normalized_event:answer.normalized_event||proposition,
    wording_scope:'Finite equivalent qualifying/sprint position wording; complete subjects, topics, dates, negation and conditions are delegated unchanged to the source-backed resolver.',
    ...(envelope?{answer:answer.resolved_yes?'YES':'NO',requested_format:envelope.format}: {})};
}
