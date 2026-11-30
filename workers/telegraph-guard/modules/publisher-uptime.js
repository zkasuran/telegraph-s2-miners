// Public publisher calendar facts; no monitor coverage or contractual SLA inferred.
import { instant } from "./incident-history.js";
import { selectedComponents } from "./component-scope.js";
const DAY = 86400000;
const CALENDAR_TTL = 60000;
const UA = "telegraph-guardwire-uptime/4.0 (+https://github.com/zkasuran/telegraph-catalog-miners; bounded public status monitoring)";
const methodSource = "https://support.atlassian.com/statuspage/docs/display-historical-uptime-of-components/";
const snapshots = new Map(), loading = new Map(), retryAt = new Map();
const entities = text => text.replace(/&(?:quot|apos|amp|lt|gt);|&#(?:x[0-9a-f]+|\d+);/gi, entity => {
  const named = {"&quot;":'"',"&apos;":"'","&amp;":"&","&lt;":"<","&gt;":">"};
  if (named[entity.toLowerCase()]) return named[entity.toLowerCase()];
  const digits = entity.slice(2, -1);
  const value = parseInt(digits.replace(/^x/i, ""), /^x/i.test(digits) ? 16 : 10);
  if (!Number.isInteger(value) || value < 0 || value > 0x10ffff) throw new Error("Invalid HTML entity");
  return String.fromCodePoint(value);
});

export function parseCalendar(html, componentId) {
  if (typeof html !== "string" || html.length > 3000000) throw new Error("Oversized public uptime page");
  const tags = html.match(/<[^>]*\bdata-react-class\s*=\s*["']UptimeCalendar["'][^>]*>/g) || [];
  if (tags.length !== 1) throw new Error("Publisher does not expose an uptime calendar for this component");
  const encoded = tags[0].match(/\bdata-react-props\s*=\s*(?:"([^"]*)"|'([^']*)')/);
  if (!encoded) throw new Error("Missing calendar data");
  const data = JSON.parse(entities(encoded[1] ?? encoded[2]));
  if (data.component?.id !== componentId || data.is_group || typeof data.component.name !== "string" ||
      !Array.isArray(data.months) || data.months.length > 12) throw new Error("Calendar component identity mismatch or unsupported group calendar");
  for (const month of data.months) {
    if (!Number.isInteger(month.year) || !Array.isArray(month.days) || month.days.length > 31 ||
        !Number.isFinite(month.uptime_percentage) || month.uptime_percentage < 0 || month.uptime_percentage > 1) throw new Error("Invalid monthly calendar values");
    const dates = new Set();
    for (const day of month.days) {
      // Future/no-data cells are genuinely absent, never interpreted as zero outage.
      if (day.date == null) continue;
      const at = instant(day.date);
      if (at === null || dates.has(at) || !Number.isFinite(day.p) || !Number.isFinite(day.m) ||
          day.p < 0 || day.m < 0 || day.p > 90000 || day.m > 90000 || !Array.isArray(day.events)) throw new Error("Invalid daily calendar values");
      dates.add(at);
    }
  }
  return data;
}

async function calendarSnapshot(url, componentId, fetcher) {
  const cached = snapshots.get(url);
  if (cached && Date.now() - Date.parse(cached.retrieved_at) < CALENDAR_TTL) return cached;
  if (loading.has(url)) return loading.get(url);
  const task = (async () => {
    // Cache only the fetched publisher page, never the caller's computed answer.
    // A different isolate must revalidate identity and freshness before using it.
    const edgeCache = globalThis.caches?.default;
    const key = new Request("https://telegraph-guard.margyn.workers.dev/.internal/uptime-calendar-v1?source=" + encodeURIComponent(url) + "&component=" + componentId);
    if (edgeCache) {
      try {
        const hit = await edgeCache.match(key);
        if (hit) {
          const saved = await hit.json();
          const retrieved = instant(saved.retrieved_at);
          if (saved.source_url === url && retrieved !== null && retrieved <= Date.now() &&
              Date.now() - retrieved < CALENDAR_TTL && typeof saved.html === "string") {
            const entry = { data:parseCalendar(saved.html, componentId), retrieved_at:saved.retrieved_at };
            snapshots.set(url, entry);
            if (snapshots.size > 16) snapshots.delete(snapshots.keys().next().value);
            retryAt.delete(url);
            return entry;
          }
        }
      } catch (_) { /* Cache failure falls through to the actual publisher. */ }
    }
    // Backoff limits upstream retries; a newly populated edge cache can still
    // satisfy an isolate that previously observed a publisher timeout.
    if ((retryAt.get(url) || 0) > Date.now()) throw new Error("Publisher calendar request backoff");
    const response = await fetcher(url, { headers: {"user-agent":UA, accept:"text/html"}, signal:AbortSignal.timeout(4500) });
    if (!response.ok) throw new Error(`Publisher uptime returned HTTP ${response.status}`);
    const html = await response.text();
    const data = parseCalendar(html, componentId);
    const entry = { data, retrieved_at: new Date().toISOString() };
    snapshots.set(url, entry);
    if (snapshots.size > 16) snapshots.delete(snapshots.keys().next().value);
    retryAt.delete(url);
    if (edgeCache) {
      try {
        await edgeCache.put(key, new Response(JSON.stringify({source_url:url,html,retrieved_at:entry.retrieved_at}),
          {headers:{"content-type":"application/json","cache-control":"public, max-age=" + CALENDAR_TTL / 1000}}));
      } catch (_) { /* Best-effort source caching does not alter the answer. */ }
    }
    return entry;
  })();
  loading.set(url, task);
  try { return await task; }
  catch (error) { retryAt.set(url, Date.now() + 30000); if (retryAt.size > 16) retryAt.delete(retryAt.keys().next().value); throw error; }
  finally { loading.delete(url); }
}

export function calendarFacts(data, window, asOf) {
  const start = instant(window.start), end = instant(window.end), now = instant(asOf);
  const days = data.months.flatMap(m => m.days).filter(d => d.date != null).sort((a,b) => instant(a.date) - instant(b.date));
  const selected = days.filter(d => instant(d.date) >= start && instant(d.date) < end);
  const months = data.months.filter(m => m.days.some(d => d.date && instant(d.date) >= start && instant(d.date) < end))
    .map(m => ({ name:m.name, year:m.year, publisher_uptime_percentage:m.uptime_percentage * 100,
      first_publisher_day_start:m.days.find(d => d.date)?.date || null,
      last_publisher_day_start:m.days.filter(d => d.date).at(-1)?.date || null,
      timezone_basis:"Explicit offsets in publisher calendar dates; not assumed UTC",
      represented_days:m.days.filter(d => d.date != null).length, elapsed_complete_month:m.days.length === m.days.filter(d => d.date != null).length &&
        Math.max(...m.days.map(d => instant(d.date))) + DAY <= now }));
  // Current day and local-time calendars cannot be silently converted into complete
  // UTC days. Aggregated counters lack sub-day timestamps for UTC re-bucketing.
  const complete = start % DAY === 0 && end % DAY === 0 && end <= Math.floor(now / DAY) * DAY &&
    selected.length === (end - start) / DAY && selected.every((d,n) => instant(d.date) === start + n * DAY);
  const common = { component:{id:data.component.id,name:data.component.name}, window, months,
    publisher_uptime_percentage:null, coverage:complete ? "Complete publisher counters for requested UTC days" : "Publisher calendar day boundaries or elapsed coverage do not match requested UTC window",
    method:"100 * (1 - (major_outage_seconds + 0.3 * partial_outage_seconds) / window_seconds)",
    excluded_states:["degraded_performance","under_maintenance"], method_source:methodSource,
    scope:"Publisher-managed component-state calendar, editable by publisher; not an independent probe result, request-success rate, contractual SLA or whole-provider uptime" };
  if (!complete) return common;
  const partial = selected.reduce((sum,d) => sum + d.p, 0), major = selected.reduce((sum,d) => sum + d.m, 0);
  const weighted = major + 0.3 * partial;
  if (weighted > window.duration_seconds) throw new Error("Outage counters exceed requested window");
  const fraction = 1 - weighted / window.duration_seconds;
  const exactMonth = data.months.find(m => m.days.length === selected.length && m.days.every((d,n) => d.date && instant(d.date) === start + n * DAY));
  if (exactMonth && Math.abs(exactMonth.uptime_percentage - fraction) > 1e-8) throw new Error("Publisher monthly percentage disagrees with daily counters; no value inferred");
  return { ...common, publisher_uptime_percentage:fraction * 100, major_outage_seconds:major, partial_outage_seconds:partial,
    weighted_unavailable_seconds:weighted, calculation_basis:exactMonth ? "Publisher monthly fraction, cross-checked against its daily counters" : "Requested complete UTC days, calculated from publisher daily counters",
    days:selected.slice(0,31).map(d => ({ start:d.date, major_outage_seconds:d.m, partial_outage_seconds:d.p, incident_ids:d.events.map(e => e.code) })),
    omitted_days:Math.max(0,selected.length - 31), zero_counted_outage_does_not_mean_no_degradation:true };
}

export async function observeCalendar(service, components, context, window, asOf, fetcher, requestedComponents = null) {
  // These publishers expose the verified public Statuspage component calendar.
  // Identity, complete UTC-day coverage and monthly/daily agreement remain
  // mandatory; unsupported/group calendars never produce a percentage.
  if (!service || !window || !["GitHub","Discord","Vercel","npm","Claude"].includes(service.name) ||
      window.duration_seconds < 86400 || !/\b(?:uptime|availability|partial|degradation|downtime)\b/i.test(context)) return null;
  const requested = requestedComponents ?? selectedComponents(components, context);
  if (requested.length !== 1) return {publisher_uptime_percentage:null, coverage:"Select one explicit uptime-enabled component for publisher calendar statistics"};
  const component = requested[0];
  if (!/^[a-z0-9]{12}$/.test(component.id)) return null;
  const url = new URL(service.status_url).origin + "/uptime/" + component.id;
  try {
    const entry = await calendarSnapshot(url, component.id, fetcher);
    return { ...calendarFacts(entry.data,window,asOf), source_url:url, retrieved_at:entry.retrieved_at };
  } catch (error) { return {source_url:url,publisher_uptime_percentage:null,error:String(error.message).slice(0,180),coverage:"Public component calendar unavailable; percentage unknown"}; }
}
