// Rainfall-window timing derived only from the same retained forecast intervals.
// Allocations are modelled boundary fractions, not observed event times.
const DAY = 86400000;
const iso = n => new Date(n).toISOString();
const r1 = n => Math.round(n * 10) / 10;
export function rainWindowEvidence(periods, from, to, sourceUrl) {
  const valid = periods.filter(p => Number.isFinite(p.precip) && p.precip >= 0 && p.end > p.start);
  const starts = new Set([from]);
  for (const p of valid) {
    if (p.start >= from && p.start < to) starts.add(p.start);
    if (p.end - DAY >= from && p.end - DAY < to) starts.add(p.end - DAY);
  }
  let best = null;
  for (const start of [...starts].sort((a, b) => a - b)) {
    const end = Math.min(start + DAY, to);
    const contributions = valid.flatMap(p => {
      const a = Math.max(start, p.start), b = Math.min(end, p.end);
      return b > a ? [{ source_start:iso(p.start), source_end:iso(p.end),
        overlap_start:iso(a), overlap_end:iso(b), source_interval_precipitation_mm:p.precip,
        allocated_precipitation_mm:p.precip * (b - a) / (p.end - p.start),
        time_proportional_allocation:!!p.allocated || a !== p.start || b !== p.end }] : [];
    });
    if (!contributions.length) continue;
    const amount = contributions.reduce((v, c) => v + c.allocated_precipitation_mm, 0);
    const covered = contributions.reduce((v, c) => v + Date.parse(c.overlap_end) - Date.parse(c.overlap_start), 0);
    if (!best || amount > best.amount) best = {amount,start,end,covered,contributions};
  }
  if (!best) return null;
  return { value:r1(best.amount), unit:'mm', source_url:sourceUrl,
    source_period:{start:iso(best.start),end:iso(best.end)},
    duration_hours:(best.end-best.start)/3600000, coverage_hours:best.covered/3600000,
    complete:best.covered >= best.end-best.start-1,
    time_proportional_allocation:best.contributions.some(c=>c.time_proportional_allocation),
    contributions:best.contributions,
    method:'Maximum estimated precipitation in an up-to-24-hour window within the requested assessment. Timing identifies the interval integration window, not the exact occurrence or duration of a storm. Contributions retain source intervals and time-proportional boundary allocations. Equal unrounded maxima choose the earliest candidate window; incomplete coverage is not zero rainfall.' };
}
