// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Scores: CC0 Openfootball. Combined snapshot/aliases: ODbL 1.0; see source.card.json.
import fixtureText from './fixtures.json';
import raceText from './race-checks.json';
import {clubKey,clubIdentities} from '../club-identity.mjs';
const archive = JSON.parse(fixtureText);
const raceArchive = JSON.parse(raceText);
export function fixtureDatabase() { return archive; }
const byDate = new Map();
for (const record of archive.records) {
  if (!byDate.has(record.date)) byDate.set(record.date, []);
  byDate.get(record.date).push(record);
}
const normalize = text => String(text).normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const teamIdentity = clubIdentities(archive.aliases);
function validDate(year, month, day) {
  if (!/^\d{4}$/.test(String(year))) return null;
  const date = `${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
  const value = Date.parse(date);
  return Number.isFinite(value) && new Date(value).toISOString().slice(0,10) === date ? date : null;
}
export function strictEventDate(fields, clean) {
  const raw = fields.date || fields.election_date || '';
  // Options can precede or follow numeric positional arguments in Wikimedia templates.
  const template = raw.match(/\{\{\s*(?:start date(?: and age)?|dts|date)\s*\|([^{}]+)\}\}/i);
  if (template) {
    const args = template[1].split('|').map(x => x.trim()).filter(x => !x.includes('='));
    if (args.length === 3 && args.every(x => /^\d+$/.test(x))) return validDate(...args);
  }
  let text = clean(raw);
  if (!text) return null;
  if (fields.year && !/\b\d{4}\b/.test(text)) text += ' ' + clean(fields.year);
  const months = 'January February March April May June July August September October November December'.split(' ');
  let match = text.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (match) {
    const month = months.findIndex(x => x.toLowerCase() === match[2].toLowerCase()) + 1;
    return month ? validDate(match[3],month,match[1]) : null;
  }
  match = text.match(/^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/);
  if (match) {
    const month = months.findIndex(x => x.toLowerCase() === match[1].toLowerCase()) + 1;
    return month ? validDate(match[3],month,match[2]) : null;
  }
  match = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? validDate(...match.slice(1)) : null;
}
export function strictLeadDate(extract, fields) {
  const lead=String(extract).split('\n')[0];
  const matches=[...lead.matchAll(/\b(?:held|played|took place|contested)\s+on\s+(\d{1,2}\s+[A-Za-z]+\s+\d{4}|[A-Za-z]+\s+\d{1,2},?\s+\d{4})\b/g)];
  if (matches.length!==1) return null;
  const date=strictEventDate({date:matches[0][1]},String);
  return date && (!fields.year || String(fields.year).trim()===date.slice(0,4)) ? date : null;
}
function unresolved(event, reason) {
  return {intent:'EVENT_OUTCOME_RESOLUTION',event,resolved:false,outcome:'unresolved',
    winner:null,resolved_at:null,sources:[],summary:`Unresolved. ${reason}`,
    confidence:0.2,answered_from:'source-checked-abstention',as_of:new Date().toISOString()};
}
export function resolveFixture(event) {
  if (event.length > 300 || /[\x00-\x1f]/.test(event)) return null;
  const dates = [...event.matchAll(/\b(\d{4}-\d{2}-\d{2})\b/g)];
  if (dates.length !== 1) return null;
  const date = dates[0][1];
  if (!validDate(...date.split('-')) || date > new Date().toISOString().slice(0,10))
    return unresolved(event,'The fixture date is invalid or in the future.');
  let text = event.trim().replace(/[?.]+$/,'');
  let claimed = null; let teams;
  let match = text.match(/^Did (.+?) win (?:against|versus|vs\.?) (.+?) on (\d{4}-\d{2}-\d{2})$/i);
  if (match) {
    teams=[teamIdentity(match[1]),teamIdentity(match[2])]; claimed=teams[0];
  } else {
    text = text.replace(/^(?:Who won|What was the (?:result|outcome) of|Resolve (?:the )?(?:outcome of )?)\s+/i,'');
    match = text.match(/^(.+?)\s+(?:vs\.?|versus|against)\s+(.+?)\s+on\s+(\d{4}-\d{2}-\d{2})$/i);
    if (!match) return null;
    teams=[teamIdentity(match[1]),teamIdentity(match[2])];
  }
  if (teams.some(x => !x) || teams[0] === teams[1]) return null;
  const records=(byDate.get(date)||[]).filter(r => r.teams.map(clubKey).includes(teams[0]) && r.teams.map(clubKey).includes(teams[1]));
  if (records.length !== 1) return null;
  const r=records[0];
  const winnerIndex=r.scores[0] === r.scores[1] ? -1 : r.scores[0] > r.scores[1] ? 0 : 1;
  const winner=winnerIndex<0 ? null : r.teams[winnerIndex];
  const yes=claimed ? winner!==null && clubKey(winner)===claimed : winner!==null;
  const score=r.scores.join('-');
  const result=winner ? `${winner} defeated ${r.teams[1-winnerIndex]} ${r.scores[winnerIndex]}-${r.scores[1-winnerIndex]} on ${date}.` :
    `${r.teams[0]} and ${r.teams[1]} drew ${score} on ${date}; neither team won.`;
  return {intent:'EVENT_OUTCOME_RESOLUTION',event,resolved:true,outcome:yes?'yes':'no',resolved_yes:yes,
    winner,resolved_at:date,event_date:date,score,home_team:r.teams[0],away_team:r.teams[1],
    home_score:r.scores[0],away_score:r.scores[1],league:r.league,season:r.season,
    summary:(claimed?(yes?'Yes. ':'No. '):'')+result,confidence:0.9,
    sources:[r.source,r.checked_against],source:'Openfootball (CC0); independently checked against OpenLigaDB (ODbL)',
    source_url:r.source,checked_at:r.checked_at,source_snapshot_built_at:archive.built_at,
    answered_from:'cross-checked-openfootball-archive',
    attribution:'Scores from Openfootball, CC0 1.0. Independent check: OpenLigaDB, Open Database License 1.0. No endorsement.',
    response_text_license:'CC0-1.0',snapshot_database_license:archive.license,
    database_license_url:archive.license_url,
    database_url:'https://telegraph-trade.margyn.workers.dev/event-outcome/database',as_of:new Date().toISOString()};
}
export function footballFinalTopic(question) {
  // Exact date + both full participant names can identify a uniquely matching final article.
  let text=question.trim().replace(/[?.]+$/,'').replace(/^(?:Who won|What was the (?:result|outcome) of)\s+/i,'');
  const match=text.match(/^(.+?)\s+(?:vs\.?|versus|against)\s+(.+?)\s+on\s+(\d{4})-(\d{2})-(\d{2})$/i);
  return match && validDate(...match.slice(3)) ? {teams:match.slice(1,3),date:match.slice(3).join('-'),year:match[3]} : null;
}
export function finalArticleMatches(match, page, record) {
  return record?.event_date===match.date && match.teams.every(t => record.participants.some(p => normalize(p)===normalize(t))) &&
    /\bfinal\b/i.test(page.title);
}
export function crosscheckRace(fields, record) {
  const year=String(fields.year||'').trim(), round=String(fields.race_no||'').trim();
  if (!/^\d{4}$/.test(year) || !/^\d{1,2}$/.test(round)) return null;
  const races=raceArchive.races.filter(r=>r.year===Number(year) && r.round===Number(round));
  if (races.length!==1 || races[0].date!==record.event_date || normalize(races[0].winner_id)!==normalize(record.winner)) return null;
  return races[0];
}
