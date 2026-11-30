// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Exact grammar and arithmetic over source-verified full-time scores only.
export function parseFootballPredicate(text) {
  let m;
  const pair = '(.+?)\\s+(?:vs\\.?|versus|against|v|[-–])\\s+(.+?)';
  if ((m=text.match(new RegExp(`^Was ${pair} (not )?a draw$`,'i'))))
    return {teams:[m[1],m[2]],kind:'draw',negative:!!m[3]};
  if ((m=text.match(new RegExp(`^Did both teams score in ${pair}$`,'i'))))
    return {teams:m.slice(1),kind:'both-score',negative:false};
  if ((m=text.match(new RegExp(`^Were there (not )?(over|under|exactly) (\\d{1,3}(?:\\.\\d{1,2})?) goals in ${pair}$`,'i'))))
    return {teams:[m[4],m[5]],kind:'total-'+m[2].toLowerCase(),negative:!!m[1],threshold:Number(m[3])};
  if ((m=text.match(/^Did (.+?) (not )?keep (?:a )?clean sheet against (.+)$/i)))
    return {teams:[m[1],m[3]],kind:'clean-sheet',negative:!!m[2]};
  if ((m=text.match(/^Did (.+?) (not )?(?:beat|defeat) (.+?) (\d{1,2})\s*[-–]\s*(\d{1,2})$/i)))
    return {teams:[m[1],m[3]],kind:'win-score',negative:!!m[2],requestedScores:[Number(m[4]),Number(m[5])]};
  if ((m=text.match(new RegExp(`^Was the final score of ${pair} (not )?(\\d{1,2})\\s*[-–]\\s*(\\d{1,2})$`,'i'))))
    return {teams:[m[1],m[2]],kind:'scoreline',negative:!!m[3],requestedScores:[Number(m[4]),Number(m[5])]};
  return null;
}

export function evaluateFootballPredicate(p,r,subjectIndex) {
  const total=r.scores[0]+r.scores[1];
  const opponentIndex=1-subjectIndex;
  let yes,detail;
  if(p.kind==='both-score') {
    yes=r.scores.every(x=>x>0);detail=` Both teams scored: ${yes?'yes':'no'}.`;
  } else if(p.kind==='clean-sheet') {
    yes=r.scores[opponentIndex]===0;detail=` ${r.teams[subjectIndex]} conceded ${r.scores[opponentIndex]} full-time goals.`;
  } else if(p.kind.startsWith('total-')) {
    if(p.kind!=='total-exactly'&&total===p.threshold)
      return {unresolved:'The goal total equals the requested over/under line; market-specific push/void rules are not inferred.'};
    yes=p.kind==='total-over'?total>p.threshold:p.kind==='total-under'?total<p.threshold:total===p.threshold;
    detail=` Total full-time goals: ${total}; requested ${p.kind.slice(6)} ${p.threshold}.`;
  } else if(p.kind==='scoreline'||p.kind==='win-score') {
    const ordered=[r.scores[subjectIndex],r.scores[opponentIndex]];
    yes=ordered.every((score,i)=>score===p.requestedScores[i])&&(p.kind!=='win-score'||ordered[0]>ordered[1]);
    detail=` Final score in the requested participant order (${r.teams[subjectIndex]} vs ${r.teams[opponentIndex]}): ${ordered.join('-')}.`;
  } else return null;
  return {yes:p.negative?!yes:yes,detail};
}
