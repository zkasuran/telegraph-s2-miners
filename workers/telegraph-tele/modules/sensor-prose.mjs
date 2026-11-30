// Complete-clause transport normalization only. The original assessment owns
// decimal arithmetic, field validation, bounds and factual answer rendering.
import {assessSuppliedSensor as originalAssessment} from './sensor-assessment.mjs';

const SUBJECTS = new Set(['question','query','q','text','input','content','data','readings','metrics']);
const DECIMAL = '[+-]?\\d+(?:\\.\\d+)?';
const METRIC = '(?:CPU temperature|air temperature|relative humidity|gas concentration|temperature|pressure|voltage|current|humidity|level|position|flow|vibration|power)';
const UNIT_WORDS = '(?:(?:degrees?\\s+)?(?:Celsius|Fahrenheit)|kelvins?)';
const UNITS = `(?:${UNIT_WORDS}|m³/s|L/min|m/s²|L/s|fraction|°C|°F|hPa|kPa|ppm|bar|mV|mA|kW|MW|cm|mm|ft|in|Pa|C|F|K|V|A|%|m|W)`;
const READING = `(?:measured\\s+)?${METRIC}\\s*(?:(?:is|was)\\s+|[:=]\\s*)?${DECIMAL}\\s*${UNITS}(?=\\s|$|[,;])`;
const START = new RegExp(`^([^;\\r\\n]+?)(?:;\\s*|:\\s*|,\\s*|\\r?\\n\\s*)(?=${READING})`, 'i');
const SEPARATOR = new RegExp(`;\\s*|\\r?\\n\\s*|,\\s*(?=${READING})`, 'gi');
const WORD_UNIT = new RegExp(`(${DECIMAL})\\s+(${UNIT_WORDS})(?=\\s|$|[,;)])`, 'gi');

export function assessSuppliedSensor(q) {
  const existing = originalAssessment(q);
  if (existing?.ok) return existing;
  const entries = [...q].filter(([key]) => SUBJECTS.has(key));
  // Conflicting representations stay with the original strict failure path.
  if (entries.length !== 1) return existing;
  const [key, raw] = entries[0];
  if (raw.length > 8000 || raw.trimStart().startsWith('{')) return existing;
  const text = raw.trim();
  const start = text.match(START);
  if (!start) return existing;
  const sensor = start[1].trim();
  const aliases = [];
  // Only complete reading clauses and expected-bound numeric unit positions
  // normalize. Device identifiers and all trailing claims remain untouched.
  const tail = text.slice(start[0].length).replace(SEPARATOR, '; ')
    .replace(WORD_UNIT, (_, value, alias) => {
      aliases.push(alias);
      const unit = /celsius$/i.test(alias) ? '°C' : /fahrenheit$/i.test(alias) ? '°F' : 'K';
      return `${value} ${unit}`;
    });
  const normalized = `${sensor}; ${tail}`;
  if (normalized === text) return existing;
  const params = new URLSearchParams(q);
  params.set(key, normalized);
  const answer = originalAssessment(params);
  if (!answer) return existing;
  return {...answer, input_normalization: {
    kind:'complete_clause_delimiters_and_temperature_unit_aliases',
    unit_aliases:[...new Set(aliases)],
    scope:'Transport spelling only; values, bounds, device identity and remaining clauses are preserved.'
  }};
}
