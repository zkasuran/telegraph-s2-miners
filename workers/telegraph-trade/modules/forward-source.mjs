// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Grammar-only adapter over independently source-checked historical archives.
import { resolveConditional } from './conditional-source.mjs';
import { resolveClassification } from './classification-source.mjs';
import { resolveF1 } from './f1-source.mjs';
import { resolveExtendedFixture,resolveExtendedRace,resolveLeague } from './event-extended.mjs';
export function resolveForwardPhrase(event){
  if(event.length>300||/[\x00-\x1f]/.test(event)||!/^Will /i.test(event))return null;
  // Preserve the entire proposition, including negation and date. Never guess a
  // current year, drop a condition, or request a model-generated prediction.
  const historical=event.replace(/^Will /i,'Did ');
  const answer=resolveConditional(historical)||resolveClassification(historical)||resolveF1(historical)||
    resolveExtendedFixture(historical)||resolveExtendedRace(historical)||resolveLeague(historical);
  if(!answer)return null;
  return {...answer,event,interpretation_scope:'Retrospective resolution of the explicitly identified archived event, not a forecast.'};
}
