// Recover a feasible exact sentence count after greedy selection stalls.
// Only complete, dependency-closed source runs are considered. No rewriting.
export function exactCountSelection(candidates, eligible, dependencies, importance, target, budget, required=new Set()) {
  if (!Number.isInteger(target) || target<1 || target>8 || budget<0) return null;
  const n=candidates.length, stride=budget+1;
  const blocks=Array.from({length:n},()=>[]);
  for (let start=0;start<n;start++) {
    let cost=0,score=0,valid=true;
    for (let end=start;end<n && end<start+target;end++) {
      cost+=candidates[end].words; score+=importance[end];
      valid=valid && eligible.has(end) && dependencies[end]!==null;
      if (!valid || cost>budget) break;
      // Each dependency must remain inside this run, including quote attribution.
      let closed=true;
      for (let i=start;i<=end && closed;i++) {
        closed=dependencies[i].every(j=>j>=start && j<=end);
      }
      if (closed) blocks[start].push({start,end,cost,score,count:end-start+1});
    }
  }
  const states=Array.from({length:n+1},()=>new Map());
  states[0].set(0,{count:0,cost:0,score:0,previous:null,block:null});
  function put(position,state) {
    const key=state.count*stride+state.cost;
    const previous=states[position].get(key);
    if (!previous || state.score>previous.score) states[position].set(key,state);
  }
  for (let pos=0;pos<n;pos++) {
    // For the same count, a cheaper state with at least this score dominates.
    const frontier=[...states[pos].values()].sort((a,b)=>a.count-b.count || a.cost-b.cost);
    const best=Array(target+1).fill(-Infinity);
    for (const state of frontier) {
      if (state.score<=best[state.count]) continue;
      best[state.count]=state.score;
      if (!required.has(pos)) put(pos+1,state);
      for (const block of blocks[pos]) {
        if (state.count+block.count>target || state.cost+block.cost>budget) continue;
        if (required.has(block.end+1)) continue;
        put(Math.min(n,block.end+2),{count:state.count+block.count,cost:state.cost+block.cost,
          score:state.score+block.score,previous:state,block});
      }
    }
    states[pos].clear();
  }
  let winner=null;
  for (const state of states[n].values()) {
    if (state.count===target && (!winner || state.score>winner.score)) winner=state;
  }
  if (!winner) return null;
  const indexes=[];
  for (let state=winner;state.block;state=state.previous) {
    for (let i=state.block.start;i<=state.block.end;i++) indexes.push(i);
  }
  return indexes.sort((a,b)=>a-b);
}
