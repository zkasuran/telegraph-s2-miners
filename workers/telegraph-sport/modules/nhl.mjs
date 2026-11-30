// Licensed NHL regular-season results. Teams and scores are extracted, never embedded.
import {parsedDates, cleanWiki, templateAt, refusal} from './verified.mjs';
import {wikiSource, wikiPages, pageText} from './wiki.mjs';
const API='https://en.wikipedia.org/w/api.php';
const norm=value=>String(value??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const wikiURL=title=>API+'?'+new URLSearchParams({action:'parse',page:title,prop:'wikitext|revid',format:'json'});

export async function source(title,ttl=300) {
  const body=await wikiSource(wikiURL(title),ttl);
  return {data:pageText(body.data),at:body.at};
}
export function teamNames(text) {
  const table=String(text).split('|+Overview of NHL teams')[1]?.split('|}')[0];
  if (!table) throw new Error('NHL identity table unavailable');
  const names=[...table.matchAll(/!\s*scope="row"\s*\|\s*\[\[([^\]|]+)/g)].map(m=>m[1]);
  if (names.length<24 || names.length>40 || new Set(names).size!==names.length) throw new Error('NHL identity table invalid');
  return names;
}
export function teamAliases(teams) {
  const aliases=new Map();
  for (const team of teams) {
    const words=norm(team).split(' ');
    // Only contiguous source-name prefixes/suffixes. Shared city names remain ambiguous.
    for (let i=0;i<words.length;i++) for (const alias of [words.slice(i).join(' '),words.slice(0,i+1).join(' ')]) {
      if (alias.length<4) continue;
      if (!aliases.has(alias)) aliases.set(alias,new Set());aliases.get(alias).add(team);
    }
    for (let i=2;i<words.length;i++) {
      const alias=words.slice(0,i).map(w=>w[0]).join('')+' '+words.slice(i).join(' ');
      if (!aliases.has(alias)) aliases.set(alias,new Set());aliases.get(alias).add(team);
    }
  }
  return aliases;
}
function identity(value,aliases) {
  const link=/\[\[\d{4}[–-]\d{2}\s+([^\]|]+) season(?:\||\]\])/.exec(value);
  if (link) return [...new Set([...aliases.values()].flatMap(set=>[...set]))].includes(link[1])?link[1]:null;
  const ids=aliases.get(norm(cleanWiki(value).replace(/^\s*@\s*/,'')));
  return ids?.size===1?[...ids][0]:null;
}

export function seasonGames(text,year,teams) {
  text=String(text).replace(/<!--[\s\S]*?-->/g,'');
  const own=cleanWiki(/^\|\s*Team\s*=\s*(.+)$/mi.exec(text)?.[1]);
  if (!teams.includes(own) || !/^\|\s*League\s*=\s*NHL\s*$/mi.test(text)) throw new Error('NHL season identity unavailable');
  // Some articles first use this heading for prose. Start inside the schedule,
  // never stop at the earlier season-overview subsection or include preseason.
  const schedule=/^==\s*Schedule and results\s*==\s*$/mi.exec(text);
  const scheduleText=schedule?text.slice(schedule.index+schedule[0].length):text;
  const heading=/^===\s*Regular season\s*===\s*$/mi.exec(scheduleText);
  if (!heading) throw new Error('NHL regular-season log unavailable');
   const section=scheduleText.slice(heading.index+heading[0].length).split(/^={2,3}[^=]/m)[0];
  const aliases=teamAliases(teams), games=[];
  let columns=[];
  for (const chunk of section.split(/\n\|-/)) {
    const header=/^!\s*#\s*!!(.+)$/m.exec(chunk);
    if (header) columns=['#',...header[1].split('!!')].map(v=>norm(v));
    for (const m of chunk.matchAll(/\{\{\s*Game log section start\b/gi)) {
      const args=templateAt(chunk,m.index), index=args?.findIndex(v=>['#','game'].includes(v.trim().toLowerCase()));
      if (index>=0) columns=args.slice(index).map(v=>norm(v));
    }
    const row=/^\|\s*(\d+)\s*\|\|(.+)$/m.exec(chunk);
    if (!row) continue;
    if (!columns.length) throw new Error('NHL fixture column definitions unavailable');
    const values=[row[1],...row[2].split('||').map(v=>v.trim())], get=key=>values[columns.indexOf(key)];
    const dates=parsedDates(cleanWiki(get('date')),year);
    // January-April belongs to the ending year, not the season's starting year.
    let date=dates.dates.length===1 && !dates.invalid?dates.dates[0]:null;
    if (date && +date.slice(5,7)<7) date=(year+1)+date.slice(4);
    if (!date) throw new Error('NHL fixture date unreadable');
    let home,away,hs,as;
    const score=/^(\d{1,2})\s*[–−-]\s*(\d{1,2})$/.exec(cleanWiki(get('score')));
    if (columns.includes('opponent')) {
      const opponent=identity(get('opponent')||'',aliases);
      if (!opponent) {if (score) throw new Error('Completed NHL opponent identity unreadable');else continue;}
      const road=/^\s*@/.test(get('opponent'));
      home=road?opponent:own;away=road?own:opponent;
      hs=score?+(road?score[2]:score[1]):null;as=score?+(road?score[1]:score[2]):null;
    } else if (columns.includes('visitor') && columns.includes('home')) {
      home=identity(get('home')||'',aliases);away=identity(get('visitor')||'',aliases);
      hs=score?+score[2]:null;as=score?+score[1]:null;
    }
    if (!home || !away || home===away || ![home,away].includes(own)) {
      if (score) throw new Error('Completed NHL designated sides unreadable');
      else continue;
    }
    const marker=/\{\{\s*Game-(won|lost|otl)\s*\}\}/i.exec(chunk)?.[1]?.toLowerCase();
    const ownScore=own===home?hs:as, otherScore=own===home?as:hs;
    const ot=cleanWiki(get('ot')||'').toUpperCase();
    const decided=ot==='SO'?'shootout':ot==='OT'?'overtime':ot===''?'regulation':null;
    const final=!!score && hs!==as && !!marker && !!decided;
    const consistent=!final || (marker==='won'?ownScore>otherScore:ownScore<otherScore) && (marker!=='otl'||decided!=='regulation');
    const id=/\{\{\s*NHL recap\s*\|\s*(\d{10})/.exec(chunk)?.[1] || /\/gamecenter\/[^/]+\/\d{4}\/\d{2}\/\d{2}\/(\d{10})/.exec(chunk)?.[1] || null;
    games.push({date,home_team:home,away_team:away,home_score:final?hs:null,away_score:final?as:null,
      final,consistent,decided_by:decided,source_match_id:id,season_game_number:+row[1]});
  }
  if (!games.length) throw new Error('NHL season log contains no readable fixtures');
  return games;
}

// Remove question syntax, but retain every unknown team word as a constraint.
const FILLER=new Set(('what whats was were is are how end ended between the a an score scores of for game games result final latest last most recent recorded completed in on nhl national hockey league ice hockey please tell me show give did do does who won win today yesterday tomorrow tonight now current currently live at vs versus against and season').split(' '));
const MONTHS=new Set('january february march april may june july august september october november december jan feb mar apr jun jul aug sep sept oct nov dec'.split(' '));
function queryText(text) {
  return norm(text.replace(/\bwhat['’]s\b/gi,'what is')
    .replace(/\b\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b/g,' ')).split(' ')
    .filter(w=>!FILLER.has(w)&&!MONTHS.has(w)&&!/^\d+(?:st|nd|rd|th)?$/.test(w)).join(' ');
}
function resolveQuery(text,teams) {
  const aliases=teamAliases(teams), query=queryText(text);
  let residual=` ${query} `;const found=new Set();
  for (const [alias,ids] of [...aliases].sort((a,b)=>b[0].length-a[0].length)) {
    if (!residual.includes(` ${alias} `)) continue;
    if (ids.size!==1) return {error:true};
    found.add([...ids][0]);residual=residual.split(` ${alias} `).join(' ');
  }
  return {found,residual:residual.trim(),error:!!residual.trim()};
}

export async function nhlScore(raw,intent,q=new URLSearchParams(),infer=false) {
  const text=String(raw||'');
  const explicit=/\bnhl\b|\bnational hockey league\b|\bice hockey\b/i.test(text);
  if ((!explicit&&!infer) || /\bstanley cup\b/i.test(text)) return null;
  // The existing log scope is already regular-season only. Accept this exact
  // qualifier in the Score team lexer without changing dates or phase checks.
  // A bare season year is a separate constraint, not part of this alias.
  const teamQuery=value=>intent==='SPORTS_SCORE_GENERAL' &&
    !/\b(?:19|20)\d{2}\b/.test(value.replace(/\b\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b/g,' '))
    ? value.replace(/\bregular(?:\s+|-)season\b/gi,' ') : value;
  const teamText=teamQuery(text);
   let registry,teams,named;
   // Inference is ownership, not a generic request validator. Claim a request
   // only after every team word resolves to one or two NHL identities. In
   // particular, current/live questions for other sports must reach their own
   // routes rather than receive an unrelated NHL limitation.
   if (!explicit) {
     registry=await source('National Hockey League',3600);teams=teamNames(registry.data.parse?.wikitext?.['*']);
     named=resolveQuery(teamText,teams);
     if (named.error || !named.found?.size || named.found.size>2) return null;
   }
   const now=new Date(),today=now.toISOString().slice(0,10);
   const activeYear=now.getUTCMonth()>=7?now.getUTCFullYear():now.getUTCFullYear()-1;
   const dates=parsedDates(text,activeYear);
  if (dates.invalid) return refusal(intent,'The supplied NHL calendar date is invalid; no fixture was substituted.','invalid_date');
  if (dates.dates.length>1) return refusal(intent,'Specify one exact NHL game date.','ambiguous_game');
  if (/\blive\b|\bin progress\b|\bcurrent(?:ly)?\b|\bright now\b/i.test(text)) return refusal(intent,'The licensed season logs do not verify a live NHL clock or current score.','live_not_verified');
  if (/\bpreseason\b|\bplayoffs?\b/i.test(text)) return refusal(intent,'This NHL source route verifies regular-season results only.','unsupported_game');
   registry ||= await source('National Hockey League',3600);
   teams ||= teamNames(registry.data.parse?.wikitext?.['*']);
   named ||= resolveQuery(teamText,teams);
    if (named.error || !named.found?.size || named.found.size>2) return refusal(intent,'The request must name one NHL team or two unambiguous source-published opponents; no other fixture was substituted.','matchup_mismatch');
   // Relative dates are UTC calendar constraints, not latest-game filler.
   // A year without a date identifies many games: never substitute this season.
   const relatives=[...new Set(text.toLowerCase().match(/\b(?:today|yesterday|tomorrow|tonight)\b/g)||[])];
   const relativeDates=[...new Set(relatives.map(word=>new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()+(word==='yesterday'?-1:word==='tomorrow'?1:0))).toISOString().slice(0,10)))];
   if (relativeDates.length>1 || relativeDates.length && dates.dates.length && relativeDates[0]!==dates.dates[0]) return refusal(intent,'The supplied NHL calendar-date constraints conflict; no fixture was substituted.','conflicting_date');
   const date=dates.dates[0]||relativeDates[0]||null;
   if (!date && /\b(?:19|20)\d{2}\b/.test(text)) return refusal(intent,'A year or season alone identifies multiple NHL games. Specify one exact calendar date; no current-season result was substituted.','ambiguous_game');
   if (date && relativeDates.length && [...text.matchAll(/\b((?:19|20)\d{2})\b/g)].some(m=>m[1]!==date.slice(0,4))) return refusal(intent,'The supplied NHL year and relative date conflict; no fixture was substituted.','conflicting_date');
   const year=date?(+date.slice(0,4)-(+date.slice(5,7)<7?1:0)):activeYear;
   // The fetched current identity catalogue includes the Utah Mammoth era.
   // Earlier renamed franchises require a historical catalogue, not guesses.
   if (year<2025 || year>activeYear) return refusal(intent,'This NHL route verifies dated regular-season fixtures from the 2025–26 season onwards, using source-published current team identities.','unsupported_game');
  const connector=/\s+(vs\.?|versus|against|at|@)\s+/i.exec(teamText);
  let designatedHome=null;
  if (connector) {
    const left=resolveQuery(teamText.slice(0,connector.index),teams),right=resolveQuery(teamText.slice(connector.index+connector[0].length),teams);
    if (left.error||right.error||left.found?.size!==1||right.found?.size!==1||[...left.found][0]===[...right.found][0]) return refusal(intent,'Both named matchup sides must resolve to different NHL teams.','matchup_mismatch');
    if (/^(at|@)$/i.test(connector[1])) designatedHome=[...right.found][0];
  }
   for (const [key,value] of [['team',q.get('team')],['home',q.get('home_team')||q.get('home')],['away',q.get('away_team')||q.get('away')]]) {
     if (!value || /^(?:\{.*\}|:?(?:team|home|away))$/i.test(value)) continue;
     // Whole matchup questions are supported when `team` is primary. Keep
     // secondary fields single identities rather than discard their dates.
     const primaryTeam=key==='team'&&!['question','game','query','q'].some(name=>q.get(name))
       &&!((q.get('home_team')||q.get('home'))&&(q.get('away_team')||q.get('away')));
     const supplied=resolveQuery(primaryTeam?teamQuery(value):value,teams);
     const limit=primaryTeam&&/\b(?:vs\.?|versus|against|between|at)\b|\s@\s/i.test(value)?2:1;
     if (supplied.error||!supplied.found?.size||supplied.found.size>limit||![...supplied.found].every(t=>named.found.has(t))) return refusal(intent,'A separately supplied NHL team conflicts with the requested game.','matchup_mismatch');
  }
  const explicitHome=q.get('home_team')||q.get('home');
  if (explicitHome) {
    const suppliedHome=[...resolveQuery(explicitHome,teams).found||[]][0];
    if (intent==='SPORTS_SCORE_GENERAL' && designatedHome && suppliedHome && suppliedHome!==designatedHome) {
      return refusal(intent,'The supplied NHL home team contradicts the away-at-home fixture selector; no score was substituted.','home_team_mismatch');
    }
    designatedHome=suppliedHome||designatedHome;
  }
  const first=[...named.found][0],title=`${year}–${String(year+1).slice(-2)} ${first} season`;
   const pairedTitles=named.found.size===2?[...named.found].map(team=>`${year}–${String(year+1).slice(-2)} ${team} season`):null;
   const pairedBodies=pairedTitles?await wikiPages(pairedTitles):null;
   const pair=pairedBodies?new Map(pairedTitles.map((name,i)=>[name,{data:pageText(pairedBodies[i].data),at:pairedBodies[i].at}])):null;
   const primary=pair?.get(title)||await source(title),text1=primary.data.parse?.wikitext?.['*'];
  if (!text1 || norm(primary.data.parse.title)!==norm(title)) return refusal(intent,'The requested NHL season page was not found.','source_not_verified');
  const pool=seasonGames(text1,year,teams).filter(g=>[...named.found].every(t=>t===g.home_team||t===g.away_team)&&(!date||g.date===date));
  if (!pool.length) return refusal(intent,'The exact named NHL fixture was not found; no opponent or date was substituted.','result_not_verified');
   const finished=pool.filter(g=>g.final&&g.date<=today).sort((a,b)=>b.date.localeCompare(a.date));
  if (!finished.length) return refusal(intent,'The requested NHL fixture has no recorded completed score; no scheduled zero was invented.','not_final');
  const oriented=designatedHome?finished.filter(g=>g.home_team===designatedHome):finished;
  if (!oriented.length) return refusal(intent,'The supplied home team disagrees with the source-designated NHL home team.','home_team_mismatch');
  if (date && oriented.length!==1) return refusal(intent,'The dated NHL fixture is ambiguous.','ambiguous_game');
  const game=oriented[0];
  const explicitAway=q.get('away_team')||q.get('away');
  if (explicitAway && !resolveQuery(explicitAway,teams).found?.has(game.away_team)) return refusal(intent,'The supplied away team disagrees with the source-designated NHL away team.','home_team_mismatch');
  if (!game.consistent) return refusal(intent,'The NHL final score and result marker disagree.','source_conflict');
  const opponent=first===game.home_team?game.away_team:game.home_team;
   const secondTitle=`${year}–${String(year+1).slice(-2)} ${opponent} season`,second=pair?.get(secondTitle)||await source(secondTitle);
  if (!second.data.parse?.wikitext?.['*']||norm(second.data.parse.title)!==norm(secondTitle)) return refusal(intent,'The opponent NHL season result table was not found.','source_not_verified');
  const corroborators=seasonGames(second.data.parse.wikitext['*'],year,teams).filter(g=>g.date===game.date&&g.home_team===game.home_team&&g.away_team===game.away_team);
  const keys=['home_score','away_score','decided_by'];
  if (corroborators.length!==1 || !corroborators[0].final || !corroborators[0].consistent || keys.some(k=>corroborators[0][k]!==game[k]) || game.source_match_id&&corroborators[0].source_match_id&&game.source_match_id!==corroborators[0].source_match_id) return refusal(intent,'The two NHL season logs disagree or lack a matching completed result; no score was substituted.','source_conflict');
  const sources=[{title:'National Hockey League',body:registry},{title,body:primary},{title:secondTitle,body:second}].map(({title,body})=>({
    name:'English Wikipedia',url:'https://en.wikipedia.org/wiki/'+encodeURIComponent(title.replaceAll(' ','_')),
    revision:body.data.parse.revid,license:'CC BY-SA 4.0',license_url:'https://creativecommons.org/licenses/by-sa/4.0/',fetched_at:new Date(body.at).toISOString()}));
  const winner=game.home_score>game.away_score?game.home_team:game.away_team;
  const detail=game.decided_by==='shootout'?' after a shootout':game.decided_by==='overtime'?' after overtime':'';
  const {consistent,season_game_number,...facts}=game;
  return {...facts,intent,league:'NHL',league_name:'NHL',competition_key:'nhl',score_unit:'goals',supported:true,
    finished:true,in_play:false,live:false,state:'post',status:game.decided_by==='shootout'?'Final/SO':game.decided_by==='overtime'?'Final/OT':'Final',winner,draw:false,
     start_time:null,kickoff:null,time_precision:'date',...(relativeDates.length?{request_date_basis:'UTC calendar date',resolved_request_date:date}:{}),selection:date?'exact_dated_fixture':named.found.size===2?'latest_completed_matchup':'latest_completed_team_game',
    source:'English Wikipedia',source_url:sources[1].url,sources,cross_table_status:'agree',independent_source_agreement:false,
    source_fetched_at:new Date(Math.min(primary.at,second.at)).toISOString(),confidence:0.9,
    completion_basis:'Both team-season logs record the same non-tied final score and completed win/loss marker. No live clock is claimed.',
    score_basis:game.decided_by==='shootout'?'Published final game score after a shootout; individual shootout conversions are not supplied.':'Published final game score.',
    summary:`${date?'':'Latest recorded completed result: '}${game.home_team} ${game.home_score}-${game.away_score} ${game.away_team} in the NHL on ${game.date} (final${detail}). Winner: ${winner}.`,
    attribution:sources.map(s=>`${s.name}: ${s.url}; revision ${s.revision}; ${s.license} (${s.license_url}).`).join(' ')+' Team names and game-log fields extracted and reformatted by SportWire.',
    as_of:new Date().toISOString()};
}
