// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Identity normalization only; aliases come from the existing ODbL snapshot.
const codes=new Set(['fc','sc','sv','vfl','vfb','tsg','fsv','sg','bv','bsc','dsc']);
const norm=text=>String(text).normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
  .toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const tokens=text=>norm(text).split(' ').filter(x=>!codes.has(x));
// Canonical record grouping retains the previously sourced historical club IDs.
// This lossy grouping is never applied to an untrusted request name.
export const clubKey=text=>tokens(text).filter(x=>!/^\d+$/.test(x)).join(' ');
const aliasKey=text=>tokens(text).join(' ');
export function clubIdentities(sourcedAliases){
  const index=new Map();
  function add(name,id){
    const key=aliasKey(name);if(!key)return;
    if(!index.has(key))index.set(key,new Set());index.get(key).add(id);
  }
  for(const [team,names] of Object.entries(sourcedAliases)){
    for(const name of names){
      add(name,clubKey(team));
      // Preserve established numberless short names such as Bayer Leverkusen.
      // Only sourced aliases are shortened; request numbers are never erased.
      add(clubKey(name),clubKey(team));
      // A sourced "1. FC/FSV ..." ordinal may be omitted, as in "Mainz 05".
      // Every remaining number must still agree: 06, II, 2 and extra years fail.
      const ordinal=String(name).match(/^1\.\s+(?:FC|FSV)\s+(.+)$/i);
      if(ordinal)add(ordinal[1],clubKey(team));
    }
  }
  return text=>{
    const ids=index.get(aliasKey(text));
    return ids?.size===1?[...ids][0]:null;
  };
}
