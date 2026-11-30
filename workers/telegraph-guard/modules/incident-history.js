// Public Statuspage archive interpretation, not measured downtime or SLA labels.
import { selectedComponents, scopeMatches, componentStateEvidence } from "./component-scope.js";
const UA = "telegraph-guardwire-uptime/3.0 (+https://github.com/zkasuran/telegraph-catalog-miners; public status monitoring)";
const cache = new Map();
const loading = new Map();
const retryAt = new Map();
const MONTHS = "january february march april may june july august september october november december".split(" ");
const MONTH_PATTERN = MONTHS.map(name => `${name}|${name.slice(0, 3)}\\.?`).join("|") + "|sept\\.?";
const monthNumber = name => MONTHS.findIndex(month => month.slice(0, 3) === name.toLowerCase().slice(0, 3)) + 1;
const DAY = 86400000;
const iso = ms => new Date(ms).toISOString();

export function instant(value) {
  if (typeof value !== "string") return null;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|[+-]\d{2}:\d{2})$/i);
  if (!match) return null;
  const [, year, month, day, hour, minute, second, , offset] = match;
  const midnight = Date.parse(`${year}-${month}-${day}T00:00:00Z`);
  if (!Number.isFinite(midnight) || iso(midnight).slice(0, 10) !== `${year}-${month}-${day}` ||
      +hour > 23 || +minute > 59 || +second > 59 ||
      (offset !== "Z" && offset !== "z" && (+offset.slice(1, 3) > 23 || +offset.slice(4) > 59))) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

function dateInstant(date) { return instant(date + "T00:00:00Z"); }

// Read complete English calendar dates before month-only expressions. Otherwise
// "4 November 2026" accidentally becomes the whole November calendar month.
// Keep ISO and named tokens in textual order for mixed-format range boundaries.
export function calendarDates(context) {
  const months = MONTH_PATTERN;
  const pattern = new RegExp(`\\b(?:(\\d{4}-\\d{2}-\\d{2})|(${months})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:\\s*,\\s*|\\s+)(\\d{4})|(\\d{1,2})(?:st|nd|rd|th)?\\s+(${months})\\s+(\\d{4}))\\b`, "gi");
  return [...String(context || "").matchAll(pattern)].map(match => {
    if (match[1]) return { date:match[1], named:false };
    const year = match[4] || match[7];
    const month = monthNumber(match[2] || match[6]);
    const day = match[3] || match[5];
    return { date:`${year}-${String(month).padStart(2, "0")}-${day.padStart(2, "0")}`, named:true };
  });
}

// Use the same month vocabulary for task routing and calendar-month windows.
// Abbreviations are request syntax only; all answers still come from publishers.
export function calendarMonth(context) {
  const match = String(context || "").match(new RegExp(`\\b(${MONTH_PATTERN})\\s+(\\d{4})\\b`, "i"));
  return match ? { year:+match[2], month:monthNumber(match[1]) } : null;
}

// Calendar arithmetic preserves the UTC clock and clamps end-of-month dates.
// A month is not a fixed 30-day duration, nor a year a fixed 365-day duration.
function shiftMonths(anchor, count) {
  const date = new Date(anchor);
  const first = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + count, 1));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCFullYear(first.getUTCFullYear(), first.getUTCMonth(), Math.min(date.getUTCDate(), lastDay));
  return date.getTime();
}

export function historyWindow(context, asOf) {
  const text = String(context || "");
  const now = instant(asOf);
  if (now === null) throw new Error("Invalid observation anchor");
  const times = [...text.matchAll(/\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?/gi)].map(m => m[0]);
  let start, end, interpretation;
  if (times.length) {
    if (times.length !== 2) throw new Error("Supply exactly two ISO timestamps with seconds and explicit timezone for a time window");
    [start, end] = times.map(instant);
    if (start === null || end === null) throw new Error("Valid ISO timestamps with seconds and explicit timezone are required");
    interpretation = "Explicit timestamp range, normalized to UTC; end exclusive";
  } else {
    const dates = calendarDates(text).map(token => token.date);
    if (dates.length) {
      if (/\b\d{1,2}:\d{2}\b/.test(text)) throw new Error("Time-of-day windows require ISO timestamps with seconds and explicit timezone");
      if (dates.length > 2) throw new Error("Ambiguous date window: supply one UTC date or two exclusive range boundaries");
      start = dateInstant(dates[0]);
      end = dates.length === 2 ? dateInstant(dates[1]) : start + DAY;
      if (start === null || end === null) throw new Error("Invalid calendar date");
      interpretation = dates.length === 1 ? "Date-only query interpreted as one UTC calendar day" : "Date-only range uses UTC midnight boundaries; end date exclusive";
    } else {
      const named = calendarMonth(text);
      const numeric = text.match(/\b(?:in|during|for)\s+(?:the\s+)?(?:month\s+of\s+)?(\d{4})-(\d{2})\b/i);
      const calendar = text.match(/\b(last|previous|this)\s+(?:(\d+)\s+)?(calendar\s+)?(months?|years?|weeks?)\b/i);
      const relative = text.match(/\b(?:last|past|previous)\s+(?:(\d+)\s+)?(hours?|days?|weeks?|months?|years?)\b/i);
      const day = text.match(/\b(yesterday|today)\b/i);
      if (named || numeric) {
        const year = named ? named.year : +numeric[1];
        const month = named ? named.month : +numeric[2];
        if (year < 1000 || year > 9998 || month < 1 || month > 12) throw new Error("Invalid calendar month");
        start = Date.UTC(year, month - 1, 1);
        end = Date.UTC(year + (month === 12 ? 1 : 0), month % 12, 1);
        interpretation = "Complete UTC calendar month, not a fixed 30-day interval";
      } else if (calendar && (calendar[3] || !calendar[2])) {
        const qualifier = calendar[1].toLowerCase(), unit = calendar[4].toLowerCase();
        const count = +(calendar[2] || 1);
        const maximum = /year/.test(unit) ? 10 : /month/.test(unit) ? 120 : 520;
        if (!Number.isSafeInteger(count) || count < 1 || count > maximum || qualifier === "this" && count !== 1) throw new Error("Calendar window must be positive and at most ten years; this period selects one period");
        const date = new Date(now), midnight = Math.floor(now / DAY) * DAY;
        const boundary = /year/.test(unit) ? Date.UTC(date.getUTCFullYear(), 0, 1) :
          /month/.test(unit) ? Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1) :
          midnight - ((date.getUTCDay() + 6) % 7) * DAY;
        if (qualifier === "this") {
          start = boundary;
          end = /week/.test(unit) ? boundary + 7 * DAY : shiftMonths(boundary, /year/.test(unit) ? 12 : 1);
          interpretation = "Current UTC calendar period, including its future remainder; not complete observed coverage. Weeks start Monday";
        } else {
          end = boundary;
          start = /week/.test(unit) ? end - count * 7 * DAY : shiftMonths(end, -count * (/year/.test(unit) ? 12 : 1));
          interpretation = "Previous complete UTC calendar period(s), not a rolling fixed-day interval. Weeks start Monday";
        }
      } else if (relative) {
        const count = +(relative[1] || 1), unit = relative[2].toLowerCase();
        end = now;
        if (/month|year/.test(unit)) {
          const months = count * (/year/.test(unit) ? 12 : 1);
          if (!Number.isSafeInteger(months) || months < 1 || months > 120) throw new Error("Rolling calendar window must be positive and at most ten years");
          start = shiftMonths(end, -months);
          interpretation = "Rolling calendar-month/year window anchored once to request as_of in UTC; same clock, day clamped to target month length";
        } else {
          const duration = count * (/hour/.test(unit) ? 3600000 : /week/.test(unit) ? 7 * DAY : DAY);
          if (!Number.isSafeInteger(duration) || duration <= 0 || duration > 10 * 366 * DAY) throw new Error("Rolling window must be positive and at most ten years");
          start = end - duration;
          interpretation = "Rolling elapsed-time window anchored once to request as_of";
        }
      } else if (day) {
        start = Math.floor(now / DAY) * DAY - (day[1].toLowerCase() === "yesterday" ? DAY : 0);
        end = start + DAY;
        interpretation = day[1].toLowerCase() === "yesterday" ? "Yesterday is the previous complete UTC calendar day" :
          "Today is the current UTC calendar day, including its future remainder; not complete observed coverage";
      } else return null;
    }
  }
  if (end <= start) throw new Error("Window end must be after start");
  return { start: iso(start), end: iso(end), timezone: "UTC", boundaries: "[start, end)",
    duration_seconds: (end - start) / 1000, interpretation, as_of: asOf };
}

export function overlapUnion(intervals, window) {
  const start = instant(window.start), end = instant(window.end);
  if (start === null || end === null || end <= start) throw new Error("Invalid overlap window");
  const clipped = intervals.map(([a, b]) => [Math.max(a, start), Math.min(b, end)])
    .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && b > a).sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const [a, b] of clipped) {
    const last = merged[merged.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else merged.push([a, b]);
  }
  return { seconds: merged.reduce((total, [a, b]) => total + (b - a) / 1000, 0),
    intervals: merged.map(([a, b]) => ({ start: iso(a), end: iso(b) })) };
}

const plain = value => String(value || "").replace(/<br\s*\/?\s*>/gi, "\n").replace(/<[^>]+>/g, "").trim();
const hasTimeClaim = value => /\b\d{1,2}:\d{2}\b/.test(value);
const isRecoveryUpdate = update => ["monitoring", "resolved"].includes(update.status) ||
  /\b(?:(?:has|have)\s+(?:been\s+)?(?:mitigated|resolved|restored|recovered)|(?:was|were)\s+mitigated|fully\s+mitigated|returned\s+to\s+normal|fix\s+has\s+been\s+implemented)\b/i.test(plain(update.body));

export function incidentRecord(incident, base, asOf, components = []) {
  if (!/^[a-z0-9]{12}$/.test(incident.id || "") || typeof incident.name !== "string") throw new Error("Invalid publisher incident identity");
  const started = instant(incident.started_at), resolved = instant(incident.resolved_at);
  const anchor = instant(asOf);
  const updates = (incident.incident_updates || []).map(u => {
    const display = instant(u.display_at), created = instant(u.created_at);
    const effective = display ?? created;
    const body = plain(u.body);
    return { id: u.id, status: u.status, effective_at: effective === null ? null : iso(effective),
      display_at: u.display_at ?? null, published_at: u.created_at ?? null, publisher_updated_at: u.updated_at ?? null,
      publication_lag_seconds: display !== null && created !== null ? (created - display) / 1000 : null,
      effective_time_basis: display !== null ? "publisher display_at" : "created_at fallback; effective time unavailable",
      body: body.slice(0, 3200), omitted_body_characters: Math.max(0, body.length - 3200),
      affected_components: (u.affected_components || []).map(c => ({ id:c.code || null, name: c.name, old_status: c.old_status, new_status: c.new_status })) };
  }).sort((a, b) => (instant(a.effective_at) ?? Infinity) - (instant(b.effective_at) ?? Infinity));
  const monitoring = updates.find(u => u.status === "monitoring");
  const rawRecovery = (incident.incident_updates || []).filter(isRecoveryUpdate);
  const recoveryIds = new Set(rawRecovery.map(u => u.id));
  const recovery = updates.filter(u => recoveryIds.has(u.id));
  const usableEnd = resolved ?? anchor;
  const stateEvidence = componentStateEvidence(updates);
  return { id: incident.id, name: incident.name, status: incident.status, impact: incident.impact,
    source_url: base + "/api/v2/incidents/" + incident.id + ".json", shortlink: incident.shortlink,
    publisher_started_at: incident.started_at ?? null, publisher_resolved_at: incident.resolved_at ?? null,
    started_at_utc: started === null ? null : iso(started), resolved_at_utc: resolved === null ? null : iso(resolved),
    publisher_updated_at: incident.updated_at ?? null,
    first_monitoring_at: monitoring?.effective_at ?? null,
    monitoring_to_resolution_seconds: monitoring && resolved !== null && instant(monitoring.effective_at) !== null ? (resolved - instant(monitoring.effective_at)) / 1000 : null,
    components: (incident.components || []).map(c => {
      const current = components.find(item => item.id === c.id);
      return { id:c.id, name:c.name, qualified_name:current?.qualified_name || c.name };
    }),
    recovery_and_resolution_updates: recovery.slice(0, 12), omitted_recovery_updates: Math.max(0, recovery.length - 12),
    // First/latest updates complement recovery evidence without returning an unbounded transcript.
    timeline: updates.filter((u, n) => n === 0 || n === updates.length - 1 || recoveryIds.has(u.id)).slice(0, 12),
    omitted_timeline_updates: updates.length - Math.min(12, updates.filter((u, n) => n === 0 || n === updates.length - 1 || recoveryIds.has(u.id)).length),
     narrative_time_claims: updates.filter(u => hasTimeClaim(u.body)).slice(0, 8).map(u => ({ effective_at: u.effective_at, published_at: u.published_at, publisher_updated_at: u.publisher_updated_at, body: u.body, omitted_body_characters: u.omitted_body_characters })),
     component_state_changes:stateEvidence.changes,
     publisher_state_spans:stateEvidence.spans,
     unclosed_component_states:stateEvidence.unclosed,
    omitted_narrative_time_claims: Math.max(0, updates.filter(u => hasTimeClaim(u.body)).length - 8),
    _interval: started !== null && usableEnd !== null && usableEnd >= started ? [started, usableEnd] : null,
    _text: [incident.name, ...(incident.components || []).map(c => c.name), ...updates.map(u => u.body)].join(" ").toLowerCase() };
}

export async function publisherSnapshot(url, expectedName, fetcher, ttl = 60000) {
  const cached = cache.get(url);
  if (cached && cached.expires_at > Date.now()) return cached;
  if (loading.has(url)) return loading.get(url);
  if ((retryAt.get(url) || 0) > Date.now()) throw new Error("Publisher archive request backoff");
  const task = (async () => {
    const validData = data => data?.page?.name === expectedName && instant(data.page.updated_at) !== null &&
      (Array.isArray(data.incidents) || data.incident);
    const edgeCache = globalThis.caches?.default;
    const key = new Request("https://telegraph-guard.margyn.workers.dev/.internal/uptime-snapshot-v3?source=" + encodeURIComponent(url));
    if (edgeCache) {
      try {
        const hit = await edgeCache.match(key);
        if (hit) {
          const entry = await hit.json();
          const retrieved = instant(entry.retrieved_at);
          if (entry.source_url === url && retrieved !== null && retrieved <= Date.now() + 1000 &&
              Date.now() - retrieved < ttl && entry.expires_at > Date.now() && entry.expires_at <= retrieved + ttl + 1 && validData(entry.data)) {
            cache.set(url, entry);
            if (cache.size > 32) cache.delete(cache.keys().next().value);
            return entry;
          }
        }
      } catch (_) { /* Cache failure always falls through to the actual publisher. */ }
    }
    const response = await fetcher(url, { headers: { "user-agent": UA, accept: "application/json" }, signal: AbortSignal.timeout(4500) });
    if (!response.ok) throw new Error(`Publisher archive returned HTTP ${response.status}`);
    const text = await response.text();
    if (text.length > 3000000) throw new Error("Oversized publisher archive");
    const data = JSON.parse(text);
    if (!validData(data)) throw new Error("Unrecognized publisher archive response");
    const at = Date.now();
    const entry = { data, source_url: url, retrieved_at: iso(at), expires_at: at + ttl };
    cache.set(url, entry);
    // Only five known providers and a bounded set of specifically requested incident IDs.
    if (cache.size > 32) cache.delete(cache.keys().next().value);
    if (edgeCache) {
      try { await edgeCache.put(key, new Response(JSON.stringify(entry), { headers: { "content-type": "application/json", "cache-control": "public, max-age=" + Math.floor(ttl / 1000) } })); }
      catch (_) { /* Best-effort caching does not change publisher truth or source dates. */ }
    }
    retryAt.delete(url);
    return entry;
  })();
  loading.set(url, task);
  try { return await task; }
  catch (error) { retryAt.set(url, Date.now() + 30000); if (retryAt.size > 32) retryAt.delete(retryAt.keys().next().value); throw error; }
  finally { loading.delete(url); }
}

export async function observeHistory(service, context, asOf, components = [], fetcher = fetch, hostname = "", requestedComponents = null) {
  let window;
  try { window = historyWindow(context, asOf); }
  catch (error) { return { window: null, error: String(error.message), uptime_percentage: null, coverage: "invalid or ambiguous measurement window" }; }
  if (!service) return { window, uptime_percentage: null, coverage: "No configured official public incident archive for this target" };
  const base = new URL(service.status_url).origin;
  const explicitId = String(context).match(/\bincident\s+([a-z0-9]{12})\b/i)?.[1].toLowerCase();
  const source = base + "/api/v2/" + (explicitId ? `incidents/${explicitId}.json` : "incidents.json");
  try {
    const entry = await publisherSnapshot(source, service.page_name || service.name, fetcher);
    const data = entry.data;
    const rawRecords = explicitId ? [data.incident] : data.incidents;
    if (!rawRecords || rawRecords.some(i => !i) || rawRecords.length > 100 || (explicitId && data.incident.id !== explicitId)) throw new Error("Invalid archive incident list");
    const selected = requestedComponents ?? selectedComponents(components,context,hostname);
    const ids = new Set(selected.map(c => c.id));
    const requested = selected.map(c => (c.qualified_name || c.name).toLowerCase());
    const all = rawRecords.map(i => incidentRecord(i, base, asOf, components));
    // IDs and explicit affected-component transitions provide scope evidence.
    // Incident prose containing a word like "builds" must not attribute impact
    // to a different product with the same display name.
    const relevant = all.filter(i => explicitId || !requested.length ||
      i.components.some(c => ids.has(c.id)) || i.component_state_changes.some(c => ids.has(c.component_id)));
    const matches = relevant.map(record => {
      const union = window && record._interval ? overlapUnion([record._interval], window) : null;
      // Retrospective narrative reports can describe earlier impact than the ticket.
      // Keep same-day candidates separately rather than falsely excluding them or guessing dates/times.
      const day = record.started_at_utc && dateInstant(record.started_at_utc.slice(0, 10));
      const candidate = window && record.narrative_time_claims.length && typeof day === "number" &&
        overlapUnion([[day, day + DAY]], window).seconds > 0;
      const match = explicitId ? "explicit incident ID" : !window ? "recent public archive; no explicit window" :
        union?.seconds > 0 ? "publisher administrative span overlaps window" : candidate ? "same-day narrative time claims; exact impact-window overlap not inferred" : null;
       const { _interval, _text, ...visible } = record;
        const inScope = c => !requested.length || (c.component_id ? ids.has(c.component_id) : scopeMatches(c.component,requested));
        const states = visible.component_state_changes.filter(inScope);
        const spans = visible.publisher_state_spans.filter(inScope).map(span => {
         const clipped = window ? overlapUnion([[instant(span.start),instant(span.end)]],window) : null;
         return {...span, window_overlap_seconds:clipped?.seconds ?? null, window_overlap:clipped?.intervals ?? []};
       });
       return { match, record: { ...visible, match_basis: match, administrative_overlap_seconds: union?.seconds ?? null,
         component_state_changes:states.slice(0,32), omitted_component_state_changes:Math.max(0,states.length-32),
         publisher_state_spans:spans.slice(0,24), omitted_publisher_state_spans:Math.max(0,spans.length-24),
          unclosed_component_states:visible.unclosed_component_states.filter(inScope).slice(0,24),
        administrative_overlap: union?.intervals ?? [], ongoing_span_clipped_at_as_of: record.publisher_resolved_at == null } };
    }).filter(r => r.match);
    const overlapping = matches.filter(r => r.record.administrative_overlap_seconds > 0);
    const intervals = relevant.filter(i => i._interval).map(i => i._interval);
    const combined = window ? overlapUnion(intervals, window) : null;
    const visible = matches.slice(0, 5).map(r => r.record);
    const starts = all.map(i => instant(i.started_at_utc)).filter(i => i !== null);
    return { name: service.name, source_url: source, retrieved_at: entry.retrieved_at,
      publisher_updated_at: data.page.updated_at, window,
      archive_records_fetched: all.length, oldest_record_started_at: starts.length ? iso(Math.min(...starts)) : null,
      matched_record_count: matches.length, overlapping_record_count: overlapping.length,
      narrative_candidate_count: matches.filter(r => r.match.startsWith("same-day")).length,
      requested_components: requested, requested_component_ids:[...ids], component_match_basis:"Publisher affected component IDs; explicit incident IDs override component filtering", incidents: visible, omitted_incidents: Math.max(0, matches.length - 5),
      administrative_span_union_seconds: combined?.seconds ?? null,
      administrative_span_union: combined?.intervals ?? [], uptime_percentage: null,
      coverage: explicitId ? "One explicitly requested publisher incident" : "Bounded public archive page, not guaranteed complete historical coverage",
       timestamp_rule: "Use display_at as publisher effective update time, keep created_at as publication time; first monitoring and resolved_at are distinct. UTC normalization preserves explicit offsets.",
       component_state_rule:"Component transitions and bounded state spans are publisher-reported, not continuous independent monitoring. Component recovery is an explicit transition to operational; incident-wide monitoring or ticket closure never substitutes. Missing transitions mean unknown spans.",
      scope: "Administrative overlap and recovery statements are publisher reports, not measured unavailable seconds. No incident found does not imply 100% uptime. Narrative impact times may precede ticket creation or resolution; quoted statements take precedence over ticket lifespan for impact context." };
  } catch (error) {
    return { name: service.name, source_url: source, window, error: String(error.message).slice(0, 180), uptime_percentage: null, coverage: "Publisher incident archive unavailable; historical uptime unknown" };
  }
}

export function historySummary(history) {
  if (history.error) return `Historical evidence unavailable: ${history.error}. `;
  if (!history.incidents) return `${history.coverage}. `;
  let text = history.window ? `For [${history.window.start}, ${history.window.end}) UTC: ` : "From the recent public incident archive: ";
  text += `${history.matched_record_count} matching publisher record(s); archive coverage is not guaranteed complete. `;
  const record = history.incidents[0];
  if (record) {
    text += `${record.name}: publisher ticket closed ${record.resolved_at_utc || "not published"}`;
     const componentRecovery = record.component_state_changes.filter(c => c.status === "operational");
     if (history.requested_components.length && componentRecovery.length) text += "; " + componentRecovery.slice(0,3).map(c => `${c.component} reported operational at ${c.at}`).join("; ");
     else if (record.first_monitoring_at) text += `; incident monitoring began ${record.first_monitoring_at}`;
    text += ". ";
    const update = record.narrative_time_claims[0] || record.recovery_and_resolution_updates.find(u => u.status === "monitoring") || record.recovery_and_resolution_updates[0];
    if (update) text += `Publisher statement: "${update.body.slice(0, 480)}${update.body.length > 480 ? "…" : ""}". `;
  }
  return text + "Ticket lifespan, reported mitigation, and SLA downtime are distinct; independently measured historical uptime percentage remains unknown. ";
}
