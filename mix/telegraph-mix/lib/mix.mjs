// telegraph-mix: one public data source per route, for the deterministic Telegraph intents.
//   /fx/<source>?currency=EUR            FX_NOW_*            rate = units of the currency per one US dollar
//   /weather/<source>?location=London    WEATHER_CHECK_TEMPERATURE   temperature_c in degrees Celsius
// Each route reads exactly one upstream (or, for /weather/mean, the mean of two) and says which. A request it cannot answer is
// returned as HTTP 200 with status, verified:false and confidence:0 and the reason, never as an HTTP error: the node counts any
// non-2xx reply as "no usable answer" and disqualifies a miner after two epochs of that.
const UA = "telegraph-mix/1.0 (+https://github.com/zkasuran/telegraph-s2-miners)";
const HEAD = { "content-type": "application/json; charset=utf-8", "access-control-allow-origin": "*", "cache-control": "public, max-age=10" };
const reply = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: HEAD });

class Refusal extends Error { constructor(error, message, status = "unverified") { super(message); this.error = error; this.state = status; } }
const refuse = (e) => reply({ status: e.state || "unavailable", verified: false, confidence: 0, error: e.error || "upstream_error", message: String(e.message || e).slice(0, 300) });

async function getJson(url, ms = 6000) {
  const res = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" }, signal: AbortSignal.timeout(ms) });
  if (!res.ok) throw new Refusal("upstream_error", `${new URL(url).host} answered HTTP ${res.status}`, "unavailable");
  try { return await res.json(); } catch { throw new Refusal("upstream_error", `${new URL(url).host} sent unreadable JSON`, "unavailable"); }
}

// ---- input ----------------------------------------------------------------------------------------------------------------
function currencyOf(p) {
  for (const key of ["currency", "to", "quote", "code"]) { const v = (p.get(key) || "").trim(); if (/^[A-Za-z]{3}$/.test(v)) return v.toUpperCase(); }
  const text = ["pair", "question", "query", "text"].map((k) => p.get(k) || "").join(" ").toUpperCase();
  for (const m of text.matchAll(/\b([A-Z]{3})\b/g)) if (m[1] !== "USD" && m[1] !== "THE" && m[1] !== "FOR") return m[1];
  return null;
}
const locationOf = (p) => ["location", "city", "place", "q", "query", "question", "text"].map((k) => (p.get(k) || "").trim()).find(Boolean) || null;

// ---- FX: units of the currency per one US dollar ----------------------------------------------------------------------------
const FX = {
  async fawaz(c) {
    const j = await getJson("https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json");
    return { rate: j.usd?.[c.toLowerCase()], as_of: j.date, source: "fawazahmed0 currency-api via jsDelivr", method: "daily rate table with USD as base" };
  },
  async erapi(c) {
    const j = await getJson("https://open.er-api.com/v6/latest/USD");
    return { rate: j.rates?.[c], as_of: j.time_last_update_utc, source: "open.er-api.com (ExchangeRate-API open access)", method: "daily rate table with USD as base" };
  },
  async erapi4(c) {
    const j = await getJson("https://api.exchangerate-api.com/v4/latest/USD");
    return { rate: j.rates?.[c], as_of: j.date, source: "api.exchangerate-api.com v4", method: "daily rate table with USD as base" };
  },
  async boc(c) {
    const j = await getJson("https://www.bankofcanada.ca/valet/observations/FXUSDCAD,FXEURCAD,FXSEKCAD/json?recent=1");
    const o = j.observations?.[0] || {};
    const v = (k) => Number(o[k]?.v);
    const usd = v("FXUSDCAD");   // CAD per USD
    let rate = null;
    if (c === "CAD") rate = usd;
    else if (c === "EUR") rate = usd / v("FXEURCAD");
    else if (c === "SEK") rate = usd / v("FXSEKCAD");
    return { rate: Number.isFinite(rate) ? rate : null, as_of: o.d, source: "Bank of Canada Valet API", method: c === "CAD" ? "published CAD per USD" : `cross rate through the published CAD per USD and CAD per ${c}` };
  },
};

async function fx(source, url) {
  const c = currencyOf(url.searchParams);
  if (!c) throw new Refusal("bad_input", "Send a currency code such as EUR, CAD or SEK as ?currency=.");
  const r = await FX[source](c);
  if (!(r.rate > 0)) throw new Refusal("unsupported_currency", `${source} has no USD/${c} rate.`);
  return { intent: "FX_NOW", pair: `USD/${c}`, currency: c, base: "USD", quote: c, rate: r.rate, rate_unit: `${c} per USD`, as_of: r.as_of, source: r.source, method: r.method,
    confidence: 0.9, summary: `One US dollar buys ${r.rate} ${c} (${r.source}, ${r.as_of}).` };
}

// ---- weather: air temperature now, degrees Celsius ---------------------------------------------------------------------------
async function geocode(text) {
  const m = text.match(/(-?\d{1,2}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)/);
  if (m && Math.abs(+m[1]) <= 90 && Math.abs(+m[2]) <= 180) return { lat: +m[1], lon: +m[2], name: `${m[1]},${m[2]}` };
  let q = text;
  const inPlace = q.match(/\b(?:in|at|for|near|of)\s+([^?!.]+)/i);   // "What is the air temperature in Tokyo right now?" -> "Tokyo right now"
  if (inPlace) q = inPlace[1];
  q = q.replace(/\b(right now|currently|now|today|at the moment)\b/gi, " ").replace(/[?!.]+$/g, "").replace(/\s+/g, " ").trim() || text;
  const j = await getJson("https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&format=json&name=" + encodeURIComponent(q));
  const r = j.results?.[0];
  if (!r) throw new Refusal("unknown_place", `No place found for "${q.slice(0, 80)}".`);
  return { lat: r.latitude, lon: r.longitude, name: [r.name, r.admin1, r.country].filter(Boolean).join(", ") };
}
const WX = {
  async openmeteo(g) {
    const j = await getJson(`https://api.open-meteo.com/v1/forecast?latitude=${g.lat}&longitude=${g.lon}&current=temperature_2m`);
    return { t: j.current?.temperature_2m, at: j.current?.time ? j.current.time + "Z" : null, source: "Open-Meteo forecast API, current temperature_2m", method: "weather model analysis for the coordinates" };
  },
  async metno(g) {
    const j = await getJson(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${g.lat.toFixed(4)}&lon=${g.lon.toFixed(4)}`);
    const first = j.properties?.timeseries?.[0];
    return { t: first?.data?.instant?.details?.air_temperature, at: first?.time, source: "MET Norway locationforecast, first hour air_temperature", method: "weather model for the coordinates" };
  },
};
async function wx(source, url) {
  const text = locationOf(url.searchParams);
  if (!text) throw new Refusal("bad_input", "Send a place name or a latitude,longitude pair as ?location=.");
  const g = await geocode(text);
  let out;
  if (source === "mean") {
    const [a, b] = await Promise.all([WX.openmeteo(g), WX.metno(g)]);
    if (!Number.isFinite(a.t) || !Number.isFinite(b.t)) throw new Refusal("upstream_error", "One of the two sources has no temperature for this place.", "unavailable");
    out = { t: Math.round(((a.t + b.t) / 2) * 10) / 10, at: a.at, source: "mean of Open-Meteo and MET Norway", method: `mean of ${a.t} and ${b.t}` };
  } else out = await WX[source](g);
  if (!Number.isFinite(out.t)) throw new Refusal("upstream_error", `${source} has no temperature for this place.`, "unavailable");
  return { intent: "WEATHER_CHECK_TEMPERATURE", location: g.name, latitude: g.lat, longitude: g.lon, temperature_c: out.t, unit: "degrees Celsius", valid_at: out.at,
    source: out.source, method: out.method, confidence: 0.9, summary: `Air temperature at ${g.name} is ${out.t} degrees Celsius (${out.source}).` };
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const [, kind, source] = url.pathname.split("/");
    if (request.method !== "GET" && request.method !== "POST") return reply({ error: "method_not_allowed" }, 405);
    if (kind === "fx" && FX[source]) { try { return reply(await fx(source, url)); } catch (e) { return refuse(e); } }
    if (kind === "weather" && (WX[source] || source === "mean")) { try { return reply(await wx(source, url)); } catch (e) { return refuse(e); } }
    if (url.pathname === "/") return reply({ service: "telegraph-mix", routes: [...Object.keys(FX).map((s) => `/fx/${s}?currency=EUR`), ...[...Object.keys(WX), "mean"].map((s) => `/weather/${s}?location=London`)] });
    return reply({ error: "not_found" }, 404);
  },
};
