// Request syntax only. No sport identities, answers or source facts.
export function normalizeScoreParams(input) {
  const q=new URLSearchParams(input);
  // Strip one complete, leading politeness wrapper only. Every team, date,
  // competition, live/period qualifier and native side remains a constraint.
  // Unknown words elsewhere are deliberately retained by the sport parsers.
  const wrapper=/^\s*(?:can|could|would)\s+you\s+(?:please\s+)?(?:tell|show|give)\s+me\s+/i;
  // The endpoint already returns a JSON object. A complete terminal JSON-only
  // presentation sentence is not a team name. Accept only these closed forms,
  // after sentence punctuation; schema requests and unknown instructions remain
  // untouched, as do every sport, team, date, live and native-side constraint.
  const jsonSuffix=/([.!?])\s+(?:please\s+)?(?:return(?:\s+only)?\s+json|respond\s+with\s+json|answer\s+as\s+json|return\s+a\s+json\s+object)\.?\s*$/i;
  for(const key of ['question','game','query','q','team']) {
    const value=q.get(key);
    if(!value)continue;
    // A possessive directly before the event noun is question grammar:
    // "Bayern's match" and "Bayern’s game" name Bayern's game, not a team
    // with an extra unknown "s". Consume only that complete grammatical
    // construction; apostrophes inside names and all qualifiers survive.
    let text=value.replace(wrapper,'').replace(/['’]s\s+(?:match|game)\b/gi,' game');
    const instruction=jsonSuffix.exec(text);
    if(instruction&&/[\p{L}\p{N}]/u.test(text.slice(0,instruction.index))) {
      text=text.slice(0,instruction.index)+instruction[1];
    }
    if(text!==value)q.set(key,text);
  }
  return q;
}

export function scoreOutput(body) {
  // Put the requested result and essential evidence before lengthy source
  // metadata. Preserve all fields and values; do not guess a missing fact.
  const first={};
  for(const key of ['summary','intent','league','league_name','date','home_team','away_team',
    'home_score','away_score','score_unit','status','state','final','finished','live',
    'winner','start_time','time_precision','coverage_complete','source','source_url']) {
    if(Object.hasOwn(body,key))first[key]=body[key];
  }
  return {...first,...body};
}
