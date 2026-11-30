// Render only retrieved categories; unknown periods never become near-normal.
const seasons=['JFM','FMA','MAM','AMJ','MJJ','JJA','JAS','ASO','SON','OND','NDJ','DJF'];
const category=c=>({A:'above',B:'below',N:'near',EC:'no tilt'}[c]);
const same=(a,b)=>a && b && a.categories.join(',')===b.categories.join(',');
const period=o=>o.valid_season?.split(' ')[0] || seasons[Number(o.start.slice(5))-1];
const classes=o=>o.categories.map(category).join('/');
const phase=e=>e.synopsis.match(/^(El Niño|La Niña|ENSO-neutral)\b/u)?.[1] || '';

export function seasonalBrief(plan,enso,outlooks,complete) {
  const prefix=phase(enso)?phase(enso)+'; ':'';
  const candidates=[];
  const rain=outlooks.find(o=>o.variable==='rainfall');
  const temp=outlooks.find(o=>o.variable==='temperature');
  if(plan.country==='Kenya' && rain && temp && rain.start===temp.start && rain.end===temp.end) {
    const heading=`${plan.location} ${period(rain)}${rain.start.slice(0,4)}`;
    const facts=same(rain,temp)?`rain/temp ${classes(rain)} normal`:
      `rain ${classes(rain)}, temp ${classes(temp)} normal`;
    const tail=complete?'':'; other months unverified';
    candidates.push(`${prefix}${heading} ${facts}${tail}.`,`${heading} ${facts}${tail}.`);
  }
  if(['USA','United States'].includes(plan.country) && rain && temp) {
    const starts=[...new Set(outlooks.map(o=>o.start))].sort();
    const groups=starts.map(start=>({rain:outlooks.find(o=>o.start===start&&o.variable==='rainfall'),temp:outlooks.find(o=>o.start===start&&o.variable==='temperature')}));
    const full=groups.every(g=>g.rain&&g.temp);
    if(complete && full && groups.every(g=>same(g.rain,rain)&&same(g.temp,temp))) {
      const text=`${plan.location} ${groups.map(g=>period(g.rain)).join('/')} rain ${classes(rain)}, temp ${classes(temp)} normal.`;
      candidates.push(prefix+text,text);
    }
    if(complete && full) {
      const text=`${plan.location} `+groups.map(g=>`${period(g.rain)}: rain ${classes(g.rain)}, temp ${classes(g.temp)}`).join('; ')+'.';
      candidates.push(prefix+text,text);
    }
  }
  if(plan.country==='India') {
    const text=`${plan.location}: local six-month rain/temp categories unverified.`;
    candidates.push(prefix+text,text);
  }
  const fallback=complete?'Official seasonal rain/temp categories are available in the cited maps.':
    'Full six-month local rainfall/temperature categories partly unavailable.';
  candidates.push(prefix+fallback,fallback);
  return candidates.find(s=>s.length<=80);
}
