// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Bounded full-time proposition grammar; all facts come from the existing
// independently verified Openfootball/OpenLigaDB fixture resolver.
import {resolveExtendedFixture,unresolved} from './event-extended.mjs';
export function conditionalQuestion(event){
  const s=event.trim().replace(/[?.!]+$/,'');
  const m=s.match(/^Would (?:the )?full[- ]time condition (.+?) resolve YES$/i);
  if(!m)return null;
  const condition=m[1];let x;
  if((x=condition.match(/^(over|under) (\d+(?:\.\d+)?) goals in (.+)$/i)))return `Were there ${x[1]} ${x[2]} goals in ${x[3]}?`;
  if((x=condition.match(/^both teams to score in (.+)$/i)))return `Did both teams score in ${x[1]}?`;
  if((x=condition.match(/^a draw in (.+)$/i)))return `Was ${x[1]} a draw?`;
  if((x=condition.match(/^(.+?) (not )?to (beat|defeat|lose to|draw with|win against) (.+)$/i)))return `Did ${x[1]} ${x[2]||''}${x[3]} ${x[4]}?`;
  return '';
}
export function resolveConditional(event){
  const translated=conditionalQuestion(event);if(translated===null)return null;
  const answer=translated?resolveExtendedFixture(translated):null;
  if(!answer)return unresolved(event,'The explicit full-time condition must identify one supported fixture by both teams and a complete date. Platform-specific settlement, overtime, pushes and compound conditions require additional rules.');
  return {...answer,event,normalized_condition:translated,
    summary:answer.summary+' This is a replay of the stated full-time score condition, not a claim about a platform settlement timestamp.',
    resolved_at:null,event_date:answer.event_date,settlement_timestamp_known:false,
    answered_from:answer.resolved?'cross-checked-full-time-conditional-replay':answer.answered_from};
}
