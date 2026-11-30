// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Factual corroboration table: Wikipedia-derived, CC BY-SA 4.0.
import archiveText from './finals-corroborated.json';
const archive=JSON.parse(archiveText);
const escape=text=>String(text).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
export function corroboratedFinal(title,date,teams,scores,extract,database=archive) {
  // New prose grammar cannot expand to unchecked events or mismatching revisions.
  const records=database.records.filter(r=>r.title===title && r.date===date);
  if(records.length!==1 || !Array.isArray(teams) || !Array.isArray(scores) || teams.length!==2 || scores.length!==2)return null;
  const r=records[0];
  if(!r.checked_against || !r.checked_at || !r.wiki_url || !r.corroborating_body_sha256 ||
      !Array.isArray(r.teams) || !Array.isArray(r.scores) || r.teams.length!==2 || r.scores.length!==2 ||
      teams.some((t,i)=>t!==r.teams[i]) || scores.some((s,i)=>!Number.isInteger(s) || s<0 || s!==r.scores[i]) || scores[0]===scores[1])return null;
  const index=scores[0]>scores[1]?0:1, winner=teams[index];
  if(r.winner!==winner || typeof extract!=='string')return null;
  const scorePattern=`${scores[index]}[–-]${scores[1-index]}`;
  // Two actually observed past-tense constructions. A forecast, negation or
  // substring of a different name cannot assert that the match was won.
  const direct=new RegExp(`^${escape(winner)} won the match(?: ${scorePattern})? for their \\d+(?:st|nd|rd|th) FA Cup title(?:[,.]|$)`);
  const ended=new RegExp(`\\bthe match ended ${scorePattern} to ${escape(winner)} who won the first FA Cup title in their history(?:[,.]|$)`);
  const sentences=extract.split(/(?<=[.!?])\s+|\n+/).map(s=>s.trim());
  const matches=sentences.filter(s=>direct.test(s) || ended.test(s));
  if(matches.length!==1)return null;
  return {record:r,evidence:matches[0].slice(0,1800)};
}
