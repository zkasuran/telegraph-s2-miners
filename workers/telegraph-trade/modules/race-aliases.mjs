// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Exact race-title aliases over the existing attributed F1DB/Wikipedia archive.
import {f1Database} from './f1-source.mjs';
import metadataText from './race-alias-metadata.json';
const metadata=JSON.parse(metadataText);
const key=s=>s.toLowerCase().replace(/\s+/g,' ').trim();
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/ /g,'\\s+');
const aliases=new Map();
const disputed=new Set();
function add(alias,title) {
  const k=key(alias),old=aliases.get(k);
  if(old&&old!==title)disputed.add(k);
  else aliases.set(k,title);
}
for(const r of f1Database().races) {
  const m=r.title.match(/^(\d{4}) (.+) Grand Prix$/);
  if(!m)continue;
  const [,year,label]=m;
  // Accentless forms are already supported by the underlying exact title keys.
  const labels=new Set([label,label.normalize('NFKD').replace(/[\u0300-\u036f]/g,'')]);
  for(const name of labels) {
    const forms=[`${year} ${name} GP`,`${name} GP in ${year}`,`${name} GP ${year}`,
      `${name} Grand Prix ${year}`,`${year} F1 ${name} GP`,`${year} F1 ${name} Grand Prix`,
      `${year} Formula One ${name} GP`,`${year} Formula One ${name} Grand Prix`,
      `${year} Formula 1 ${name} GP`,`${year} Formula 1 ${name} Grand Prix`];
    for(const form of forms) {
      add(form,r.title);
      for(const prefix of ['F1','Formula One','Formula 1'])add(prefix+' '+form,r.title);
    }
  }
}
for(const k of disputed)aliases.delete(k);
// Compile the same finite aliases into a prefix trie. A bounded request walks
// only matching characters, avoiding thousands of regex alternatives per call.
const trie={children:Object.create(null)};
for(const [alias,title] of aliases) {
  let node=trie;
  for(const char of alias)node=node.children[char]||(node.children[char]={children:Object.create(null)});
  node.title=title;
}
const word=char=>/[\p{L}\p{N}_]/u.test(char||'');
const charAt=(s,i)=>i>=0&&i<s.length?String.fromCodePoint(s.codePointAt(i)):'';
function before(s,i) {
  const last=s.charCodeAt(i-1);
  return charAt(s,last>=0xdc00&&last<=0xdfff?i-2:i-1);
}
export function raceAliases(event) {
  if(typeof event!=='string'||event.length>300||/[\x00-\x1f]/.test(event))return null;
  // Every alias in the finite source-derived map contains GP, a Formula/F1
  // marker, or a year after Grand Prix. Ordinary full titles need no scan of
  // the large alias expression; this guard cannot suppress a mapped alias.
  if(!/\bGP\b|\bGrand\s+Prix\s+\d{4}\b|\b(?:F1|Formula\s+(?:One|1))\b/i.test(event))return null;
  const changes=[];let proposition='',copied=0;
  for(let start=0;start<event.length;) {
    const first=charAt(event,start);
    if(word(before(event,start))){start+=first.length;continue;}
    let node=trie,offset=start,match=null;
    while(offset<event.length) {
      let char=charAt(event,offset),end=offset+char.length;
      if(/\s/u.test(char)) {
        char=' ';
        while(end<event.length&&/\s/u.test(charAt(event,end)))end+=charAt(event,end).length;
      } else char=char.toLowerCase();
      node=node.children[char];if(!node)break;
      offset=end;
      if(node.title&&!word(charAt(event,offset)))match={end:offset,title:node.title};
    }
    if(match) {
      const input=event.slice(start,match.end);
      changes.push({input,title:match.title});
      proposition+=event.slice(copied,start)+match.title;copied=match.end;start=match.end;
    } else start+=first.length;
  }
  proposition+=event.slice(copied);
  if(!changes.length||proposition===event)return null;
  return {proposition,changes,abbreviation_source:metadata.source,
    scope:'Exact dated race-title substitution only; year, complete predicate, negation, date constraints and every other word retained. Session-specific archives remain authoritative.'};
}
