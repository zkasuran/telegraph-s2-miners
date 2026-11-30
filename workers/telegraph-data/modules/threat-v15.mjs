import {threatV14} from './threat-v14.mjs';
import {parseObservationPeriod, assessObservationPeriod} from './threat-observation-period.mjs';

export async function threatV15(raw, deps) {
  const period = parseObservationPeriod(raw);
  if (!period) return threatV14(raw, deps);
  const previous = await threatV14(period.indicatorInput || raw, deps);
  return assessObservationPeriod(previous, period, String(raw || '').trim());
}
