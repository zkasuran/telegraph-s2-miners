// NBA regular-season results from licensed source logs; no embedded results.
import {parsedDates, cleanWiki, templateAt, refusal, resultBody} from './verified.mjs';
import {wikiPages, pageText} from './wiki.mjs';
const norm=value=>String(value??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();

export function nbaTeams(text) {
  const table=String(text).split('|+Overview of NBA teams')[1]?.split('|}')[0];
  if (!table) throw new Error('NBA identity catalogue unavailable');
  const teams=[...table.matchAll(/!\s*scope="row"\s*\|\s*\[\[([^\]|]+)/g)].map(m=>m[1]);
  if (teams.length!==30 || new Set(teams).size!==teams.length) throw new Error('NBA identity catalogue invalid');
  return teams;
}
export function nbaAliases(teams) {
  const aliases=new Map();
  const add=(alias,team)=>{if(alias.length<3)return;if(!aliases.has(alias))aliases.set(alias,new Set());aliases.get(alias).add(team);};
  for (const team of teams) {
    const words=norm(team).split(' ');
    for(let i=0;i<words.length;i++) {
      add(words.slice(i).join(' '),team);add(words.slice(0,i+1).join(' '),team);
    }
    // Source-name initialisms: L.A. Clippers / LA Clippers, not new identities.
    for(let i=2;i<words.length;i++) {
      add(words.slice(0,i).map(w=>w[0]).join(' ')+' '+words.slice(i).join(' '),team);
      add(words.slice(0,i).map(w=>w[0]).join('')+' '+words.slice(i).join(' '),team);
    }
  }
  return aliases;
}
const FILLER=new Set('what whats was were is are how end ended between the a an score scores of for game games result final latest last most recent recorded completed in on nba national basketball association basketball please tell me show give did do does who won win today yesterday tomorrow tonight now current currently live at vs versus against and regular season'.split(' '));
const MONTHS=new Set('january february march april may june july august september october november december jan feb mar apr jun jul aug sep sept oct nov dec'.split(' '));
export function nbaResolve(text,teams) {
  // Normalize ordinary question contractions before punctuation becomes a
  // separate unknown "s" constraint. Retain every unknown identity word.
  const words=norm(String(text).replace(/\bwhat['’]s\b/gi,'what is')
    .replace(/\b\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b/g,' ')).split(' ')
    .filter(w=>!FILLER.has(w)&&!MONTHS.has(w)&&!/^\d+(?:st|nd|rd|th)?$/.test(w));
  let residual=' '+words.join(' ')+' ';const found=new Set();
  for(const [alias,ids] of [...nbaAliases(teams)].sort((a,b)=>b[0].length-a[0].length)) {
    if(!residual.includes(' '+alias+' '))continue;
    if(ids.size!==1)return {found,error:true};
    found.add([...ids][0]);residual=residual.split(' '+alias+' ').join(' ');
  }
  return {found,error:!!residual.trim(),residual:residual.trim()};
}
function opponentIdentity(value,teams,aliases) {
  const link=/\[\[\d{4}[–-]\d{2}\s+([^\]|]+) season(?:\||\]\])/.exec(value);
  if(link)return teams.includes(link[1])?link[1]:null;
  const names=aliases.get(norm(cleanWiki(value).replace(/^\s*@\s*/,'')));
  return names?.size===1?[...names][0]:null;
}
export function nbaSeasonGames(text,year,teams) {
  text=String(text).replace(/<!--[\s\S]*?-->/g,'');
  const own=cleanWiki(/^\|\s*team\s*=\s*(.+)$/mi.exec(text)?.[1]);
  const end=/^\|\s*end_year\s*=\s*(\d{4})\s*$/mi.exec(text)?.[1];
  if(!/\{\{\s*Infobox NBA season\b/i.test(text)||!teams.includes(own)||+end!==year+1)throw new Error('NBA season identity unavailable');
  const heading=/^===\s*Regular season\s*===\s*$/mi.exec(text);
  if(!heading)throw new Error('NBA regular-season log unavailable');
  const section=text.slice(heading.index+heading[0].length).split(/^={2,3}[^=]/m)[0];
  const start=/\{\{\s*NBA game log start\s*\|/i.exec(section);
  const log=start?templateAt(section,start.index):null;
  if(!log||cleanWiki(log[1])!==own||!log.some(arg=>/^end_year\s*=\s*\d{4}$/.test(arg.trim())&&+arg.split('=')[1]===year+1))throw new Error('NBA game-log identity unavailable');
  const aliases=nbaAliases(teams),games=[];
  for(const chunk of section.split(/\n\|-/)) {
    const cells=[...chunk.matchAll(/^\|\s*(.*)$/gm)].map(m=>m[1]);
    if(!/^\d+$/.test(cells[0]||''))continue;
    const marker=/\{\{\s*Game-(won|lost)\s*\}\}/i.exec(chunk)?.[1]?.toLowerCase();
    const begins=[...String(cells[3]||'').matchAll(/\{\{\s*NBA game\s*\|/gi)];
    if(!marker&&!begins.length)continue; // Scheduled/TBD rows carry no facts.
    if(begins.length!==1)throw new Error('Completed NBA score template unavailable');
    const args=templateAt(cells[3],begins[0].index);if(!args)throw new Error('NBA score template incomplete');
    const fields=new Map();
    for(const arg of args.slice(1)) {
      const equal=arg.indexOf('=');if(equal<0)continue;
      const key=arg.slice(0,equal).trim().toLowerCase();
      if(fields.has(key))throw new Error('NBA score template has duplicate fields');
      fields.set(key,arg.slice(equal+1).trim());
    }
    const pf=fields.get('pf'),pa=fields.get('pa'),id=fields.get('id'),ot=fields.get('ot');
    if(!/^\d{1,3}$/.test(pf||'')||!/^\d{1,3}$/.test(pa||'')||id&&!/^\d{10}$/.test(id)||ot&&!/^\d{1,2}$/.test(ot))throw new Error('NBA final points or game ID unavailable');
    if(!marker||+pf===+pa||((marker==='won')!==(+pf>+pa)))throw new Error('NBA score and completion marker disagree');
    const dates=parsedDates(cleanWiki(cells[1]),year);
    let date=dates.dates.length===1&&!dates.invalid?dates.dates[0]:null;
    if(date&&+date.slice(5,7)<7)date=(year+1)+date.slice(4);
    const opponent=opponentIdentity(cells[2],teams,aliases);
    if(!date||!opponent||opponent===own)throw new Error('Completed NBA fixture identity unavailable');
    const road=/^\s*@/.test(cells[2]);
    games.push({date,home_team:road?opponent:own,away_team:road?own:opponent,
      home_score:road?+pa:+pf,away_score:road?+pf:+pa,source_match_id:id||null,overtime_periods:+ot||0});
  }
  if(!games.length)throw new Error('NBA season contains no verified completed fixtures');
  const ids=games.map(g=>g.source_match_id).filter(Boolean);
  if(new Set(ids).size!==ids.length)throw new Error('NBA fixture IDs duplicated');
  return games;
}

export async function nbaScore(raw,intent,q=new URLSearchParams(),infer=false) {
  const text=String(raw||''),explicit=/\bnba\b|\bnational basketball association\b/i.test(text);
  // Championship, preseason and other leagues retain their existing routes.
  if((!explicit&&!infer)||/\bfinals\b|\bplayoffs?\b|\bpreseason\b|\bwnba\b|\bncaa\b|\bnba cup\b/i.test(text))return null;
  const now=new Date(),today=now.toISOString().slice(0,10),active=now.getUTCMonth()>=7?now.getUTCFullYear():now.getUTCFullYear()-1;
  const parsed=parsedDates(text,active),requested=parsed.dates[0];
  // Older and summer exact-date requests keep the historical Finals path.
  const season=requested?(+requested.slice(0,4)-(+requested.slice(5,7)<7?1:0)):active;
  if(requested&&(season<2025||+requested.slice(5,7)>=5&&+requested.slice(5,7)<=9))return null;
  const registryBody=(await wikiPages(['National Basketball Association'],3600))[0],registry=pageText(registryBody.data);
  const teams=nbaTeams(registry.parse?.wikitext?.['*']),named=nbaResolve(text,teams);
  // Fully establish sport ownership before enforcing NBA constraints.
  if(!explicit&&(named.error||!named.found.size||named.found.size>2))return null;
  if(parsed.invalid)return refusal(intent,'The supplied NBA calendar date is invalid; no fixture was substituted.','invalid_date');
  if(parsed.dates.length>1)return refusal(intent,'Specify one NBA calendar date; no fixture was substituted.','ambiguous_game');
  if(/\blive\b|\bin progress\b|\bcurrent(?:ly)?\b|\bright now\b/i.test(text))return refusal(intent,'The licensed season logs verify completed NBA results, not a live clock or current score.','live_not_verified');
  if(named.error||!named.found.size||named.found.size>2)return refusal(intent,'Name one NBA team or two unambiguous opponents; unknown constraints were not discarded.','matchup_mismatch');
  const relatives=[...new Set(text.toLowerCase().match(/\b(?:today|yesterday|tomorrow|tonight)\b/g)||[])];
  const relativeDates=[...new Set(relatives.map(word=>new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()+(word==='yesterday'?-1:word==='tomorrow'?1:0))).toISOString().slice(0,10)))];
  if(relativeDates.length>1||relativeDates.length&&requested&&relativeDates[0]!==requested)return refusal(intent,'The supplied NBA calendar-date constraints conflict.','conflicting_date');
  const date=requested||relativeDates[0]||null;
  if(!date&&/\b(?:19|20)\d{2}\b/.test(text))return refusal(intent,'A season or year alone identifies multiple NBA games; supply one exact date.','ambiguous_game');
  if(date&&relativeDates.length&&[...text.matchAll(/\b((?:19|20)\d{2})\b/g)].some(m=>m[1]!==date.slice(0,4)))return refusal(intent,'The NBA year and relative date conflict.','conflicting_date');
  const year=date?(+date.slice(0,4)-(+date.slice(5,7)<7?1:0)):active;
  if(year<2025||year>active)return refusal(intent,'This regular-season route verifies NBA results from 2025–26 onwards.','unsupported_game');
  let designatedHome=null,designatedAway=null;
  const connector=/\s+(vs\.?|versus|against|at|@)\s+/i.exec(text);
  if(connector) {
    const left=nbaResolve(text.slice(0,connector.index),teams),right=nbaResolve(text.slice(connector.index+connector[0].length),teams);
    if(left.error||right.error||left.found.size!==1||right.found.size!==1||[...left.found][0]===[...right.found][0])return refusal(intent,'Both NBA matchup sides must identify different unambiguous teams.','matchup_mismatch');
    if(/^(at|@)$/i.test(connector[1])) {designatedAway=[...left.found][0];designatedHome=[...right.found][0];}
  }
  for(const [key,value] of [['team',q.get('team')],['home',q.get('home_team')||q.get('home')],['away',q.get('away_team')||q.get('away')]]) {
    if(!value||/^(?:\{.*\}|:?(?:team|home|away))$/i.test(value))continue;
    const supplied=nbaResolve(value,teams),id=[...supplied.found][0];
    // `team` accepts a whole matchup question as the primary input. Secondary
    // team/home/away fields remain single identities, so another question's
    // calendar or matchup constraints cannot be silently discarded.
    const primaryTeam=key==='team'&&!['question','game','query','q'].some(name=>q.get(name))
      &&!((q.get('home_team')||q.get('home'))&&(q.get('away_team')||q.get('away')));
    const limit=primaryTeam&&/\b(?:vs\.?|versus|against|between|at)\b|\s@\s/i.test(value)?2:1;
    if(supplied.error||!supplied.found.size||supplied.found.size>limit||![...supplied.found].every(team=>named.found.has(team)))return refusal(intent,'A separately supplied NBA team contradicts the requested game.','matchup_mismatch');
    if(key==='home') {if(designatedHome&&designatedHome!==id)return refusal(intent,'The NBA home-team constraints conflict.','home_team_mismatch');designatedHome=id;}
    if(key==='away') {if(designatedAway&&designatedAway!==id)return refusal(intent,'The NBA away-team constraints conflict.','home_team_mismatch');designatedAway=id;}
  }
  const first=[...named.found][0],title=team=>`${year}–${String(year+1).slice(-2)} ${team} season`;
  const requestedTitles=[...named.found].map(title),bodies=await wikiPages(requestedTitles);
  const pages=new Map(requestedTitles.map((name,i)=>[name,bodies[i]]));
  const primary=pageText(pages.get(title(first)).data);
  if(primary.parse?.title!==title(first))return refusal(intent,'The NBA team-season page identity could not be verified.','source_not_verified');
  const pool=nbaSeasonGames(primary.parse.wikitext['*'],year,teams).filter(g=>[...named.found].every(team=>[g.home_team,g.away_team].includes(team))&&(!date||g.date===date)&&g.date<=today);
  pool.sort((a,b)=>b.date.localeCompare(a.date));
  if(!pool.length)return refusal(intent,'No completed NBA result matches every supplied team and date; no scheduled score was invented.','not_final');
  // Choose latest first, then enforce designated sides. Do not choose an older
  // home game when the actual latest game was away.
  const game=pool[0];
  if(pool.length>1&&(date||pool[1].date===game.date))return refusal(intent,'The NBA calendar fixture is ambiguous.','ambiguous_game');
  if(designatedHome&&game.home_team!==designatedHome||designatedAway&&game.away_team!==designatedAway)return refusal(intent,'The supplied home/away designation contradicts the completed NBA fixture.','home_team_mismatch');
  const other=game.home_team===first?game.away_team:game.home_team,otherTitle=title(other);
  if(!pages.has(otherTitle))pages.set(otherTitle,(await wikiPages([otherTitle]))[0]);
  const second=pageText(pages.get(otherTitle).data);
  if(second.parse?.title!==otherTitle)return refusal(intent,'The opponent NBA season log could not be verified.','source_not_verified');
  const corroborators=nbaSeasonGames(second.parse.wikitext['*'],year,teams).filter(g=>g.date===game.date&&g.home_team===game.home_team&&g.away_team===game.away_team);
  const keys=['date','home_team','away_team','home_score','away_score','overtime_periods'];
  if(corroborators.length!==1||keys.some(key=>corroborators[0][key]!==game[key])||game.source_match_id&&corroborators[0].source_match_id&&game.source_match_id!==corroborators[0].source_match_id)return refusal(intent,'The two NBA season logs disagree on the exact completed fixture; no score was substituted.','source_conflict');
  const sources=[{name:'English Wikipedia',url:'https://en.wikipedia.org/wiki/National_Basketball_Association',license:'CC BY-SA 4.0',revision:registry.parse.revid},
    ...[title(first),otherTitle].map(name=>({name:'English Wikipedia',url:'https://en.wikipedia.org/wiki/'+encodeURIComponent(name.replaceAll(' ','_')),license:'CC BY-SA 4.0',revision:pageText(pages.get(name).data).parse.revid,fetched_at:new Date(pages.get(name).at).toISOString()}))];
  const body=resultBody({...game,league:'NBA',league_name:'NBA',competition_key:'nba',score_unit:'points'},intent,sources);
  return {...body,supported:true,state:'post',live:false,start_time:null,kickoff:null,time_precision:'date',
    selection:date?'exact_dated_fixture':named.found.size===2?'latest_recorded_completed_matchup':'latest_recorded_completed_team_game',
    ...(relativeDates.length?{request_date_basis:'UTC calendar constraint on source-published gameday',resolved_request_date:date}:{}),
    source_url:sources[1].url,source_fetched_at:new Date(Math.min(...[...pages.values()].map(b=>b.at))).toISOString(),
    cross_table_status:'agree',independent_source_agreement:false,
    completion_basis:'Both team-season logs agree on gameday, designated sides, final points, overtime and completed win/loss marker; game IDs agree where both are published. No live clock or tip-off time is claimed.',
    summary:(date?'':'Latest recorded completed result: ')+body.summary};
}
