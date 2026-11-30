import DATA from "./telemetry-data.mjs";
import AAU from "./aau-data.mjs";
import AAU50 from "./aau-load50-data.mjs";
import AAU25 from "./aau-load25-data.mjs";
import AAU75 from "./aau-load75-data.mjs";
import {assessSupplied} from "./dc-assessment.mjs";

const INTENT = "DATACENTER_TELEMETRY_VERIFY_GENERAL";

function selectorText(subject) {
  const text = String(subject || "").trim().replace(/\s+/g, " ");
  const prefix = /^(?:What is the (?:historical )?measured power(?: draw)? (?:for|of)|(?:Read|Report|Show) (?:the )?(?:historical )?measured power(?: draw)? (?:for|of))\s+/i;
  // A bounded read question may explicitly request our canonical output unit.
  // Strip only that terminal unit suffix, only after a recognized read prefix.
  // Other units and extra claims remain part of the anchored source selector.
  const selector = prefix.test(text) ? text.replace(prefix, "").replace(/\s+in kW[?.]?$/i, "") : text;
  return selector.replace(/[?.]$/, "").trim();
}

function archivedRow(subject) {
  // A source-specific identifier selects an archived experiment, never a current site.
  const original = String(subject || "").trim().replace(/\s+/g, " ");
  // The registered legacy API accepts a whole question. Strip only a bounded
  // read-request envelope; the entire remaining identity must still match.
  // Never extract a valid selector from unrelated text or ignore extra claims.
  const normalized = selectorText(original);
  const separator = "\\s*[;,]\\s*";
  const reference = "(?:archive\\s+)?";
  // Accept the publisher's exact version-specific DOI without requiring a
  // decorative "DOI" prefix. The full facility/period/channel/time remains anchored.
  const aauSource = "(?:Zenodo 21262042|(?:DOI )?10\\.5281/zenodo\\.21262042|https://zenodo\\.org/records/21262042/?|https://doi\\.org/10\\.5281/zenodo\\.21262042)";
  // Source-native CSV headers identify the same instruments as our channel aliases.
  // The publisher declares these three columns in watts; other fields/units are
  // not electrical-channel aliases. Keep the entire source selector anchored.
  // Filenames select only the four already supported publisher files. Source,
  // instrument and timestamp remain mandatory; extra/conflicting claims fail.
  const aauFiles = [AAU, AAU25, AAU50, AAU75];
  const filePattern = aauFiles.map(data => data.file.replace(/\./g, "\\.")).join("|");
  const header = "Power Ch [123] \\(W\\)";
  const aau = normalized.match(new RegExp(`^AAU server room${separator}${reference}${aauSource}${separator}(?<period>idle period 1|(?:25|50|75)(?: percent|\\s*%) load period|${filePattern})${separator}(?:power channel (?<channel>[123])|(?<sourceChannels>${header}(?:\\s*\\+\\s*${header}){0,2})|power channels (?<channels>[123](?:\\s*\\+\\s*[123]){1,2}))${separator}(?<sample>latest archived sample|\\d{4}-\\d{2}-\\d{2}[ T]\\d{2}:\\d{2}:\\d{2}(?:\\.0{1,9})?)$`, "i"));
  if (aau) {
    const selectedFile = aauFiles.find(data => data.file.toLowerCase() === aau.groups.period.toLowerCase());
    const load = /^(25|50|75)/.exec(aau.groups.period)?.[1] || /_(25|50|75)_percent_load_period\.csv$/.exec(selectedFile?.file || "")?.[1];
    const data = load ? {25: AAU25, 50: AAU50, 75: AAU75}[load] : AAU;
    const period = load ? `${load} percent load period` : "idle period 1";
    const channels = (aau.groups.sourceChannels ? [...aau.groups.sourceChannels.matchAll(/Power Ch ([123]) \(W\)/gi)].map(m => Number(m[1])) :
      (aau.groups.channel || aau.groups.channels).split(/\s*\+\s*/).map(Number)).sort();
    // Repeated channels would double-count one instrument. Never silently dedupe.
    if (new Set(channels).size !== channels.length) return null;
    const latest = /^latest/i.test(aau.groups.sample);
    // Only an all-zero fraction preserves the recorded whole second. Do not
    // round nonzero fractions or append a timezone to the source clock.
    const timestamp = latest ? data.rows[data.rows.length - 1][0] : aau.groups.sample.replace(/[Tt]/, " ").replace(/\.0+$/, "");
    let low = 0, high = data.rows.length - 1;
    while (low <= high) {
      const mid = (low + high) >>> 1;
      const row = data.rows[mid];
      if (row[0] === timestamp) {
        // Actual source duplicates exist in the load-50 CSV. Refuse ambiguous
        // timestamps rather than picking one by binary-search implementation.
        if (data.rows[mid - 1]?.[0] === timestamp || data.rows[mid + 1]?.[0] === timestamp) return null;
        return {kind: "aau", key: `aau:${period}:${timestamp}:${channels.join("+")}`, row, data, period, channels, latest, selector: original};
      }
      if (row[0] < timestamp) low = mid + 1;
      else high = mid - 1;
    }
    return null;
  }
  const source = "(?:Zenodo 11372221|(?:DOI )?10\\.5281/zenodo\\.11372221|https://zenodo\\.org/records/11372221/?|https://doi\\.org/10\\.5281/zenodo\\.11372221)";
  // A space before % does not change the fan-duty unit. Also accept the exact
  // publisher header "FDC (%)" followed by its tabulated integer. Both forms
  // still require a complete source/table selector and an actually measured row.
  const match = normalized.match(new RegExp(`^Empa OCP server${separator}${reference}${source}${separator}Table (1|5)${separator}(?:(?:FDC|fan duty(?: cycle)?) (\\d+)(?:\\s*%| percent)|FDC \\(%\\) (\\d+))$`, "i"));
  if (!match) return null;
  const row = DATA.tables[match[1]].find(r => r.fdc_percent === Number(match[2] || match[3]));
  return row ? { row, table: match[1], selector: original } : null;
}

function archiveKey(selection) {
  return selection ? selection.key || `${selection.table}:${selection.row.fdc_percent}` : null;
}

function archiveSelection(q, subject) {
  // Resolve canonical identity independently of free-text alias precedence.
  const facilities = q.getAll("facility").map(v => v.trim()).filter(Boolean);
  if (new Set(facilities).size > 1) return {error: "Conflicting facility parameters were supplied."};
  const aliases = new Set(["facility", "question", "query", "q", "text", "input", "content", "data", "readings", "metrics"]);
  const candidates = [subject, ...[...q].filter(([key]) => aliases.has(key)).map(([, value]) => value)]
    .map(v => String(v || "").trim()).filter(Boolean);
  const selections = candidates.map(archivedRow).filter(Boolean);
  if (candidates.some(value => /^(?:Empa\s+OCP\s+server|AAU\s+server\s+room)\s*[;,]/i.test(selectorText(value)) && !archivedRow(value))) {
    return {error: "An archive identifier is incomplete, unsupported, or includes extra claims. No value is inferred for an unpublished condition, channel or timestamp."};
  }
  const keys = new Set(selections.map(archiveKey));
  if (keys.size > 1) return {error: "The supplied archive identifiers select different experimental conditions. Select one source and measured condition."};
  if (selections.length) {
    const facility = facilities[0];
    const expectedFacility = selections[0].kind === "aau" ? "aau server room" : "empa ocp server";
    if (facility && !archivedRow(facility) && facility.replace(/\s+/g, " ").toLowerCase() !== expectedFacility) {
      return {error: "The canonical facility does not identify the selected source experiment. Its archived power cannot be attributed to that facility."};
    }
    return {archived: selections[0]};
  }
  // A malformed/unsupported archive selector is never sent to a generative fallback.
  if (candidates.some(value => /(?:zenodo[ .]|zenodo\.|10\.5281\/zenodo)/i.test(value))) {
    return {error: "No unambiguous published measurement matches the archive selector. Supply an explicit Empa table/fan-duty condition or AAU supported period, unique power channels and unique source timestamp (or latest archived sample), with its published Zenodo record."};
  }
  return {};
}

function providedPower(subject) {
  // Only an explicitly measured/drawn value, not a capacity, estimate or threshold.
  const matches = [...subject.matchAll(/\b(?:measured (?:server |facility |rack )?power|power draw)\s*(?:is|was|=|:)?\s*([+-]?\d+(?:\.\d+)?)\s*(kW|MW|W)\b/g)];
  if (matches.length !== 1) return null;
  const raw = Number(matches[0][1]);
  const unit = matches[0][2];
  const kw = raw * ({ W: 0.001, kW: 1, MW: 1000 }[unit]);
  if (!Number.isFinite(kw) || kw < 0 || kw > 10000000) return null;
  return { power_kw: Number(kw.toFixed(6)), raw, unit };
}

const INPUT_ALIASES = new Set(['facility', 'question', 'query', 'q', 'text', 'input', 'content', 'data', 'readings', 'metrics']);
function powerRational(value, unit) {
  const raw = String(value);
  if (!/^[+-]?\d{1,16}(?:\.\d{1,12})?$/.test(raw)) throw new Error('Use an explicit finite decimal power with at most 12 decimal places.');
  const [whole, fraction = ''] = raw.replace(/^[+-]/, '').split('.');
  const factors = {W: [1n, 1n], kW: [1000n, 1n], MW: [1000000n, 1n]};
  const words = String(unit).toLowerCase();
  const canonical = /^watts?$/.test(words) ? 'W' : /^kilowatts?$/.test(words) ? 'kW' : /^megawatts?$/.test(words) ? 'MW' : unit;
  const factor = factors[canonical];
  if (!factor) throw new Error('Unsupported power unit; W, kW and MW symbols are case-sensitive.');
  return [BigInt(whole + fraction) * (raw.startsWith('-') ? -1n : 1n) * factor[0], 10n ** BigInt(fraction.length) * factor[1]];
}
const addRational = (a, b) => [a[0] * b[1] + b[0] * a[1], a[1] * b[1]];
function displayKilowatts(watts) {
  const negative = watts[0] < 0n, n = negative ? -watts[0] : watts[0], d = watts[1] * 1000n;
  const scaled = (n * 1000000n + d / 2n) / d;
  return Number(scaled) / 1000000 * (negative ? -1 : 1);
}

function comparePublishedPower(q, subject) {
  // A complete anchored comparison selects an actual historical source row.
  // Never treat an unrelated facility or a partial DOI as an instrument feed.
  const texts = [...new Set([subject, ...[...q].filter(([key]) => INPUT_ALIASES.has(key)).map(([, value]) => value)]
    .map(v => String(v || '').trim()).filter(Boolean))];
  const candidates = texts.filter(t => /^Compare submitted power\b/i.test(t));
  if (!candidates.length) return null;
  const fail = reason => ({intent: INTENT, ok: false, model_used: false, verdict: 'Insufficient information',
    verification_status: 'ambiguous_source_comparison', summary: `Insufficient information. ${reason}`,
    source: 'no unambiguous historical-source comparison', as_of: new Date().toISOString()});
  try {
    if (candidates.length !== 1) throw new Error('Supply one complete historical-source comparison.');
    const input = candidates[0];
    const match = input.match(/^Compare submitted power ([+-]?\d+(?:\.\d+)?) (kilowatts?|megawatts?|watts?|kW|MW|W) with (.+)$/i);
    if (!match) throw new Error('Use Compare submitted power <decimal> <unit> with <complete historical source selector>.');
    // A tolerance is available only when explicitly supplied by the caller.
    // It is not instrument uncertainty, a safety limit or a default envelope.
    const toleranceMatch = match[3].match(/^(.+?)\s+within ([+-]?\d+(?:\.\d+)?) (kilowatts?|megawatts?|watts?|kW|MW|W|percent|%)[?.]?$/i);
    const selector = (toleranceMatch ? toleranceMatch[1] : match[3]).trim();
    const native = new URLSearchParams();
    for (const [key, value] of q) native.append(key, INPUT_ALIASES.has(key) && value.trim() === input ? selector : value);
    const {archived, error} = archiveSelection(native, selector);
    if (error || !archived) throw new Error(error || 'An explicit supported source, condition, channel and unique timestamp are required.');
    const identity = archived.kind === 'aau' ? 'aau server room' : 'empa ocp server';
    if (texts.some(t => t !== input && selectorText(t) !== selectorText(selector) && t.replace(/\s+/g, ' ').toLowerCase() !== identity)) {
      throw new Error('Additional facility/question aliases conflict with the historical-source comparison.');
    }
    const supplied = powerRational(match[1], match[2]);
    if (supplied[0] < 0n || supplied[0] > 10000000000n * supplied[1]) throw new Error('Submitted power is outside the canonical nonnegative power range.');
    const source = archived.kind === 'aau'
      ? archived.channels.map(n => powerRational(archived.row[n], 'W')).reduce(addRational, [0n, 1n])
      : powerRational(archived.row.power_w, 'W');
    const delta = [supplied[0] * source[1] - source[0] * supplied[1], supplied[1] * source[1]];
    const matches = delta[0] === 0n;
    let tolerance;
    if (toleranceMatch) {
      const relative = /^(?:percent|%)$/i.test(toleranceMatch[3]);
      const requested = powerRational(toleranceMatch[2], relative ? 'W' : toleranceMatch[3]);
      if (requested[0] < 0n) throw new Error('A requested deviation tolerance must be nonnegative.');
      if (relative && source[0] === 0n) throw new Error('A percentage tolerance requires a nonzero published reference power; supply an absolute tolerance for a zero reference.');
      const watts = relative ? [source[0] * requested[0], source[1] * requested[1] * 100n] : requested;
      const magnitude = delta[0] < 0n ? -delta[0] : delta[0];
      tolerance = {value: toleranceMatch[2], unit: toleranceMatch[3],
        basis: 'explicit caller-selected deviation limit; not measurement uncertainty or an operating envelope',
        kind: relative ? 'percentage_of_published_source_power' : 'absolute_power_difference',
        absolute_power_kw: displayKilowatts(watts),
        display_decimals: 6,
        absolute_exact_kw: {numerator: String(watts[0]), denominator: String(watts[1] * 1000n)},
        inclusive: true, within: magnitude * watts[1] <= watts[0] * delta[1]};
    }
    // Reuse the source report, preserving all attribution and original time/scope.
    const report = verifyDatacenter(new URLSearchParams({facility: selector}), selector);
    if (report?.verification_status !== 'historical_source') throw new Error('The selected historical source could not be reported.');
    const submitted = displayKilowatts(supplied), difference = displayKilowatts(delta);
    const verdict = tolerance ? (tolerance.within ? 'Within tolerance' : 'Outside tolerance') : (matches ? 'Matches source' : 'Source mismatch');
    const deltaText = !matches && difference === 0 ? 'a nonzero difference below the six-decimal kW display resolution' : `signed difference ${difference} kW`;
    return {...report, facility: q.get('facility')?.trim() || input,
      verdict, verification_status: tolerance ? 'historical_source_tolerance_comparison' : 'historical_source_comparison', matches_source: matches,
      ...(tolerance ? {within_tolerance: tolerance.within,
        tolerance: Object.fromEntries(Object.entries(tolerance).filter(([key]) => key !== 'within'))} : {}),
      submitted_power_kw: submitted, source_difference_kw: difference,
      source_difference_exact_kw: {numerator: String(delta[0]), denominator: String(delta[1] * 1000n)},
      submitted_power: {value: match[1], unit: match[2]},
      comparison_scope: tolerance ? 'published value compared to explicit caller-selected deviation limit; not instrument calibration or operating-envelope verification' : 'exact published value; not instrument calibration or operating-envelope verification',
      independently_verified: false,
      summary: tolerance
        ? `${verdict}. Submitted power ${submitted} kW compared with published power ${report.power_kw} kW; ${deltaText}. Absolute deviation ${tolerance.within ? 'is within' : 'exceeds'} the explicitly requested inclusive limit ${tolerance.value} ${tolerance.unit}${tolerance.kind === 'percentage_of_published_source_power' ? ' of published source power' : ''}; exact source equality: ${matches ? 'yes' : 'no'}. This is a caller-selected deviation check, not instrument uncertainty, calibration or an operating-envelope verdict. ${report.summary}`
        : `${verdict}. Submitted power ${submitted} kW ${matches ? 'equals' : 'does not equal'} the selected published power ${report.power_kw} kW; ${deltaText}. Exact source-value comparison only, not instrument calibration or an operating-envelope verdict. ${report.summary}`};
  } catch (error) { return fail(error.message); }
}

function temperatureRational(value, unit) {
  const raw = String(value);
  if (!/^[+-]?\d{1,16}(?:\.\d{1,12})?$/.test(raw)) throw new Error('Use an explicit finite decimal temperature with at most 12 decimal places.');
  const [whole, fraction = ''] = raw.replace(/^[+-]/, '').split('.');
  const n = BigInt(whole + fraction) * (raw.startsWith('-') ? -1n : 1n), d = 10n ** BigInt(fraction.length);
  const words = String(unit).trim().replace(/\s+/g, ' ').toLowerCase();
  const canonical = /^(?:degrees? )?celsius$/.test(words) ? 'C' : /^(?:degrees? )?fahrenheit$/.test(words) ? 'F' : /^kelvins?$/.test(words) ? 'K' : unit;
  if (canonical === 'C' || canonical === '°C') return [n, d];
  if (canonical === 'F' || canonical === '°F') return [(n - 32n * d) * 5n, d * 9n];
  if (canonical === 'K') return [n * 100n - 27315n * d, d * 100n];
  throw new Error('Unsupported temperature unit; C, °C, F, °F and K symbols are case-sensitive.');
}

function comparePublishedTemperature(q, subject) {
  // Only compare a named CPU channel to the corresponding measured PDF column.
  // Table 1 distinguishes CPU-0 and CPU-1; Table 5 labels only TCPU. Never
  // silently substitute inlet/exhaust, maximum, modelled or another CPU value.
  const texts = [...new Set([subject, ...[...q].filter(([key]) => INPUT_ALIASES.has(key)).map(([, value]) => value)]
    .map(v => String(v || '').trim()).filter(Boolean))];
  const candidates = texts.filter(t => /^Compare submitted\b.*\btemperature\b/i.test(t));
  if (!candidates.length) return null;
  const fail = reason => ({intent: INTENT, ...(q.get('facility')?.trim() ? {facility: q.get('facility').trim()} : {}),
    ok: false, model_used: false, verdict: 'Insufficient information', verification_status: 'ambiguous_source_temperature_comparison',
    summary: `Insufficient information. ${reason}`, source: 'no unambiguous historical CPU-temperature comparison', as_of: new Date().toISOString()});
  try {
    if (candidates.length !== 1) throw new Error('Supply one complete historical CPU-temperature comparison.');
    const input = candidates[0];
    const match = input.match(/^Compare submitted (CPU(?:-[01])?) temperature ([+-]?\d+(?:\.\d+)?) ((?:degrees?\s+)?Celsius|(?:degrees?\s+)?Fahrenheit|kelvins?|°C|°F|C|F|K) with (.+)$/i);
    if (!match) throw new Error('Use Compare submitted <CPU-0/CPU-1 for Table 1, CPU for Table 5> temperature <decimal> <explicit unit> with <complete Empa historical selector>.');
    const cpu = match[1].toUpperCase(), selector = match[4].trim();
    const native = new URLSearchParams();
    for (const [key, value] of q) native.append(key, INPUT_ALIASES.has(key) && value.trim() === input ? selector : value);
    const {archived, error} = archiveSelection(native, selector);
    if (error || !archived || archived.kind === 'aau') throw new Error(error || 'This comparison requires a supported measured Empa CPU-temperature table and fan-duty condition.');
    if ((archived.table === '1' && cpu !== 'CPU-0' && cpu !== 'CPU-1') || (archived.table === '5' && cpu !== 'CPU')) {
      throw new Error('The named CPU scope is not the published temperature-column identity for this table.');
    }
    if (texts.some(t => t !== input && selectorText(t) !== selectorText(selector) && t.replace(/\s+/g, ' ').toLowerCase() !== 'empa ocp server')) {
      throw new Error('Additional facility/question aliases conflict with the historical CPU-temperature comparison.');
    }
    const supplied = temperatureRational(match[2], match[3]);
    if (supplied[0] * 100n < -27315n * supplied[1]) throw new Error('Submitted temperature is below absolute zero.');
    const sourceValue = cpu === 'CPU-0' ? archived.row.cpu0_temperature_c : archived.row.temperature_c;
    const source = temperatureRational(sourceValue, 'C');
    const delta = [supplied[0] * source[1] - source[0] * supplied[1], supplied[1] * source[1]];
    const matches = delta[0] === 0n;
    const report = verifyDatacenter(new URLSearchParams({facility: selector}), selector);
    if (report?.verification_status !== 'historical_source') throw new Error('The selected historical measurement could not be reported.');
    // This helper rounds rational values after comparison, to six decimals.
    const displayCelsius = rational => displayKilowatts([rational[0] * 1000n, rational[1]]);
    const submitted = displayCelsius(supplied), difference = displayCelsius(delta);
    const verdict = matches ? 'Matches source' : 'Source mismatch';
    const deltaText = !matches && difference === 0 ? 'a nonzero difference below the six-decimal Celsius display resolution' : `signed difference ${difference} degrees Celsius`;
    return {...report, facility: q.get('facility')?.trim() || input, temperature_c: sourceValue, temperature_scope: cpu,
      verdict, verification_status: 'historical_source_temperature_comparison', comparison_metric: 'CPU temperature', matches_source: matches,
      submitted_temperature_c: submitted, source_difference_c: difference,
      source_difference_exact_c: {numerator: String(delta[0]), denominator: String(delta[1])},
      submitted_temperature: {value: match[2], unit: match[3], scope: cpu},
      comparison_scope: 'exact published measured CPU temperature; not instrument calibration or operating-envelope verification',
      independently_verified: false,
      provenance: {...report.provenance, temperature_column: cpu === 'CPU' ? 'TCPU (°C)' : `T${cpu} (°C)`,
        raw_temperature_c: String(sourceValue), temperature_scope: cpu},
      summary: `${verdict}. Submitted ${cpu} temperature ${submitted} degrees Celsius ${matches ? 'equals' : 'does not equal'} the selected published measured ${cpu} temperature ${sourceValue} degrees Celsius; ${deltaText}. Empa historical Table ${archived.table}, fan duty ${archived.row.fdc_percent}%; measured server power ${report.power_kw} kW. Exact source-value comparison only, not inlet temperature, live telemetry, instrument calibration or an operating-envelope verdict. No collection timestamp or pass/fail threshold is supplied for this row.`};
  } catch (error) { return fail(error.message); }
}

function readPublishedTemperature(q, subject) {
  // Direct reads must retain the requested published CPU identity. The default
  // CPU-1 field in a power report must not stand in for a requested CPU-0 value.
  const texts = [...new Set([subject, ...[...q].filter(([key]) => INPUT_ALIASES.has(key)).map(([, value]) => value)]
    .map(v => String(v || '').trim()).filter(Boolean))];
  const candidates = texts.filter(t => /^(?:Read|Report|Show|What is the)\b/i.test(t) && /\btemperature\b/i.test(t));
  if (!candidates.length) return null;
  const fail = reason => ({intent: INTENT, ...(q.get('facility')?.trim() ? {facility: q.get('facility').trim()} : {}),
    ok: false, model_used: false, verdict: 'Insufficient information', verification_status: 'ambiguous_source_temperature_read',
    summary: `Insufficient information. ${reason}`, source: 'no unambiguous historical CPU-temperature reading', as_of: new Date().toISOString()});
  try {
    if (candidates.length !== 1) throw new Error('Supply one complete historical CPU-temperature read request.');
    const input = candidates[0];
    const match = input.match(/^(?:(?:Read|Report|Show) (?:the )?|What is the )(?:historical )?measured (CPU(?:-[01])?) temperature (?:for|of) (.+?)(?: in ((?:degrees?\s+)?Celsius|(?:degrees?\s+)?Fahrenheit|kelvins?|°C|°F|C|F|K))?[?.]?$/i);
    if (!match) throw new Error('Use Read historical measured <CPU-0/CPU-1 for Table 1, CPU for Table 5> temperature for <complete Empa source selector>, optionally in degrees Celsius.');
    const cpu = match[1].toUpperCase(), selector = match[2].trim();
    const native = new URLSearchParams();
    for (const [key, value] of q) native.append(key, INPUT_ALIASES.has(key) && value.trim() === input ? selector : value);
    const {archived, error} = archiveSelection(native, selector);
    if (error || !archived || archived.kind === 'aau') throw new Error(error || 'This read requires an explicit supported Empa measured CPU-temperature table and fan-duty condition.');
    if ((archived.table === '1' && cpu !== 'CPU-0' && cpu !== 'CPU-1') || (archived.table === '5' && cpu !== 'CPU')) {
      throw new Error('The requested CPU scope is not the published temperature-column identity for this table.');
    }
    if (texts.some(t => t !== input && selectorText(t) !== selectorText(selector) && t.replace(/\s+/g, ' ').toLowerCase() !== 'empa ocp server')) {
      throw new Error('Additional facility/question aliases conflict with the historical CPU-temperature read.');
    }
    const report = verifyDatacenter(new URLSearchParams({facility: selector}), selector);
    if (report?.verification_status !== 'historical_source') throw new Error('The selected historical source row could not be reported.');
    const value = cpu === 'CPU-0' ? archived.row.cpu0_temperature_c : archived.row.temperature_c;
    // Canonical temperature is always Celsius. Requested non-Celsius output is
    // separate, an exact arithmetic conversion of this same measured CPU column.
    const requested = requestedTemperature(value, match[3] || 'C', cpu);
    const converted = requested.unit !== '°C';
    return {...report, facility: q.get('facility')?.trim() || input, temperature_c: value, temperature_scope: cpu,
      verdict: 'Reading reported', independently_verified: false,
      provenance: {...report.provenance, temperature_column: cpu === 'CPU' ? 'TCPU (°C)' : `T${cpu} (°C)`,
        raw_temperature_c: String(value), temperature_scope: cpu},
      ...(converted ? {requested_temperature: requested} : {}),
      summary: `${converted ? `${requested.value} ${requested.unit}, converted from the published ${value} degrees Celsius. ` : `${value} degrees Celsius. `}Historical time-averaged measured ${cpu} temperature ${value} degrees Celsius at Empa, Table ${archived.table}, fan duty ${archived.row.fdc_percent}%; measured server power ${report.power_kw} kW. This is the explicitly selected published CPU column, not an inlet reading, CPU aggregate or live telemetry. No pass/fail threshold or collection timestamp is supplied for this row.`};
  } catch (error) { return fail(error.message); }
}

function requestedTemperature(value, unit, cpu) {
  const words = unit.trim().replace(/\s+/g, ' ').toLowerCase();
  // The pre-existing direct Celsius suffix was case-insensitive. Retain that
  // spelling; newly added F/K symbols remain case-sensitive.
  const canonical = /^(?:degrees? )?celsius$/.test(words) || /^(?:°?c)$/i.test(unit) ? '°C'
    : /^(?:degrees? )?fahrenheit$/.test(words) || unit === 'F' || unit === '°F' ? '°F'
    : /^kelvins?$/.test(words) || unit === 'K' ? 'K' : null;
  if (!canonical) throw new Error('Unsupported requested temperature unit; Fahrenheit and kelvin symbols are case-sensitive.');
  const celsius = temperatureRational(value, 'C');
  const converted = canonical === '°F' ? addRational([celsius[0] * 9n, celsius[1] * 5n], [32n, 1n])
    : canonical === 'K' ? addRational(celsius, [27315n, 100n]) : celsius;
  return {metric: `${cpu} temperature`, value: displayKilowatts([converted[0] * 1000n, converted[1]]), unit: canonical,
    source_value: value, source_unit: '°C', source_column: cpu === 'CPU' ? 'TCPU (°C)' : `T${cpu} (°C)`,
    conversion: canonical === '°F' ? 'C * 9 / 5 + 32' : canonical === 'K' ? 'C + 273.15' : 'identity',
    ...(canonical !== '°C' ? {unit_reference: 'https://www.nist.gov/pml/owm/si-units-temperature'} : {})};
}

function sourceDecimalNumber([numerator, denominator]) {
  // Requested power units may need more than six places (e.g. watts to MW).
  // Preserve the finite published decimal instead of silently discarding its
  // last digits. Canonical power_kw is still presented to six decimal places.
  let scale = 1n, places = 0;
  while (scale % denominator !== 0n && places < 18) {scale *= 10n; places++;}
  if (scale % denominator !== 0n) throw new Error('Requested source conversion is not a supported finite decimal.');
  const integer = numerator * (scale / denominator), negative = integer < 0n;
  const digits = String(negative ? -integer : integer).padStart(places + 1, '0');
  return Number((negative ? '-' : '') + (places ? `${digits.slice(0, -places)}.${digits.slice(-places)}` : digits));
}

function readPublishedPower(q, subject) {
  // Power-only unit requests select the same complete, published source row
  // as canonical kW reads. Preserve the existing case-insensitive kW route.
  const texts = [...new Set([subject, ...[...q].filter(([key]) => INPUT_ALIASES.has(key)).map(([, value]) => value)]
    .map(v => String(v || '').trim()).filter(Boolean))];
  const pattern = /^(?:What is the (?:historical )?measured power(?: draw)? (?:for|of)|(?:Read|Report|Show) (?:the )?(?:historical )?measured power(?: draw)? (?:for|of))\s+(.+?)\s+in (watts?|kilowatts?|megawatts?|W|MW)[?.]?$/i;
  const candidates = texts.filter(t => pattern.test(t));
  if (!candidates.length) return null;
  const fail = reason => ({intent: INTENT, ...(q.get('facility')?.trim() ? {facility: q.get('facility').trim()} : {}),
    ok: false, model_used: false, verdict: 'Insufficient information', verification_status: 'ambiguous_source_power_read',
    summary: `Insufficient information. ${reason}`, source: 'no unambiguous historical power reading', as_of: new Date().toISOString()});
  try {
    if (candidates.length !== 1) throw new Error('Supply one complete historical power read request.');
    const input = candidates[0], match = input.match(pattern), selector = match[1].trim();
    const divisor = powerRational('1', match[2]);
    const unit = divisor[0] === 1n ? 'W' : divisor[0] === 1000n ? 'kW' : 'MW';
    const native = new URLSearchParams();
    for (const [key, value] of q) native.append(key, INPUT_ALIASES.has(key) && value.trim() === input ? selector : value);
    const {archived, error} = archiveSelection(native, selector);
    if (error || !archived) throw new Error(error || 'An explicit supported source, measured condition and unique channel/timestamp are required.');
    const identity = archived.kind === 'aau' ? 'aau server room' : 'empa ocp server';
    if (texts.some(t => t !== input && t.replace(/\s+/g, ' ').toLowerCase() !== identity &&
        archiveKey(archivedRow(t)) !== archiveKey(archived))) {
      throw new Error('Additional facility/question aliases conflict with the historical power read.');
    }
    const watts = archived.kind === 'aau'
      ? archived.channels.map(n => powerRational(archived.row[n], 'W')).reduce(addRational, [0n, 1n])
      : powerRational(archived.row.power_w, 'W');
    const value = sourceDecimalNumber([watts[0] * divisor[1], watts[1] * divisor[0]]);
    const report = verifyDatacenter(new URLSearchParams({facility: selector}), selector);
    if (report?.verification_status !== 'historical_source') throw new Error('The selected historical source row could not be reported.');
    return {...report, facility: q.get('facility')?.trim() || input, verdict: 'Reading reported', independently_verified: false,
      requested_power: {value, unit, source_value_w: sourceDecimalNumber(watts), source_unit: 'W',
        source_columns: archived.kind === 'aau' ? archived.channels.map(n => `Power Ch ${n} (W)`) : ['Pserver (W)'],
        conversion: `W / ${divisor[0]}`, ...(archived.kind === 'aau' && archived.channels.length > 1 ? {statistic: 'arithmetic sum of selected simultaneous channel watts'} : {})},
      summary: `${value} ${unit}. Requested power unit from the explicitly selected historical measured watts; canonical power ${report.power_kw} kW. ${report.summary}`};
  } catch (error) { return fail(error.message); }
}

function readPublishedReadings(q, subject) {
  // One fully consumed request, one actual source row, distinct measured columns.
  // No extraction from unrelated prose, assumed CPU identity or implicit units.
  const texts = [...new Set([subject, ...[...q].filter(([key]) => INPUT_ALIASES.has(key)).map(([, value]) => value)]
    .map(v => String(v || '').trim()).filter(Boolean))];
  const candidates = texts.filter(t => /^(?:Read|Report|Show|What is the)\b/i.test(t) && /\s+and\s+/i.test(t) && /\btemperature\b/i.test(t));
  if (!candidates.length) return null;
  const fail = reason => ({intent: INTENT, ...(q.get('facility')?.trim() ? {facility: q.get('facility').trim()} : {}),
    ok: false, model_used: false, verdict: 'Insufficient information', verification_status: 'ambiguous_source_multi_read',
    summary: `Insufficient information. ${reason}`, source: 'no unambiguous joint historical-source reading', as_of: new Date().toISOString()});
  try {
    if (candidates.length !== 1) throw new Error('Supply one complete joint historical-source read request.');
    const input = candidates[0];
    const match = input.match(/^(?:(?:Read|Report|Show) (?:the )?|What is the )(?:historical )?measured (.+?) (?:for|of) (.+?)[?.]?$/i);
    if (!match) throw new Error('Supply a complete measured power/CPU read and one full Empa source selector.');
    const operands = match[1].split(/\s+and\s+/i), selector = match[2].trim();
    if (operands.length < 2 || operands.length > 3) throw new Error('Supply two or three distinct measured power/CPU columns.');
    const native = new URLSearchParams();
    for (const [key, value] of q) native.append(key, INPUT_ALIASES.has(key) && value.trim() === input ? selector : value);
    const {archived, error} = archiveSelection(native, selector);
    if (error || !archived || archived.kind === 'aau') throw new Error(error || 'Joint CPU reads require a complete measured Empa table and fan-duty condition.');
    if (texts.some(t => t !== input && selectorText(t) !== selectorText(selector) && t.replace(/\s+/g, ' ').toLowerCase() !== 'empa ocp server')) {
      throw new Error('Additional facility/question aliases conflict with the joint historical-source read.');
    }
    const seen = new Set(), readings = [], temperatures = {};
    for (const operand of operands) {
      const reading = operand.match(/^(power(?: draw)?|CPU(?:-[01])? temperature)(?: in (.+))?$/i);
      if (!reading) throw new Error('Each operand must fully name a supported measured power or CPU column and optional output unit.');
      const isPower = /^power/i.test(reading[1]), cpu = isPower ? null : reading[1].split(' ')[0].toUpperCase();
      const metric = isPower ? 'power' : `${cpu} temperature`;
      if (seen.has(metric)) throw new Error('Repeated measured columns are ambiguous.');
      seen.add(metric);
      if (isPower) {
        const unit = reading[2] || 'kW', watts = powerRational(archived.row.power_w, 'W');
        const divisor = powerRational('1', unit);
        const normalized = divisor[0] === 1n ? 'W' : divisor[0] === 1000n ? 'kW' : 'MW';
        readings.push({metric, value: sourceDecimalNumber([watts[0] * divisor[1], watts[1] * divisor[0]]), unit: normalized,
          source_value: archived.row.power_w, source_unit: 'W', source_column: 'Pserver (W)', conversion: `W / ${divisor[0]}`});
      } else {
        if ((archived.table === '1' && cpu !== 'CPU-0' && cpu !== 'CPU-1') || (archived.table === '5' && cpu !== 'CPU')) {
          throw new Error('The requested CPU is not a published measured temperature-column identity for this table.');
        }
        const value = cpu === 'CPU-0' ? archived.row.cpu0_temperature_c : archived.row.temperature_c;
        readings.push(requestedTemperature(value, reading[2] || 'C', cpu));
        temperatures[cpu] = value;
      }
    }
    if (!Object.keys(temperatures).length) throw new Error('Joint CPU reads require an explicitly named measured CPU temperature.');
    const report = verifyDatacenter(new URLSearchParams({facility: selector}), selector);
    if (report?.verification_status !== 'historical_source') throw new Error('The selected historical source row could not be reported.');
    const {temperature_c: ignoredTemperature, temperature_scope: ignoredScope, cpu_temperatures_c: ignoredCPUs, ...base} = report;
    const scopes = Object.keys(temperatures);
    return {...base, facility: q.get('facility')?.trim() || input, verdict: 'Reading reported', independently_verified: false,
      requested_readings: readings,
      ...(scopes.length === 1 ? {temperature_c: temperatures[scopes[0]], temperature_scope: scopes[0]} : {temperatures_c: temperatures}),
      provenance: {...base.provenance, requested_columns: readings.map(r => r.source_column)},
      summary: `${readings.map(r => `${r.metric} ${r.value} ${r.unit}`).join('; ')}. Historical time-averaged measured Empa OCP server columns, Table ${archived.table}, fan duty ${archived.row.fdc_percent}%; canonical measured server power ${report.power_kw} kW. Requested units are arithmetic conversions of the original measured columns. CPU identities remain separate; no CPU aggregate, inlet value, live telemetry, pass/fail threshold or collection timestamp is inferred.`};
  } catch (error) { return fail(error.message); }
}

function comparePublishedReadings(q, subject) {
  // Joint verification uses the existing exact, source-identity-aware single
  // comparisons. Every submitted operand and the full source selector must be
  // consumed; neither a matching field nor an unrelated CPU can hide a mismatch.
  const texts = [...new Set([subject, ...[...q].filter(([key]) => INPUT_ALIASES.has(key)).map(([, value]) => value)]
    .map(v => String(v || '').trim()).filter(Boolean))];
  const candidates = texts.filter(t => /^Compare submitted\b/i.test(t) && /\s+and\s+/i.test(t));
  if (!candidates.length) return null;
  const fail = reason => ({intent: INTENT, ...(q.get('facility')?.trim() ? {facility: q.get('facility').trim()} : {}),
    ok: false, model_used: false, verdict: 'Insufficient information', verification_status: 'ambiguous_source_multi_comparison',
    summary: `Insufficient information. ${reason}`, source: 'no unambiguous joint historical-source comparison', as_of: new Date().toISOString()});
  try {
    if (candidates.length !== 1) throw new Error('Supply one complete joint historical-source comparison.');
    const input = candidates[0], match = input.match(/^Compare submitted (.+?) with (.+)$/i);
    if (!match) throw new Error('Use Compare submitted <reading> and <reading> with <complete historical source selector>.');
    const operands = match[1].split(/\s+and\s+/i), selector = match[2].trim();
    if (operands.length < 2 || operands.length > 3) throw new Error('Supply two or three distinct power/CPU readings for one published row.');
    const seen = new Set(), checks = [];
    for (const operand of operands) {
      const reading = operand.match(/^(power|CPU(?:-[01])? temperature) ([+-]?\d+(?:\.\d+)?) (kilowatts?|megawatts?|watts?|kW|MW|W|(?:degrees?\s+)?Celsius|(?:degrees?\s+)?Fahrenheit|kelvins?|°C|°F|C|F|K)$/i);
      if (!reading) throw new Error('Each operand must name a distinct supported power or CPU temperature, decimal value and explicit unit.');
      const isPower = reading[1].toLowerCase() === 'power';
      const metric = isPower ? 'power' : reading[1].split(' ')[0].toUpperCase() + ' temperature';
      if (seen.has(metric)) throw new Error('Repeated metrics are ambiguous; supply one submitted value for each named metric.');
      seen.add(metric);
      const single = `Compare submitted ${metric} ${reading[2]} ${reading[3]} with ${selector}`;
      const native = new URLSearchParams();
      for (const [key, value] of q) native.append(key, INPUT_ALIASES.has(key) && value.trim() === input ? single : value);
      const report = isPower ? comparePublishedPower(native, single) : comparePublishedTemperature(native, single);
      const expectedStatus = isPower ? 'historical_source_comparison' : 'historical_source_temperature_comparison';
      if (report?.verification_status !== expectedStatus) throw new Error(report?.summary || 'A submitted operand could not be compared to the selected historical source.');
      checks.push({metric, source_value: isPower ? report.power_kw : report.temperature_c,
        submitted_value: isPower ? report.submitted_power_kw : report.submitted_temperature_c,
        unit: isPower ? 'kW' : '°C', matches_source: report.matches_source,
        signed_difference: isPower ? report.source_difference_kw : report.source_difference_c,
        difference_exact: isPower ? report.source_difference_exact_kw : report.source_difference_exact_c,
        raw_submitted: {value: reading[2], unit: reading[3]},
        ...(!isPower ? {source_temperature_column: report.provenance.temperature_column} : {})});
    }
    const sourceReport = verifyDatacenter(new URLSearchParams({facility: selector}), selector);
    if (sourceReport?.verification_status !== 'historical_source') throw new Error('The complete selected source row could not be reported.');
    const matches = checks.every(c => c.matches_source), verdict = matches ? 'Matches source' : 'Source mismatch';
    const temperatures = checks.filter(c => c.unit === '°C');
    // The source report may carry its default CPU-1 field. For a joint request,
    // expose only the requested scope as the scalar, or keep requested CPUs
    // separate. Never collapse CPU-0 and CPU-1 into an invented aggregate.
    const {temperature_c: ignoredTemperature, temperature_scope: ignoredScope, ...base} = sourceReport;
    return {...base, facility: q.get('facility')?.trim() || input, verdict,
      verification_status: 'historical_source_multi_comparison', matches_source: matches, source_checks: checks,
      ...(temperatures.length === 1 ? {temperature_c: temperatures[0].source_value,
        temperature_scope: temperatures[0].metric.split(' ')[0]} : {}),
      ...(temperatures.length > 1 ? {temperatures_c: Object.fromEntries(temperatures.map(c => [c.metric.split(' ')[0], c.source_value]))} : {}),
      comparison_scope: 'exact published measured values for one historical row; not instrument calibration or operating-envelope verification',
      independently_verified: false,
      summary: `${verdict}. ${checks.map(c => `Submitted ${c.metric} ${c.submitted_value} ${c.unit} ${c.matches_source ? 'equals' : 'does not equal'} published ${c.source_value} ${c.unit}; ${!c.matches_source && c.signed_difference === 0 ? 'nonzero difference below six-decimal display resolution' : `signed difference ${c.signed_difference} ${c.unit}`}`).join('. ')}. Joint exact source-value comparison only, not live telemetry, instrument calibration or an operating-envelope verdict. ${sourceReport.summary}`};
  } catch (error) { return fail(error.message); }
}

export function verifyDatacenter(q, subject) {
  const jointComparison = comparePublishedReadings(q, subject);
  if (jointComparison) return jointComparison;
  const temperatureComparison = comparePublishedTemperature(q, subject);
  if (temperatureComparison) return temperatureComparison;
  const comparison = comparePublishedPower(q, subject);
  if (comparison) return comparison;
  const jointRead = readPublishedReadings(q, subject);
  if (jointRead) return jointRead;
  const temperatureRead = readPublishedTemperature(q, subject);
  if (temperatureRead) return temperatureRead;
  const powerRead = readPublishedPower(q, subject);
  if (powerRead) return powerRead;
  const suppliedAssessment = assessSupplied(q, subject);
  if (suppliedAssessment) return suppliedAssessment;
  const facility = q.get("facility")?.trim() || undefined;
  const {archived, error} = archiveSelection(q, subject);
  if (error) return {
    intent: INTENT, ...(facility ? {facility} : {}), ok: false,
    verdict: "Insufficient information", verification_status: "ambiguous_or_unsupported_source",
    summary: `Insufficient information. ${error}`, source: "no unambiguous source measurement",
    model_used: false, as_of: new Date().toISOString()
  };
  // Preserve the established legacy free-text assessment route. Its model answer
  // is not used to populate canonical measurement fields.
  if (!facility && !archived) return null;
  const as_of = new Date().toISOString();
  if (archived?.kind === "aau") {
    const {row, channels, data, period, latest} = archived;
    const combined = channels.length > 1;
    const channel = channels[0];
    const power_kw = Number((channels.reduce((sum, n) => sum + Number(row[n]), 0) / 1000).toFixed(6));
    const channelLabel = combined ? `channels ${channels.join("+")}` : `channel ${channel}`;
    const rawChannels = Object.fromEntries(channels.map(n => [n, row[n]]));
    return {
      intent: INTENT, facility: facility || archived.selector, power_kw, unit: "kW", ok: true, model_used: false,
      verdict: "Reading reported", verification_status: "historical_source",
      summary: `${power_kw} kW. AAU server-room electrical power ${channelLabel} at source timestamp ${row[0]}, ${period} archive${latest ? " (latest sample in this historical file)" : ""}. ${combined ? "Arithmetic sum of the selected simultaneous channel readings" : "This is the channel reading"}, not an individual-server allocation or whole-facility total. Timestamp timezone and a pass/fail threshold are not established; not live telemetry.`,
      source: data.source_url,
      provenance: {doi: data.doi, file: data.file, download_url: data.download_url, raw_csv_sha256: data.raw_csv_sha256,
        published_at: data.publication_date, measurement_scope: `AAU server-room electrical measurement ${channelLabel}`,
        ...(combined ? {power_channels: channels, raw_power_channels_w: rawChannels, formula: "sum of selected simultaneous channel watts / 1000"} : {power_channel: channel, raw_power_w: row[channel]}),
        source_timestamp: row[0], source_timestamp_timezone: "not established", period,
        ...(latest ? {timestamp_selection: "latest archived sample in the explicitly selected file"} : {}),
        statistic: combined ? "arithmetic sum; no averaging, interpolation or server allocation added" : "as published in source CSV; no averaging or interpolation added",
        independent_measurement_confirmation: false, license: data.license, license_url: data.license_url},
      attribution: `${data.authors.join(", ")}. ${data.title}. ${data.doi}. ${data.license}. Electrical-channel columns extracted without allocation; ${combined ? "selected simultaneous watts summed; " : ""}W converted to kW; timestamps retained without assigning a timezone.`,
      as_of
    };
  }
  if (archived) {
    const { row, table } = archived;
    const power_kw = Number((row.power_w / 1000).toFixed(6));
    const temperatureScope = table === "1" ? "CPU-1" : "CPU";
    return {
      intent: INTENT,
      facility: facility || subject,
      power_kw,
      unit: "kW",
      ok: true,
      model_used: false,
      temperature_c: row.temperature_c,
      temperature_scope: temperatureScope,
      ...(table === "1" ? {cpu_temperatures_c: {"CPU-1": row.temperature_c, "CPU-0": row.cpu0_temperature_c}} : {}),
      verdict: "Insufficient information",
      verification_status: "historical_source",
      summary: `${power_kw} kW. Historical time-averaged measured OCP server power at Empa, Table ${table}, fan duty ${row.fdc_percent}%; ${temperatureScope} temperature ${row.temperature_c} degrees Celsius. No pass/fail threshold or collection timestamp is supplied for this row; this is not live facility telemetry or an inlet-temperature reading.`,
      source: DATA.source_url,
      provenance: {
        doi: DATA.doi,
        table: Number(table),
        page: table === "1" ? 3 : 6,
        published_at: DATA.published_at,
        measurement_scope: "single OCP server, historical experiment",
        experiment_duration_seconds: 600,
        sampling_interval_seconds: 10,
        statistic: "published time-averaged experimental measurements",
        independent_measurement_confirmation: false,
        workload: table === "1" ? "idle" : "CPU utilisation 0.64",
        fdc_percent: row.fdc_percent,
        license: DATA.license,
        license_url: DATA.license_url
      },
      attribution: `${DATA.authors.join(", ")}. ${DATA.title}. ${DATA.doi}. ${DATA.license}. Power converted from W to kW; source measurements otherwise unchanged.`,
      as_of
    };
  }
  const provided = providedPower(subject);
  if (provided) {
    return {
      intent: INTENT,
      facility,
      power_kw: provided.power_kw,
      verdict: "Insufficient information",
      verification_status: "request_only",
      summary: `${provided.power_kw} kW. The request states a measured power of ${provided.raw} ${provided.unit}; units are converted arithmetically. This is a supplied reading, not an independently verified measurement or a pass/fail assessment.`,
      source: "request-supplied telemetry",
      as_of
    };
  }
  return {
    intent: INTENT,
    facility,
    verdict: "Insufficient information",
    verification_status: "unavailable",
    summary: "Insufficient information. No unambiguous measured power reading or supported archived measurement identifier was supplied. A facility name alone does not establish its power draw; supply measured power with units and an observation timestamp. No live facility telemetry feed is configured.",
    source: "no measurement available",
    as_of
  };
}
