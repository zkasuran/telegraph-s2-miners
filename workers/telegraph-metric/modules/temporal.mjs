// Validate temporal constraints against verified header timestamps, never fetch
// an assumed daily index or infer the latest chain height at a wall-clock cutoff.
export const TEMPORAL_VERSION = '5.0.0';
const fail = code => { throw new Error(code); };
const months = ['january','february','march','april','may','june','july','august','september','october','november','december'];
const monthPattern = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const monthNumber = name => months.findIndex(m=>m.slice(0,3)===name.toLowerCase().slice(0,3))+1;

function calendar(year, month, day) {
  const value = `${String(year).padStart(4,'0')}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
  const ms = Date.parse(value + 'T00:00:00Z');
  if (year < 2009 || year > 9999 || !Number.isFinite(ms) || new Date(ms).toISOString().slice(0,10) !== value) fail('invalid_calendar_date');
  return value;
}

function instant(token) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[Tt ](\d{2}):(\d{2}):(\d{2})(\.\d{1,3})?([Zz]|[+-]\d{2}:\d{2})$/.exec(token);
  if (!m) fail(/(?:[Zz]|[+-]\d{2}:\d{2})$/.test(token) ? 'invalid_utc_cutoff' : 'cutoff_timezone_required');
  calendar(Number(m[1]),Number(m[2]),Number(m[3]));
  if (Number(m[4])>23 || Number(m[5])>59 || Number(m[6])>59) fail('invalid_utc_cutoff');
  if (!/^[Zz]$/.test(m[8]) && (Number(m[8].slice(1,3))>23 || Number(m[8].slice(4))>59)) fail('invalid_utc_cutoff');
  const ms = Date.parse(token.replace('t','T').replace(/z$/,'Z'));
  if (!Number.isFinite(ms)) fail('invalid_utc_cutoff');
  return new Date(ms).toISOString();
}

export function temporalRequest(url) {
  // These are not registered inputs. Ignoring them previously produced a
  // successful value for a different time. Do not introduce new YAML params.
  for (const key of url.searchParams.keys()) {
    if (/^(?:date|as_of|asof|timestamp|time|datetime|cutoff|start|end|start_date|end_date|timezone|tz)$/i.test(key)) fail('unsupported_calendar_parameter');
  }
  const normalized = new URL(url), days = [], cutoffs = [];
  const transform = question => {
    if (question.length>1024) fail('question_too_long');
    let text = question;
    if (/\b\d{1,4}[\/-]\d{1,2}[\/-]\d{2,4}\b/.test(text) && !/\b\d{4}-\d{2}-\d{2}\b/.test(text)) fail('ambiguous_calendar_date');
    text = text.replace(/\b\d{4}-\d{2}-\d{2}[Tt ]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:[Zz]|[+-]\d{2}:\d{2})?[^\s?!;]*/g, token => {
      const value = instant(token.replace(/[.,)]$/,''));
      cutoffs.push(value);
      return ' temporal-cutoff ';
    });
    text = text.replace(/\b(\d{4})-(\d{2})-(\d{2})(?![\w-])/g, (token,y,m,d,offset) => {
      if (/\b(?:as\s+of|before|until|cutoff|at)\s*$/i.test(text.slice(0,offset))) fail('explicit_cutoff_time_required');
      days.push(calendar(Number(y),Number(m),Number(d)));
      return ' temporal-day ';
    });
    text = text.replace(new RegExp(`\\b(${monthPattern})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?[,]?\\s+(\\d{4})\\b`,'gi'), (token,m,d,y,offset) => {
      if (/\b(?:as\s+of|before|until|cutoff|at)\s*$/i.test(text.slice(0,offset))) fail('explicit_cutoff_time_required');
      days.push(calendar(Number(y),monthNumber(m),Number(d)));
      return ' temporal-day ';
    });
    text = text.replace(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${monthPattern})\\.?[,]?\\s+(\\d{4})\\b`,'gi'), (token,d,m,y,offset) => {
      if (/\b(?:as\s+of|before|until|cutoff|at)\s*$/i.test(text.slice(0,offset))) fail('explicit_cutoff_time_required');
      days.push(calendar(Number(y),monthNumber(m),Number(d)));
      return ' temporal-day ';
    });
    if (/temporal-day/.test(text) && /\b(?:local\s+time|(?:UTC|GMT)\s*[+-]|(?:America|Europe|Asia|Africa|Australia|Pacific|Atlantic)\/\w+|EST|EDT|CST|CDT|MST|MDT|PST|PDT|CET|CEST|BST|IST)\b/i.test(text)) fail('unsupported_calendar_timezone');
    if (new RegExp(`\\b(?:${monthPattern})\\.?\\s+\\d{1,2}\\b|\\b\\d{1,2}\\s+(?:${monthPattern})\\b`,'i').test(text)) fail('explicit_calendar_date_required');
    if (/\b\d{1,4}[\/-]\d{1,2}[\/-]\d{2,4}\b/.test(text)) fail('ambiguous_calendar_date');
    if (/\b\d{1,2}:\d{2}\b/.test(text)) fail('explicit_cutoff_timestamp_required');
    if (/\b(?:yesterday|tomorrow|last\s+(?:night|week|month|year)|(?:on|as\s+of|for)\s+today)\b/i.test(text)) fail('explicit_calendar_date_required');
    if (/\b(?:on|in|during|for)\s+(?:Q[1-4]\s+)?(?:20\d{2}|(?:the\s+)?(?:past|previous)\s+(?:day|week|month|year))\b/i.test(text)) fail('explicit_calendar_date_required');
    return text;
  };
  for (const key of ['question','query','q']) {
    const values = url.searchParams.getAll(key);
    if (values.length>1) fail('duplicate_question');
    if (values.length) normalized.searchParams.set(key,transform(values[0]));
  }
  const path=url.pathname.replace(/\/+$/,'');
  if (path.startsWith('/hashprice/') && !/^#?\d+$/.test(decodeURIComponent(path.slice(11)))) {
    normalized.pathname='/hashprice/'+encodeURIComponent(transform(decodeURIComponent(path.slice(11))));
  }
  const distinctDays=[...new Set(days)], distinctCutoffs=[...new Set(cutoffs)];
  if (distinctDays.length>1 || distinctCutoffs.length>1) fail('conflicting_temporal_constraints');
  return {url:normalized, day:distinctDays[0]||null, cutoff:distinctCutoffs[0]||null};
}

export function temporalAnswer(answer, temporal) {
  if (!temporal.day && !temporal.cutoff) return answer;
  if (answer?.status!=='ok') return answer;
  const block=answer.block_time;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(block||'') || !Number.isFinite(Date.parse(block))
      || answer.verification?.block_header_sha256d!==true) fail('unverified_temporal_inputs');
  if (temporal.day && block.slice(0,10)!==temporal.day) fail('block_calendar_date_mismatch');
  if (temporal.cutoff && Date.parse(block)>Date.parse(temporal.cutoff)) fail('block_after_utc_cutoff');
  return {...answer, temporal_validation:{version:TEMPORAL_VERSION,
    calendar_day_utc:temporal.day, cutoff_utc:temporal.cutoff,
    checked_header_timestamp:block, cutoff_inclusive:temporal.cutoff?true:null,
    selection:'explicit_block_height', latest_block_at_cutoff_verified:false,
    timestamp_semantics:'Bitcoin header timestamp, not independently measured wall-clock mining time',
    daily_index_or_average:false}};
}
