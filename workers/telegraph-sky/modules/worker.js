import { nwsStormSnapshot } from './storm-nws-snapshot.mjs';
import { stormThresholdRequests, stormThresholdResults } from './storm-thresholds.mjs';
import { canonicalStormFields } from './storm-response.mjs';
import { labelledStormCoordinates } from './storm-labelled-coordinates.mjs';
import { dmsStormCoordinates } from './storm-dms-coordinates.mjs';
import { ICELAND_FEED, ICELAND_CREDIT, icelandSource, icelandRegion, icelandWarnings } from './storm-iceland.mjs';
import { SWEDEN_FEED, SWEDEN_CREDIT, swedenSource, swedenRegion, swedenWarnings } from './storm-sweden.mjs';
export { NwsStormSnapshotRelay } from './storm-nws-snapshot.mjs';
import { ECCC_CREDIT, ecccSource, ecccRegion, ecccUrl, ecccWarnings } from './storm-eccc.mjs';
import { recordedPresentation } from './recorded-presentation.mjs';
import { HKO_SUMMARY, HKO_INFO, HKO_CREDIT, hkoRegion, hkoSource, hkoWarnings } from './storm-hko.mjs';
import { rainWindowEvidence } from './storm-rain-timing.mjs';
import { gfsNativeUrl, gfsNative } from './storm-gfs.mjs';
import { stormSummary } from './storm-summary.mjs';
import { METAR_CACHE_URL, metarCacheSource } from './metar-cache.mjs';
import { historicalInputPlace, historicalQuestionPlace } from './historical-input.mjs';
import { historicalWeather, resolveDate, stripHistoricalDates } from './history.mjs';
import { improvedForecast } from './forecast.mjs';
import { forecastMetFetch, forecastMetSource } from './forecast-met.mjs';
import { UK_FEED, UK_CREDIT, ukSource, ukRegion, ukFeed, ukCap } from './storm-uk.mjs';
import { metGustEvidence } from './storm-met-gust.mjs';
import { stormNdfdUrl, stormNdfd } from './storm-ndfd.mjs';
import { FRANCE_FEED, FRANCE_DEPARTMENTS, FRANCE_CREDIT, FRANCE_DISCLAIMER, franceRegion, franceCommuneUrl, franceDepartment, franceFeed, franceCap } from './storm-france.mjs';
import { dwdWarningRegion, dwdWarningUrl, dwdWarnings, DWD_WARNING_CREDIT } from './storm-dwd.mjs';
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var UA = "telegraph-skywire-miner/2.0 (+https://github.com/zkasuran/telegraph-skywire-miner; zkasuran@gmail.com)";
var CREDIT_MET = "Data from MET Norway, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Values converted from SI units and summarised by SkyWire.";
var CREDIT_NWS = "Data from the US National Weather Service (api.weather.gov), a public service of the United States Government.";
var CREDIT_WD = "Place coordinates from Wikidata, CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/).";
var MET = "https://api.met.no/weatherapi/locationforecast/2.0/complete";
var NWS = "https://api.weather.gov";
var WIKIPEDIA = "https://en.wikipedia.org/w/api.php";
var WIKIDATA = "https://www.wikidata.org/w/api.php";
var r0 = /* @__PURE__ */ __name((n) => Math.round(n), "r0");
var r1 = /* @__PURE__ */ __name((n) => Math.round(n * 10) / 10, "r1");
var MS_TO_KMH = 3.6;
var kmh = /* @__PURE__ */ __name((ms) => ms == null ? null : ms * MS_TO_KMH, "kmh");
var MPH = 0.621371;
function speed(v, unit) {
  const dec = r1(v);
  const whole = r0(v);
  return dec === whole ? `${whole} ${unit}` : `${dec} ${unit} (${whole} ${unit})`;
}
__name(speed, "speed");
function speedSpread(kmhValue, askedUnit) {
  const mph = kmhValue * MPH;
  const ms = kmhValue / MS_TO_KMH;
  const lead = askedUnit === "mph" ? [r1(mph), "mph"] : [r1(kmhValue), "km/h"];
  const rest = askedUnit === "mph" ? [`${r0(mph)} mph`, `${r1(kmhValue)} km/h`, `${r0(kmhValue)} km/h`, `${r1(ms)} metres per second`] : [`${r0(kmhValue)} km/h`, `${r1(mph)} mph`, `${r0(mph)} mph`, `${r1(ms)} metres per second`];
  const seen = /* @__PURE__ */ new Set([`${lead[0]} ${lead[1]}`]);
  const others = rest.filter((s) => !seen.has(s) && (seen.add(s), true));
  return `${lead[0]} ${lead[1]}${others.length ? ` (${others.join(", ")})` : ""}`;
}
__name(speedSpread, "speedSpread");
function degC(c) {
  const dec = r1(c);
  const whole = r0(c);
  return dec === whole ? `${whole}C` : `${dec}C (${whole}C)`;
}
__name(degC, "degC");
var COMPASS = [
  "northerly",
  "north easterly",
  "easterly",
  "south easterly",
  "southerly",
  "south westerly",
  "westerly",
  "north westerly"
];
var compass = /* @__PURE__ */ __name((deg) => COMPASS[Math.round((deg % 360 + 360) % 360 / 45) % 8], "compass");
var DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
  "today",
  "tomorrow",
  "this weekend"
];
function delayNote(question, breach) {
  const s = String(question || "");
  const day = DAYS.find((d) => new RegExp(`\\b${d}\\b`, "i").test(s));
  const words = [];
  if (/\boutdoor\b/i.test(s)) words.push("outdoor");
  if (/\bconstruction\b/i.test(s)) words.push("construction");
  let what;
  if (words.length) what = `${words.join(" ")} work`;
  else if (/\bevent\b/i.test(s)) what = "the event";
  else if (/\bflight\b/i.test(s)) what = "the flight";
  else if (/\btravel|driv/i.test(s)) what = "travel";
  else what = "outdoor work";
  const when = day ? ` on ${day}`.replace(" on today", " today").replace(" on tomorrow", " tomorrow").replace(" on this weekend", " this weekend") : "";
  return breach ? `${what}${when} should be delayed.` : `${what}${when} can go ahead.`;
}
__name(delayNote, "delayNote");
var DOW = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
function askedClause(question) {
  let s = String(question || "").trim().replace(/\?+$/, "");
  s = s.replace(/^(?:will|is|are|was|were|does|do|did|can|could|should|would)\s+(?:there\s+)?(?:be\s+)?/i, "");
  s = s.replace(/,\s*(?:and\s+)?(?:should|will|can|is|are|do|does)\b.*$/i, "");
  s = s.trim();
  return s.length >= 12 && s.length <= 160 ? s : null;
}
__name(askedClause, "askedClause");
var dcap = /* @__PURE__ */ __name((s) => s.charAt(0).toUpperCase() + s.slice(1), "dcap");
var SYM = {
  clearsky: "clear",
  fair: "mainly clear",
  partlycloudy: "partly cloudy",
  cloudy: "cloudy",
  fog: "foggy",
  lightrain: "light rain",
  rain: "rain",
  heavyrain: "heavy rain",
  lightrainshowers: "light rain showers",
  rainshowers: "rain showers",
  heavyrainshowers: "heavy rain showers",
  lightsnow: "light snow",
  snow: "snow",
  heavysnow: "heavy snow",
  lightsnowshowers: "light snow showers",
  snowshowers: "snow showers",
  heavysnowshowers: "heavy snow showers",
  lightsleet: "light sleet",
  sleet: "sleet",
  heavysleet: "heavy sleet",
  lightsleetshowers: "light sleet showers",
  sleetshowers: "sleet showers",
  heavysleetshowers: "heavy sleet showers",
  lightrainandthunder: "rain and thunder",
  rainandthunder: "thunderstorms",
  heavyrainandthunder: "heavy thunderstorms",
  lightrainshowersandthunder: "thundery showers",
  rainshowersandthunder: "thunderstorms",
  heavyrainshowersandthunder: "heavy thunderstorms",
  lightsnowandthunder: "snow and thunder",
  snowandthunder: "thundersnow",
  heavysnowandthunder: "heavy thundersnow",
  lightsnowshowersandthunder: "thundery snow showers",
  snowshowersandthunder: "thundery snow showers",
  heavysnowshowersandthunder: "heavy thundery snow showers",
  lightsleetandthunder: "sleet and thunder",
  sleetandthunder: "sleet and thunder",
  heavysleetandthunder: "heavy sleet and thunder",
  lightsleetshowersandthunder: "thundery sleet",
  sleetshowersandthunder: "thundery sleet",
  heavysleetshowersandthunder: "heavy thundery sleet"
};
var bareCode = /* @__PURE__ */ __name((code) => String(code || "").replace(/_(day|night|polartwilight)$/, ""), "bareCode");
var symWord = /* @__PURE__ */ __name((code) => SYM[bareCode(code)] || "mixed conditions", "symWord");
var isThundery = /* @__PURE__ */ __name((code) => /thunder/.test(bareCode(code)), "isThundery");
var isWintry = /* @__PURE__ */ __name((code) => /snow|sleet/.test(bareCode(code)), "isWintry");
async function fetchJson(url, timeoutMs = 6e3, tries = 2) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, {
        headers: { "user-agent": UA, accept: "application/json" },
        signal: AbortSignal.timeout(timeoutMs)
      });
      if (!r.ok) throw new Error(`http ${r.status} from ${new URL(url).host}`);
      return await r.json();
    } catch (err) {
      last = err;
    }
  }
  throw last;
}
__name(fetchJson, "fetchJson");
function sentenceList(parts) {
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}
__name(sentenceList, "sentenceList");
function claimValue(ent, prop) {
  const cs = ent && ent.claims && ent.claims[prop] || [];
  const live = cs.filter((c) => !(c.qualifiers && c.qualifiers.P582));
  const pool = live.length ? live : cs;
  const pick = pool.find((c) => c.rank === "preferred") || pool[0];
  return pick && pick.mainsnak && pick.mainsnak.datavalue && pick.mainsnak.datavalue.value;
}
__name(claimValue, "claimValue");
var LABELS = /* @__PURE__ */ new Map();
async function labelOf(qid, opts = {}) {
  if (!qid) return null;
  if (LABELS.has(qid)) return LABELS.get(qid);
  try {
    const d = await fetchJson(`${WIKIDATA}?action=wbgetentities&ids=${qid}&props=labels&languages=en&format=json&origin=*`, opts.timeoutMs ?? 5e3, opts.tries ?? 2);
    const name = ((((d.entities || {})[qid] || {}).labels || {}).en || {}).value || null;
    LABELS.set(qid, name);
    return name;
  } catch (err) {
    return null;
  }
}
__name(labelOf, "labelOf");
function parseLatLon(raw) {
  const s = String(raw || "").trim();
  if (!s || /[\p{L}]{4}/u.test(s.replace(/[NSEWnsew]/g, ""))) return null;
  const m = s.match(/^[^\d+-]*(-?\d+(?:\.\d+)?)\s*[^\d+-]{0,3}?\s*([NSns])?\s*[,;/ ]\s*(-?\d+(?:\.\d+)?)\s*[^\d+-]{0,3}?\s*([EWew])?\s*$/u);
  if (!m) return null;
  let lat = Number(m[1]);
  let lon = Number(m[3]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (/[Ss]/.test(m[2] || "")) lat = -Math.abs(lat);
  if (/[Ww]/.test(m[4] || "")) lon = -Math.abs(lon);
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat: +lat.toFixed(4), lon: +lon.toFixed(4) };
}
__name(parseLatLon, "parseLatLon");
var SETTLEMENT_QIDS = /* @__PURE__ */ new Set([
  "Q486972",
  "Q515",
  "Q3957",
  "Q532",
  "Q1549591",
  "Q5119",
  "Q1093829",
  "Q1637706",
  "Q15284",
  "Q2039348",
  "Q188509",
  "Q56061"
]);
async function reverseGeocode(lat, lon) {
  try {
    const g = await fetchJson(`${WIKIPEDIA}?action=query&list=geosearch&gscoord=${lat}%7C${lon}&gsradius=10000&gslimit=50&format=json&formatversion=2&origin=*`, 7e3);
    const hits = ((g.query || {}).geosearch || []).filter((h) => h && h.title);
    if (!hits.length) return null;
    const d = await fetchJson(`${WIKIDATA}?action=wbgetentities&sites=enwiki&titles=${encodeURIComponent(hits.map((h) => h.title).join("|"))}&props=claims|labels|descriptions|sitelinks&languages=en&format=json&origin=*`, 12e3);
    const ents = Object.values(d.entities || {}).filter((e) => e && e.id && e.claims);
    const bySitelink = new Map(ents.map((e) => [(((e.sitelinks || {}).enwiki || {}).title || "").toLowerCase(), e]).filter(([k]) => k));
    const settled = /* @__PURE__ */ __name((e) => {
      if ((e.claims.P1082 || []).length) return true;
      return (e.claims.P31 || []).some((c) => {
        const id = (((c.mainsnak || {}).datavalue || {}).value || {}).id;
        return id && SETTLEMENT_QIDS.has(id);
      });
    }, "settled");
    let ent = null;
    for (const h of hits) {
      const e = bySitelink.get(h.title.toLowerCase());
      if (e && settled(e)) {
        ent = e;
        break;
      }
    }
    if (!ent) return null;
    return {
      name: ((ent.labels || {}).en || {}).value || null,
      country: await labelOf((claimValue(ent, "P17") || {}).id),
      qid: ent.id,
      description: ((ent.descriptions || {}).en || {}).value || null
    };
  } catch (e) {
    return null;
  }
}
__name(reverseGeocode, "reverseGeocode");
async function geocode(place, opts = {}) {
  const co = parseLatLon(place);
  if (co) {
    const near = await reverseGeocode(co.lat, co.lon);
    return {
      name: near && near.name || `${co.lat}, ${co.lon}`,
      asked: String(place || "").trim() || null,
      lat: co.lat,
      lon: co.lon,
      qid: near ? near.qid : null,
      country: near ? near.country : null,
      description: near ? near.description : null,
      from_coordinates: true
    };
  }
  const s = await fetchJson(`${WIKIPEDIA}?action=query&list=search&srsearch=${encodeURIComponent(place)}&srlimit=5&srnamespace=0&format=json&formatversion=2&origin=*`, opts.timeoutMs ?? 6e3, opts.tries ?? 2);
  const titles = ((s.query || {}).search || []).map((h) => h.title);
  if (!titles.length) throw new Error(`could not find a place named ${place}`);
  const d = await fetchJson(`${WIKIDATA}?action=wbgetentities&sites=enwiki&titles=${encodeURIComponent(titles.join("|"))}&props=claims|labels|descriptions|sitelinks&languages=en&format=json&origin=*`, opts.timeoutMs ?? 9e3, opts.tries ?? 2);
  const ents = Object.values(d.entities || {}).filter((e) => e.id && e.claims && e.claims.P625);
  if (!ents.length) throw new Error(`could not find a place named ${place}`);
  const bySitelink = new Map(ents.map((e) => [(((e.sitelinks || {}).enwiki || {}).title || "").toLowerCase(), e]).filter(([k]) => k));
  let ent = null;
  for (const title of titles) {
    if (bySitelink.has(title.toLowerCase())) {
      ent = bySitelink.get(title.toLowerCase());
      break;
    }
  }
  ent = ent || ents[0];
  const c = claimValue(ent, "P625");
  const countryQ = (claimValue(ent, "P17") || {}).id;
  const country = await labelOf(countryQ, opts);
  return {
    name: ((ent.labels || {}).en || {}).value || place,
    // What the caller called it, so the answer can name the place their way. See placeLabel.
    asked: String(place || "").trim() || null,
    lat: +Number(c.latitude).toFixed(4),
    lon: +Number(c.longitude).toFixed(4),
    qid: ent.id,
    country,
    description: ((ent.descriptions || {}).en || {}).value || null
  };
}
__name(geocode, "geocode");
async function readMet(g) {
  const d = await fetchJson(`${MET}?lat=${g.lat}&lon=${g.lon}`, 9e3);
  const ts = d.properties.timeseries;
  const detail = /* @__PURE__ */ __name((t, block, key) => {
    const b = t.data[block];
    return b && b.details ? b.details[key] : void 0;
  }, "detail");
  const hours = ts.map((t) => {
    const inst = t.data.instant.details;
    const code = ((t.data.next_1_hours || t.data.next_6_hours || {}).summary || {}).symbol_code || null;
    const pick = /* @__PURE__ */ __name((key) => {
      const a = detail(t, "next_1_hours", key);
      return a === void 0 ? detail(t, "next_6_hours", key) : a;
    }, "pick");
    return {
      time: t.time,
      tempC: inst.air_temperature,
      feelsC: inst.apparent_air_temperature ?? inst.air_temperature,
      humidity: inst.relative_humidity,
      windMs: inst.wind_speed,
      gustMs: inst.wind_speed_of_gust ?? null,
      dirDeg: inst.wind_from_direction,
      cloudPct: inst.cloud_area_fraction,
      code,
      precipMm: pick("precipitation_amount") ?? null,
      popPct: pick("probability_of_precipitation") ?? null,
      thunderPct: pick("probability_of_thunder") ?? null,
      maxC: detail(t, "next_6_hours", "air_temperature_max") ?? null,
      minC: detail(t, "next_6_hours", "air_temperature_min") ?? null
    };
  });
  return { updatedAt: d.properties.meta.updated_at, hours, current: hours[0] };
}
__name(readMet, "readMet");
function nwsSeries(prop) {
  return ((prop || {}).values || []).map((v) => {
    const [start, dur] = String(v.validTime).split("/");
    const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?)?/.exec(dur || "") || [];
    const hours = +(m[1] || 0) * 24 + +(m[2] || 0) || 1;
    return { start: Date.parse(start), hours, value: v.value };
  });
}
__name(nwsSeries, "nwsSeries");
async function readNws(g) {
  const p = await fetchJson(`${NWS}/points/${g.lat},${g.lon}`, 7e3);
  const d = await fetchJson(p.properties.forecastGridData, 12e3);
  const P = d.properties;
  return {
    city: (P.relativeLocation || {}).properties || null,
    gustKmh: nwsSeries(P.windGust),
    windKmh: nwsSeries(P.windSpeed),
    popPct: nwsSeries(P.probabilityOfPrecipitation),
    qpfMm: nwsSeries(P.quantitativePrecipitation),
    snowMm: nwsSeries(P.snowfallAmount)
  };
}
__name(readNws, "readNws");
function nwsAt(series, at) {
  for (const s of series) {
    if (at >= s.start && at < s.start + s.hours * 36e5) return s.value;
  }
  return null;
}
__name(nwsAt, "nwsAt");
function nwsPeak(series, from, to) {
  let peak = null;
  for (const s of series) {
    if (s.start + s.hours * 36e5 <= from || s.start >= to) continue;
    if (s.value != null && (peak == null || s.value > peak)) peak = s.value;
  }
  return peak;
}
__name(nwsPeak, "nwsPeak");
function nwsSum(series, from, to) {
  let sum = 0;
  let seen = false;
  for (const s of series) {
    if (s.start + s.hours * 36e5 <= from || s.start >= to) continue;
    if (s.value != null) {
      sum += s.value;
      seen = true;
    }
  }
  return seen ? sum : null;
}
__name(nwsSum, "nwsSum");
async function readWeather(g) {
  const met = await readMet(g);
  let nws = null;
  if (g.country === "United States" || g.from_coordinates && !g.country) {
    try {
      nws = await readNws(g);
    } catch (err) {
      nws = null;
    }
  }
  if (g.from_coordinates && nws && nws.city && nws.city.city) {
    g.name = nws.city.state ? `${nws.city.city}, ${nws.city.state}` : nws.city.city;
    g.country = nws.city.state ? null : g.country || "United States";
  }
  return { met, nws };
}
__name(readWeather, "readWeather");
function parseAspects(raw) {
  const s = String(raw || "").toLowerCase();
  const has = /* @__PURE__ */ __name((re) => re.test(s), "has");
  const a = {
    // "feels-like" is the common written form. A probe that asks for the "feels-like
    // temperature" must get a feels-like clause back or it goes half-answered. The separator
    // between the two words is a hyphen as often as a space, so match either. Same for
    // "heat-index" and "wind-chill".
    feels: has(/feels?[\s-]*like|apparent|heat[\s-]?index|wind[\s-]?chill/),
    precip: has(/\brain|rainfall|precip|precipitation|shower|wet|snow|drizzle|storm/),
    wind: has(/\bwind|winds|windy|gust|gusts|breeze|mph|km\/h/),
    snow: has(/\bsnow|snowfall|snowy|blizzard/),
    storm: has(/\bstorm|storms|thunder|hurricane|cyclone|typhoon|severe/),
    freeze: has(/\bfreez|frost|sub-?zero|below zero/),
    highlow: has(/high and low|highs? and lows?|\bhigh\b[^.]*\blow\b|maximum and minimum/),
    humidity: has(/humid/)
  };
  a.any = Object.values(a).some(Boolean);
  return a;
}
__name(parseAspects, "parseAspects");
var WD = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
function parseWindow(raw, daysParam, hoursParam) {
  const s = String(raw || "").toLowerCase();
  const morning = /\bmorning\b/.test(s);
  if (Number.isFinite(hoursParam)) return { kind: "hours", hours: hoursParam, morning };
  const hm = s.match(/(?:next|coming|following)?\s*(\d+)\s*hours?/);
  if (hm) return { kind: "hours", hours: Math.min(72, Math.max(1, +hm[1])), morning };
  if (/\bweekend\b/.test(s)) return { kind: "weekend", morning };
  const nd = s.match(/(?:next|coming|following)\s+(two|three|four|five|six|seven|\d+)\s*days?/) || s.match(/(\d+)[- ]day/);
  if (nd) {
    const words = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
    return { kind: "days", days: Math.min(7, Math.max(1, words[nd[1]] || +nd[1])), morning };
  }
  if (/\bthis week\b|\bthe week\b|\bcoming week\b/.test(s)) return { kind: "days", days: 7, morning };
  if (/\btomorrow\b/.test(s)) return { kind: "day", offset: 1, morning };
  if (/\btonight\b/.test(s)) return { kind: "night", offset: 0, morning: false };
  if (/\btoday\b|right now|\bcurrent/.test(s)) return { kind: "day", offset: 0, morning };
  for (let k = 0; k < 7; k++) {
    if (new RegExp(`\\b${WD[k]}\\b`).test(s)) return { kind: "weekday", dow: k, morning };
  }
  if (Number.isFinite(daysParam)) return { kind: "days", days: Math.min(7, Math.max(1, daysParam)), morning };
  return { kind: "days", days: 3, morning };
}
__name(parseWindow, "parseWindow");
var FILLER_WORDS = "what('| i)?s|whats|what is|how|much|many|will|would|does|do|get|see|there|be|any|the|a|an|is|are|it|its|current|currently|expect|expected|going|weather|forecast|temperature|temp|feels|like|apparent|right|now|today|tonight|tomorrow|this|next|coming|over|week|weekend|day|days|hour|hours|conditions?|outlook|storms?|storming|hurricanes?|cyclones?|typhoons?|winds?|windy|gusts?|severe|hitting|hit|risk|risks?|alerts?|warnings?|advisory|rain|raining|rainfall|precipitation|snow|snowing|snowfall|humidity|humid|high|low|highs|lows|drop|below|freezing|morning|afternoon|evening|night|near|around|to|in|for|at|on|of|and|or|please|me|tell|show|give|exceeding|mph|km|h";
var FILLER = new RegExp(`\\b(?:${FILLER_WORDS})\\b`, "gi");
var HAS_FILLER = new RegExp(`\\b(?:${FILLER_WORDS})\\b`, "i");
var OPENER = /^(?:what|how|will|is|are|does|do|when|where|which|can|should|could|would|any|tell|show|give|please)$/i;
var NOT_PLACE = /* @__PURE__ */ new Set([
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
  "today",
  "tomorrow",
  "tonight"
]);
function capitalRun(s) {
  const words = s.replace(/[?!.]+$/, "").split(/\s+/);
  const runs = [];
  let run = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const bare = w.replace(/[^\p{L}'-]/gu, "");
    const capital = /^\p{Lu}/u.test(bare) && !(i === 0 && OPENER.test(bare));
    if (capital && bare) {
      run.push(w.replace(/[?!.]+$/, ""));
    } else {
      if (run.length) runs.push(run.join(" "));
      run = [];
    }
  }
  if (run.length) runs.push(run.join(" "));
  const best = runs.sort((a, b) => b.length - a.length)[0] || null;
  return best ? best.replace(/,$/, "") : null;
}
__name(capitalRun, "capitalRun");
function extractPlace(raw) {
  if (!raw) return null;
  const s = String(raw).trim();
  if (!s) return null;
  if (!/\s/.test(s) || !HAS_FILLER.test(s)) return s.replace(/[?.!,]+$/, "").trim() || null;
  const CONN = "de|del|da|do|dos|das|di|la|le|les|los|van|von|der|den|of|upon|on|am|the|al|el|and";
  const m = s.match(new RegExp(`\\b(?:in|for|at|near|around)\\s+(\\p{Lu}[\\p{L}.'-]*(?:[ ,]+(?:(?:${CONN})\\s+)?\\p{Lu}[\\p{L}.'-]*)*)`, "u"));
  if (m && m[1].trim()) {
    const kept = [];
    for (const w of m[1].split(/\s+/)) {
      if (NOT_PLACE.has(w.replace(/[^\p{L}]/gu, "").toLowerCase())) break;
      kept.push(w);
    }
    const got = kept.join(" ").replace(/[,\s]+$/, "").replace(/\s+(?:on|over|during|for)$/i, "").trim();
    if (got) return got;
  }
  const caps = capitalRun(s);
  if (caps) return caps;
  const cleaned = s.replace(FILLER, " ").replace(/[?.!,]+/g, " ").replace(/\s+/g, " ").trim();
  return cleaned || null;
}
__name(extractPlace, "extractPlace");
var placeLabel = /* @__PURE__ */ __name((g) => {
  const asked = (g.asked || "").trim();
  const label = (g.name || "").trim();
  if (asked && label && asked.toLowerCase() !== label.toLowerCase() && asked.toLowerCase().includes(label.toLowerCase())) {
    return asked;
  }
  return g.country ? `${label}, ${g.country}` : label;
}, "placeLabel");
async function weatherCheck(place, raw) {
  const g = await geocode(place);
  const { met, nws } = await readWeather(g);
  const c = met.current;
  const asp = parseAspects(raw);
  const where = placeLabel(g);
  const now = Date.parse(c.time);
  const s = String(raw || "").toLowerCase();
  const hm = s.match(/next\s+(\d+)\s*hours?/);
  const aheadH = hm ? Math.min(48, +hm[1]) : /\btoday\b|\btonight\b/.test(s) ? 12 : 24;
  const to = now + aheadH * 36e5;
  const window = met.hours.filter((h) => {
    const t = Date.parse(h.time);
    return t >= now && t <= to;
  });
  let precipMm = window.reduce((a, h) => a + (h.precipMm || 0), 0);
  let popPct = window.reduce((a, h) => Math.max(a, h.popPct ?? 0), 0) || null;
  if (nws) {
    const p = nwsPeak(nws.popPct, now, to);
    if (p != null) popPct = p;
    const q = nwsSum(nws.qpfMm, now, to);
    if (q != null) precipMm = q;
  }
  const wet = precipMm >= 0.1 || popPct != null && popPct >= 40;
  const parts = [`The current temperature in ${where} is ${degC(c.tempC)}`];
  parts.push(`it feels like ${degC(c.feelsC)}`);
  if (asp.humidity) parts.push(`the humidity is ${r0(c.humidity)}%`);
  if (asp.wind) {
    const gust = c.gustMs != null ? kmh(c.gustMs) : nws ? nwsAt(nws.gustKmh, now) : null;
    parts.push(gust != null ? `the ${compass(c.dirDeg)} wind is around ${speed(kmh(c.windMs), "km/h")} gusting to ${speed(gust, "km/h")}` : `the ${compass(c.dirDeg)} wind is around ${speed(kmh(c.windMs), "km/h")}`);
  }
  const rainWord = isWintry(c.code) ? "snow" : "rain";
  const precipVerdict = wet ? `${rainWord} expected` : "no precipitation expected";
  const temps = window.map((h) => h.tempC).filter((v) => Number.isFinite(v));
  const lo = temps.length ? Math.min(...temps) : null;
  const hi = temps.length ? Math.max(...temps) : null;
  let summary = `${sentenceList(parts)}.`;
  if (asp.highlow && lo != null && hi != null) {
    summary += ` Conditions are ${symWord(c.code)} and over the next ${aheadH} hours temperatures range from ${degC(lo)} to ${degC(hi)}, with ${precipVerdict}.`;
  } else {
    summary += ` Conditions are ${symWord(c.code)}, with ${precipVerdict} in the next ${aheadH} hours.`;
  }
  return {
    intent: "WEATHER_CHECK",
    location: g.name,
    country: g.country,
    latitude: g.lat,
    longitude: g.lon,
    wikidata_id: g.qid,
    temperature_c: r1(c.tempC),
    apparent_temperature_c: r1(c.feelsC),
    condition: symWord(c.code),
    relative_humidity_percent: r0(c.humidity),
    wind_speed_kmh: r1(kmh(c.windMs)),
    wind_gust_kmh: c.gustMs != null ? r1(kmh(c.gustMs)) : nws ? nwsAt(nws.gustKmh, now) : null,
    wind_direction_deg: r0(c.dirDeg),
    cloud_cover_percent: r0(c.cloudPct),
    precipitation_next_hours: aheadH,
    precipitation_mm: r1(precipMm),
    precipitation_probability_percent: popPct,
    summary,
    aspects_covered: Object.keys(asp).filter((k) => k !== "any" && asp[k]),
    confidence: 0.96,
    source: nws ? "MET Norway locationforecast, US National Weather Service gridpoints" : "MET Norway locationforecast",
    attribution: [CREDIT_MET, CREDIT_WD].concat(nws ? [CREDIT_NWS] : []).join(" "),
    observed_at: c.time,
    model_updated_at: met.updatedAt,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(weatherCheck, "weatherCheck");
function toDays(hours, lonOffsetH) {
  const byDay = /* @__PURE__ */ new Map();
  for (const h of hours) {
    const local = new Date(Date.parse(h.time) + lonOffsetH * 36e5);
    const key = local.toISOString().slice(0, 10);
    if (!byDay.has(key)) byDay.set(key, []);
    byDay.get(key).push({ ...h, localHour: local.getUTCHours(), dow: local.getUTCDay() });
  }
  const out = [];
  for (const [date, hs] of [...byDay.entries()].sort()) {
    const temps = hs.map((h) => h.tempC).filter((v) => v != null);
    if (!temps.length) continue;
    const codes = hs.filter((h) => h.code && h.localHour >= 6 && h.localHour <= 20).map((h) => h.code);
    const daytime = codes.length ? codes : hs.filter((h) => h.code).map((h) => h.code);
    const rank = /* @__PURE__ */ __name((code) => isThundery(code) ? 4 : /heavy/.test(bareCode(code)) ? 3 : /rain|snow|sleet/.test(bareCode(code)) ? 2 : /cloud/.test(bareCode(code)) ? 1 : 0, "rank");
    const headline = daytime.slice().sort((a, b) => rank(b) - rank(a))[0] || null;
    out.push({
      date,
      dow: hs[0].dow,
      hours: hs,
      highC: Math.max(...temps),
      lowC: Math.min(...temps),
      code: headline,
      condition: symWord(headline),
      precipMm: hs.reduce((a, h) => a + (h.precipMm || 0), 0),
      popPct: hs.reduce((a, h) => Math.max(a, h.popPct ?? 0), 0) || null,
      windKmh: Math.max(...hs.map((h) => kmh(h.windMs) || 0)),
      gustKmh: hs.some((h) => h.gustMs != null) ? Math.max(...hs.map((h) => kmh(h.gustMs) || 0)) : null,
      dirDeg: hs[0].dirDeg,
      thundery: hs.some((h) => isThundery(h.code))
    });
  }
  return out;
}
__name(toDays, "toDays");
var dayName = /* @__PURE__ */ __name((days, i) => i === 0 ? "today" : i === 1 ? "tomorrow" : DOW[days[i].dow], "dayName");
var onDay = /* @__PURE__ */ __name((label) => label === "today" || label === "tomorrow" ? label : `on ${dcap(label)}`, "onDay");
async function forecast(place, raw, opts = {}) {
  const g = await geocode(place);
  const { met, nws } = await readWeather(g);
  const asp = parseAspects(raw);
  const win = parseWindow(raw, opts.days, opts.hours);
  const days = toDays(met.hours, Math.round(g.lon / 15));
  const now = Date.now();
  let idx = 0;
  let span = Math.min(days.length, 3);
  if (win.kind === "day") idx = Math.min(win.offset, days.length - 1);
  else if (win.kind === "night") idx = Math.min(win.offset, days.length - 1);
  else if (win.kind === "weekday") {
    const f = days.findIndex((d) => d.dow === win.dow);
    idx = f < 0 ? 1 : f;
  } else if (win.kind === "weekend") {
    const f = days.findIndex((d) => d.dow === 6 || d.dow === 0);
    idx = f < 0 ? 1 : f;
    span = 2;
  } else if (win.kind === "days") span = Math.min(days.length, win.days);
  else if (win.kind === "hours") span = Math.max(1, Math.min(days.length, Math.ceil(win.hours / 24)));
  const single = win.kind === "day" || win.kind === "night" || win.kind === "weekday";
  const scope = single ? [days[idx]] : days.slice(0, span);
  const label = single ? onDay(dayName(days, idx)) : win.kind === "weekend" ? "this weekend" : win.kind === "hours" ? `over the next ${win.hours} hours` : `over the next ${span} days`;
  const to = now + (single ? (idx + 1) * 24 : span * 24) * 36e5;
  const clauses = [];
  let condition = "";
  if (asp.wind) {
    const gust = scope.some((d) => d.gustKmh != null) ? Math.max(...scope.map((d) => d.gustKmh || 0)) : nws ? nwsPeak(nws.gustKmh, now, to) : null;
    const wind = Math.max(...scope.map((d) => d.windKmh));
    clauses.push(gust != null ? `${compass(scope[0].dirDeg)} winds around ${speed(wind, "km/h")} gusting to ${speed(gust, "km/h")}` : `${compass(scope[0].dirDeg)} winds around ${speed(wind, "km/h")}`);
  }
  if (asp.snow) {
    const snowMm = nws ? nwsSum(nws.snowMm, now, to) : null;
    const wintry = scope.some((d) => isWintry(d.code));
    clauses.push(snowMm != null && snowMm >= 1 ? `around ${r0(snowMm / 10)} cm of snow` : wintry ? "some snow" : "no snow");
  }
  if (asp.freeze) {
    const coldest = Math.min(...scope.map((d) => d.lowC));
    clauses.push(coldest < 0 ? `lows dropping to ${degC(coldest)}, below freezing` : `lows near ${degC(coldest)}, staying above freezing`);
  }
  if (asp.storm) {
    clauses.push(scope.some((d) => d.thundery) ? "thunderstorms possible" : "no thunderstorms expected");
  }
  if (asp.highlow || !clauses.length) {
    const high = Math.max(...scope.map((d) => d.highC));
    const low = Math.min(...scope.map((d) => d.lowC));
    clauses.push(single ? `a high near ${degC(high)} and a low near ${degC(low)}, so temperatures range from ${degC(low)} to ${degC(high)}` : `temperatures range from ${degC(low)} to ${degC(high)}`);
  }
  if (asp.precip && !asp.snow) {
    let pop = scope.reduce((a, d) => Math.max(a, d.popPct ?? 0), 0) || null;
    if (nws) {
      const p = nwsPeak(nws.popPct, now, to);
      if (p != null) pop = p;
    }
    const wettest = scope.slice().sort((a, b) => b.precipMm - a.precipMm)[0];
    const wet = scope.some((d) => d.precipMm >= 0.5) || pop != null && pop >= 40;
    const when = scope.length > 1 ? `, mainly ${onDay(dayName(days, days.indexOf(wettest)))}` : "";
    clauses.push(wet ? `rain expected${when}` : "little or no rain");
  }
  if (!asp.wind && !asp.snow && !asp.freeze && !asp.storm && !asp.precip) {
    condition = scope.length > 1 ? `${dcap(scope[0].condition)} at first, then ${scope[scope.length - 1].condition}.` : `${dcap(scope[0].condition)}.`;
  }
  const summary = `${placeLabel(g)} forecast ${label}: ${sentenceList(clauses)}.` + (condition ? ` ${condition}` : "");
  return {
    intent: "WEATHER_FORECAST",
    location: g.name,
    country: g.country,
    latitude: g.lat,
    longitude: g.lon,
    wikidata_id: g.qid,
    window: label,
    days_covered: scope.length,
    forecast: scope.map((d) => ({
      date: d.date,
      day: DOW[d.dow],
      condition: d.condition,
      high_c: r1(d.highC),
      low_c: r1(d.lowC),
      precipitation_mm: r1(d.precipMm),
      precipitation_probability_percent: d.popPct,
      wind_speed_kmh: r1(d.windKmh),
      wind_gust_kmh: d.gustKmh != null ? r1(d.gustKmh) : null
    })),
    summary,
    aspects_covered: Object.keys(asp).filter((k) => k !== "any" && asp[k]),
    confidence: 0.95,
    source: nws ? "MET Norway locationforecast, US National Weather Service gridpoints" : "MET Norway locationforecast",
    attribution: [CREDIT_MET, CREDIT_WD].concat(nws ? [CREDIT_NWS] : []).join(" "),
    model_updated_at: met.updatedAt,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(forecast, "forecast");
var GUST_ADVISORY_KMH = 60;
var GUST_WARNING_KMH = 90;
var RAIN_ADVISORY_MM = 20;
var RAIN_WARNING_MM = 40;
var SNOW_ADVISORY_MM = 30;
async function activeAlerts(g) {
  try {
    const d = await fetchJson(`${NWS}/alerts/active?point=${g.lat},${g.lon}`, 7e3);
    return (d.features || []).map((f) => ({
      event: f.properties.event,
      severity: f.properties.severity,
      urgency: f.properties.urgency,
      headline: f.properties.headline,
      ends: f.properties.ends || f.properties.expires
    }));
  } catch (err) {
    return [];
  }
}
__name(activeAlerts, "activeAlerts");
// Storm-only helpers: leave the other registered routes' implementation intact.
var STORM_SOURCES = new Map();
var STORM_PLACES = new Map();
var STORM_PENDING = new Map();
var MET_ALERTS = "https://api.met.no/weatherapi/metalerts/2.0/current.json?lang=en";
var GFS_POINT = "https://thredds.ucar.edu/thredds/ncss/grid/grib/NCEP/GFS/Global_0p25deg/Best";
var CREDIT_GFS = "NOAA/NCEP Global Forecast System gust forecasts, distributed by NSF Unidata/UCAR THREDDS. US Government data; UCAR repository terms: https://www.ucar.edu/terms-of-use/data (CC BY 4.0 where applicable). Nearest-grid samples converted from m/s to km/h by SkyWire.";
function stormInputPlace(q, extracted) {
  if (!q.has("location")) return extracted;
  const value = q.get("location").trim();
  if (new TextEncoder().encode(value).length > 256) {
    const error = new Error("location must be at most 256 UTF-8 bytes");
    error.storm_status = 400;
    throw error;
  }
  // Explicit questions remain a legacy input. Canonical names retain weather
  // words, case and administrative qualifiers instead of question cleanup.
  return /^(?:what|how|will|is|are|does|can|should)\b.*\?/i.test(value) ? extracted : value || null;
}
async function stormNamedPlace(place) {
  const norm = (s) => String(s || "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const searchUrl = `${WIKIPEDIA}?action=query&list=search&srsearch=${encodeURIComponent(place)}&srlimit=5&srnamespace=0&format=json&formatversion=2&origin=*`;
  const search = await fetchJson(searchUrl);
  const titles = ((search.query || {}).search || []).map((h) => h.title);
  if (!titles.length) throw new Error(`could not find a place named ${place}`);
  const entityUrl = `${WIKIDATA}?action=wbgetentities&sites=enwiki&titles=${encodeURIComponent(titles.join("|"))}&props=claims|labels|aliases|descriptions|sitelinks&languages=en&format=json&origin=*`;
  const entities = Object.values((await fetchJson(entityUrl, 9000)).entities || {});
  const validPoint = (e) => {
    const c = claimValue(e, "P625");
    return e.id && c && c.globe === "http://www.wikidata.org/entity/Q2" &&
      Number.isFinite(c.latitude) && Number.isFinite(c.longitude) && Math.abs(c.latitude) <= 90 && Math.abs(c.longitude) <= 180;
  };
  let candidates = entities.filter(validPoint);
  const title = (e) => (((e.sitelinks || {}).enwiki || {}).title || "");
  const parts = place.split(",").map(norm).filter(Boolean);
  const primaryName = norm(place.split(",")[0]);
  // Resolve only aliases actually published for the candidate entity. Country
  // ancestry and candidate uniqueness remain mandatory for qualified names.
  const byName = (items) => {
    const labelled = items.filter((e) => norm(e.labels?.en?.value) === primaryName);
    return labelled.length ? labelled : items.filter((e) => (e.aliases?.en || [])
      .some(a => norm(a.value) === primaryName));
  };
  let named = byName(candidates);
  // An exact primary label takes precedence over an airport/other entity's
  // alias. Alias-only matches still pass the same ambiguity/ancestry checks.
  const coordinateSources = [searchUrl, entityUrl];
  // Full-text Wikipedia search can rank an unrelated coordinate-bearing article
  // first (e.g. Darien Gap for Gap). Look up only a bounded set of published
  // entity names; original coordinates, aliases and qualifier checks still apply.
  if (!named.length && !candidates.some(e => norm(title(e)) === norm(place))) {
    const lookupUrl = `${WIKIDATA}?action=wbsearchentities&search=${encodeURIComponent(place.split(",")[0].trim())}&language=en&limit=10&format=json&origin=*`;
    const lookup = await fetchJson(lookupUrl, 9000);
    coordinateSources.push(lookupUrl);
    const ids = [...new Set((lookup.search || []).map(e => e.id).filter(id => /^Q\d+$/.test(id || "")))];
    if (ids.length) {
      const fallbackUrl = `${WIKIDATA}?action=wbgetentities&ids=${ids.join("|")}&props=claims|labels|aliases|descriptions|sitelinks&languages=en&format=json&origin=*`;
      const fallback = await fetchJson(fallbackUrl, 9000);
      coordinateSources.push(fallbackUrl);
      candidates = [...new Map([...candidates, ...Object.values(fallback.entities || {}).filter(validPoint)]
        .map(e => [e.id, e])).values()];
      named = byName(candidates);
    }
  }
  // Native canonical names must match names actually published for the same
  // source-resolved entity. Fetch only labels/aliases for the bounded candidates;
  // no transliteration, language-model resolution or embedded place dictionary.
  // English matches and exact article titles keep their existing precedence.
  if (!named.length && !candidates.some(e => norm(title(e)) === norm(place)) && candidates.length) {
    const ids = [...new Set(candidates.map(e => e.id))];
    if (ids.length > 15) throw new Error("multilingual place candidates exceed lookup bound");
    const namesUrl = `${WIKIDATA}?action=wbgetentities&ids=${ids.join("|")}&props=labels|aliases&format=json&origin=*`;
    const names = await fetchJson(namesUrl, 9000);
    coordinateSources.push(namesUrl);
    const published = e => names.entities?.[e.id];
    const labelled = candidates.filter(e => Object.values(published(e)?.labels || {})
      .some(label => norm(label.value) === primaryName));
    named = labelled.length ? labelled : candidates.filter(e => Object.values(published(e)?.aliases || {})
      .some(aliases => aliases.some(alias => norm(alias.value) === primaryName)));
    // Some entity labels shorten a station or constituency to the city's name.
    // Prefer an exact article title in a language that publishes this name, just
    // as the existing English-title path does. Never choose by search order;
    // multiple exact native titles still require qualifier/ambiguity checks.
    if (named.length > 1) {
      const nativeTitles = named.filter(e => Object.entries(published(e)?.labels || {})
        .some(([language, label]) => norm(label.value) === primaryName &&
          norm(e.sitelinks?.[language + "wiki"]?.title) === primaryName));
      if (nativeTitles.length) named = nativeTitles;
    }
  }
  const exact = candidates.filter((e) => norm(title(e)) === norm(place));
  if (!exact.length && parts.length > 1) {
    // A country or unrelated search hit cannot stand in for the requested city.
    // Qualifiers are matched only to fetched P17/P131 labels or aliases.
    if (!named.length) {
      const error = new Error(`no source-resolved primary place matches ${place}; use an exact place name or decimal coordinates`);
      error.storm_status = 400;
      throw error;
    }
    const chains = new Map(named.map(e => [e.id, new Set()]));
    const labels = new Map();
    const links = new Map();
    const parentIds = e => [...new Set(["P17", "P131"].flatMap(prop => {
      const current = (e.claims?.[prop] || []).filter(c => c.rank !== "deprecated" && !c.qualifiers?.P582);
      const preferred = current.filter(c => c.rank === "preferred");
      return (preferred.length ? preferred : current).map(c => c?.mainsnak?.datavalue?.value?.id);
    }).filter(id => /^Q\d+$/.test(id || "")))];
    for (const e of named) links.set(e.id, parentIds(e));
    const qualifiers = parts.slice(1);
    const matches = e => qualifiers.every(q => [...chains.get(e.id)].some(id => (labels.get(id) || []).includes(q)));
    for (let depth = 0; depth < 4; depth++) {
      const needed = new Set();
      for (const e of named) {
        const chain = chains.get(e.id);
        const frontier = depth === 0 ? links.get(e.id) : [...chain].flatMap(id => links.get(id) || []);
        for (const id of frontier) { chain.add(id); if (!labels.has(id)) needed.add(id); }
      }
      if (!needed.size) break;
      // Bound public-source work, rather than crawling arbitrary ancestry graphs.
      if (needed.size > 50) throw new Error("qualified place ancestry exceeds lookup bound");
      const ids = [...needed].sort();
      const url = `${WIKIDATA}?action=wbgetentities&ids=${ids.join("|")}&props=claims|labels|aliases&languages=en&format=json&origin=*`;
      const result = await fetchJson(url, 9000);
      coordinateSources.push(url);
      for (const id of ids) {
        const e = result.entities?.[id];
        const name = e?.labels?.en?.value;
        labels.set(id, [name, ...(e?.aliases?.en || []).map(a => a.value)].filter(Boolean).map(norm));
        links.set(id, parentIds(e || {}));
      }
      if (named.some(matches)) break;
    }
    named = named.filter(matches);
    if (!named.length) {
      const error = new Error(`no verified country or administrative qualifier matches ${place}; specify an exact place name or decimal coordinates`);
      error.storm_status = 400;
      throw error;
    }
  }
  if (exact.length > 1 || !exact.length && named.length > 1) {
    const error = new Error(`ambiguous location ${place}; specify one of: ${named.map(title).join("; ")}`);
    error.storm_status = 400;
    throw error;
  }
  const entity = exact[0] || named[0];
  if (!entity) {
    const error = new Error(`no source-resolved primary place matches ${place}; use an exact place name or decimal coordinates`);
    error.storm_status = 400;
    throw error;
  }
  const c = claimValue(entity, "P625");
  return { name: (((entity.labels || {}).en || {}).value) || place, asked: place,
    country: await labelOf((claimValue(entity, "P17") || {}).id), qid: entity.id,
    lat: +c.latitude.toFixed(4), lon: +c.longitude.toFixed(4),
    description: (((entity.descriptions || {}).en || {}).value) || null,
    coordinate_sources: coordinateSources };
}
function stormNwsAlerts(data, now, to) {
  if (!data || data.type !== "FeatureCollection" || !Array.isArray(data.features)) throw new Error("invalid NWS warning collection");
  return data.features.filter((f) => {
    const p = f && f.properties;
    if (!p || !f.id || !p.event) throw new Error("invalid NWS warning record");
    if (p.status !== "Actual" || !["Alert", "Update"].includes(p.messageType)) return false;
    const start = Date.parse(p.onset || p.effective), end = Date.parse(p.ends || p.expires);
    const effective = Date.parse(p.effective), expires = Date.parse(p.expires);
    if (![start, end, effective, expires].every(Number.isFinite) || end <= start || expires <= effective) throw new Error("invalid NWS warning validity");
    // CAP information expiry is distinct from the expected end of the event.
    // A cached message must not remain active after expires, even when ends is later.
    // An unexpired message can describe a future event beyond its next update time.
    return effective <= now && expires > now && start < to && end > now;
  }).map((f) => ({ id: f.id, event: f.properties.event, severity: f.properties.severity,
    urgency: f.properties.urgency, certainty: f.properties.certainty, headline: f.properties.headline,
    onset: f.properties.onset || f.properties.effective, ends: f.properties.ends || f.properties.expires,
    expires: f.properties.expires, event_ends: f.properties.ends || null,
    overlap_start: new Date(Math.max(now, Date.parse(f.properties.onset || f.properties.effective))).toISOString(),
    overlap_end: new Date(Math.min(to, Date.parse(f.properties.ends || f.properties.expires))).toISOString(),
    description: f.properties.description, instruction: f.properties.instruction,
    area: f.properties.areaDesc, sent: f.properties.sent, effective: f.properties.effective,
    source: "NWS", source_url: f.id }));
}
function stormExpiry(response, url) {
  const absolute = Date.parse(response.headers.get("expires"));
  const maxAge = /(?:^|,)\s*max-age=(\d+)/i.exec(response.headers.get("cache-control") || "");
  const age = Number(response.headers.get("age")) || 0;
  const defaultAge = url.startsWith(GFS_POINT + "?") ? 600 : 60;
  let expires = Number.isFinite(absolute) ? absolute : Date.now() + Math.max(0, (maxAge ? +maxAge[1] : defaultAge) - age) * 1e3;
  // MET asks warning consumers not to poll more than once every ten minutes.
  // This is explicitly a timestamped warning snapshot, not live cancellation verification.
  if (url === MET_ALERTS) expires = Math.max(expires, (Date.parse(response.headers.get("date")) || Date.now()) + 600e3);
  if (url.startsWith("https://digital.weather.gov/xml/")) expires = Math.min(expires, Date.now() + 120e3);
  if (icelandSource(url) || swedenSource(url) || ukSource(url) || url === FRANCE_FEED || url.startsWith("https://feeds.meteoalarm.org/api/v1/warnings/feeds-france/")) {
    const origin = Date.parse(response.headers.get("date"));
    expires = Math.min(expires, (Number.isFinite(origin) ? origin : Date.now()) + 120e3, Date.now() + Math.max(0, 120 - age) * 1e3);
  }
  if (ecccSource(url) || new URL(url).origin === "https://maps.dwd.de") expires = Math.min(expires, Date.now() + Math.max(0, 60 - age) * 1e3);
  if (hkoSource(url)) expires = Math.min(expires, Date.now() + Math.max(0, 60 - age) * 1e3);
  return expires;
}
async function stormCacheWrite(cache, key, response, executionCtx) {
  const pending = cache.put(key, response).catch(() => {});
  if (executionCtx && typeof executionCtx.waitUntil === "function") executionCtx.waitUntil(pending);
  else await pending;
}
async function stormFetch(url, executionCtx) {
  const hit = STORM_SOURCES.get(url);
  if (hit && Date.now() < hit.expires) return hit.value;
  if (STORM_PENDING.has(url)) return STORM_PENDING.get(url);
  const pending = stormFetchUncached(url, hit, executionCtx);
  STORM_PENDING.set(url, pending);
  try { return await pending; } finally { STORM_PENDING.delete(url); }
}
async function stormFetchUncached(url, hit, executionCtx) {
  const csv = url.startsWith(GFS_POINT + "?");
  const xml = url.startsWith("https://digital.weather.gov/xml/") || icelandSource(url) || swedenSource(url) || ukSource(url) || url === FRANCE_FEED || url.startsWith("https://feeds.meteoalarm.org/api/v1/warnings/feeds-france/");
  const cdf = csv && new URL(url).searchParams.get("accept") === "netcdf3";
  const text = !cdf && (csv || xml);
  const cache = typeof caches !== "undefined" ? caches.default : null;
  // A versioned private key avoids inheriting old cache entries without absolute expiry.
  const key = new Request(`https://telegraph-sky.margyn.workers.dev/__storm-source-${ecccSource(url) ? "v6" : new URL(url).origin === "https://maps.dwd.de" ? "v7" : "v4"}?url=${encodeURIComponent(url)}`);
  let response = cache ? await cache.match(key) : null;
  const cachedUntil = response && Date.parse(response.headers.get("x-sky-valid-until"));
  if (response && (!Number.isFinite(cachedUntil) || cachedUntil <= Date.now())) response = null;
  const fromCache = Boolean(response);
  let last;
  if (!response) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        response = await fetch(url, {
          headers: { "user-agent": UA, accept: icelandSource(url) || swedenSource(url) || ukSource(url) || url === FRANCE_FEED || url.startsWith("https://feeds.meteoalarm.org/api/v1/warnings/feeds-france/") ? "*/*" : xml ? "application/xml" : cdf ? "application/x-netcdf" : csv ? "text/plain" : new URL(url).origin === NWS ? "application/geo+json" : "application/json", ...(hit && hit.modified ? { "if-modified-since": hit.modified } : {}) },
          // Public source caching also works across cold isolates. Forecast origins'
          // expiry headers remain authoritative; warnings/GFS are declared 10-min snapshots.
          // GeoMet's generated snapshot timestamp must not be served from Cloudflare's
          // implicit cacheEverything lifetime. Our validated 60-second isolate/Cache
          // API cache is sufficient; revalidation must reach the current origin.
          cache: icelandSource(url) || swedenSource(url) || ecccSource(url) || new URL(url).origin === "https://maps.dwd.de" ? "no-store" : undefined,
          cf: icelandSource(url) || swedenSource(url) || ecccSource(url) || new URL(url).origin === "https://maps.dwd.de" ? { cacheTtlByStatus: { "100-599": -1 } } : url === MET_ALERTS || csv ? { cacheEverything: true, cacheTtlByStatus: { "200-299": 600, "300-599": 0 } } : { cacheEverything: true },
          signal: AbortSignal.timeout(9e3)
        });
        if (response.status === 304 && hit) {
          hit.expires = stormExpiry(response, url);
          hit.checkedAt = new Date().toISOString();
          return hit.value;
        }
        if (response.ok) break;
        last = new Error(`http ${response.status} from ${new URL(url).host}`);
        if (response.status < 500 && response.status !== 429) throw last;
      } catch (err) {
        last = err;
        if (response && response.status < 500 && response.status !== 429) throw err;
      }
      if (attempt === 0) {
        const retry = +(response && response.headers.get("retry-after")) || 1;
        if (retry > 5) throw last;
        await new Promise((resolve) => setTimeout(resolve, retry * 1e3));
      }
    }
    if (!response || !response.ok) throw last;
  }
  const value = cdf ? new Uint8Array(await response.clone().arrayBuffer()) : text ? await response.clone().text() : await response.clone().json();
  if (!fromCache && (icelandSource(url) || swedenSource(url) || ukSource(url) || url === FRANCE_FEED || url.startsWith("https://feeds.meteoalarm.org/api/v1/warnings/feeds-france/"))) {
    const origin = Date.parse(response.headers.get("date"));
    const age = Number(response.headers.get("age") || 0);
    if (!Number.isFinite(origin) || !Number.isFinite(age) || age < 0 || age > 300 || origin > Date.now() + 60e3 || origin < Date.now() - 300e3) throw new Error("stale or unclocked MeteoAlarm HTTP snapshot");
  }
  if (!fromCache && hkoSource(url)) {
    const origin = Date.parse(response.headers.get("date")), age = Number(response.headers.get("age") || 0);
    if (!Number.isFinite(origin) || !Number.isFinite(age) || age < 0 || age > 120 || origin > Date.now() + 60e3 || origin < Date.now() - 120e3) throw new Error("stale or unclocked HKO HTTP snapshot");
  }
  const expires = fromCache ? cachedUntil : stormExpiry(response, url);
  const checkedAt = fromCache ? response.headers.get("x-sky-checked-at") : new Date().toISOString();
  const modified = response.headers.get("last-modified");
  if (STORM_SOURCES.size > 100) STORM_SOURCES.clear();
  const edgeCacheStatus = response.headers.get("cf-cache-status");
  STORM_SOURCES.set(url, { value, expires, modified, checkedAt, edgeCacheStatus });
  if (cache && !fromCache && expires > Date.now()) {
    const stored = new Response(cdf || text ? value : JSON.stringify(value), { headers: { "content-type": cdf ? "application/x-netcdf" : xml ? "application/xml" : csv ? "text/plain" : "application/json",
      "cache-control": `public, max-age=${Math.max(1, Math.floor((expires - Date.now()) / 1e3))}`,
      "x-sky-valid-until": new Date(expires).toISOString(), "x-sky-checked-at": checkedAt,
      ...(modified ? { "last-modified": modified } : {}) } });
    await stormCacheWrite(cache, key, stored, executionCtx);
  }
  return value;
}
function stormSource(name, url, updatedAt) {
  const record = STORM_SOURCES.get(url);
  return { name, url, ...(updatedAt ? { updated_at: updatedAt } : {}),
    ...(record ? { retrieved_at: record.checkedAt, cache_valid_until: new Date(record.expires).toISOString(),
      ...(record.modified ? { source_last_modified: record.modified } : {}),
      ...(record.edgeCacheStatus ? { edge_cache_status: record.edgeCacheStatus } : {}) } : {}) };
}
function stormAnswerExpiry(body) {
  const asOf = Date.parse(body.as_of);
  const boundaries = (body.official_alerts || []).flatMap((a) => [a.expires, a.ends])
    .concat((body.sources || []).map((s) => s.cache_valid_until)).map(Date.parse).filter(Number.isFinite);
  return Math.min((Number.isFinite(asOf) ? asOf : Date.now()) + 1e4, ...boundaries);
}
var STORM_ANSWERS = new Map();
async function stormMemoized(key, fn) {
  const hit = STORM_ANSWERS.get(key);
  if (hit && Date.now() < hit.until) return hit.body;
  const body = await fn();
  if (STORM_ANSWERS.size > 200) STORM_ANSWERS.clear();
  STORM_ANSWERS.set(key, { body, until: stormAnswerExpiry(body) });
  return body;
}
function stormAnswerTtl(body) {
  // Floor to seconds: a sub-second issuer boundary requires revalidation now.
  return Math.max(0, Math.min(10, Math.floor((stormAnswerExpiry(body) - Date.now()) / 1e3)));
}
function stormGfsUrl(g, now, hours = 240) {
  // Three-hour boundaries and one-day horizon buckets share nearby windows without
  // querying ten days of source data for short requests. The extra three hours
  // cover a request that starts near the end of the anchored interval.
  const start = Math.floor(now / 108e5) * 108e5;
  const url = new URL(GFS_POINT);
  url.searchParams.set("var", "Wind_speed_gust_surface");
  url.searchParams.set("latitude", g.lat);
  url.searchParams.set("longitude", g.lon);
  url.searchParams.set("time_start", new Date(start).toISOString());
  const horizon = Math.ceil(hours / 24) * 24 + 3;
  url.searchParams.set("time_end", new Date(start + horizon * 36e5).toISOString());
  url.searchParams.set("accept", "csv");
  return url.href;
}
function stormGfsSamples(text, g, now, to, sourceUrl) {
  const lines = String(text).trim().split(/\r?\n/);
  if (lines.shift() !== 'time,station,latitude[unit="degrees_north"],longitude[unit="degrees_east"],Wind_speed_gust_surface[unit="m/s"]') throw new Error("unsupported GFS CSV fields or units");
  const samples = [], times = [];
  let gridLat = null, gridLon = null;
  for (const line of lines) {
    const fields = line.split(",");
    if (fields.length !== 5) throw new Error("invalid GFS gust row");
    const at = Date.parse(fields[0]), lat = Number(fields[2]), lon = Number(fields[3]);
    if (!Number.isFinite(at) || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat - g.lat) > 0.3 || Math.abs(((lon - g.lon + 540) % 360) - 180) > 0.3) throw new Error("GFS grid point does not match requested coordinates");
    if (gridLat !== null && (gridLat !== lat || gridLon !== lon)) throw new Error("GFS CSV mixes grid points");
    gridLat = lat; gridLon = lon;
    if (times.length && at <= times[times.length - 1]) throw new Error("GFS gust times are not strictly increasing");
    times.push(at);
    // Empty, fill and nonfinite values are missing observations of the forecast.
    if (!fields[4].trim()) continue;
    const value = Number(fields[4]) * 3.6;
    if (!Number.isFinite(value) || value < 0 || value > 500) continue;
    if (at >= now && at <= to) samples.push({ valid_at: fields[0], gust_kmh: r1(value) });
  }
  if (!times.length) throw new Error("empty GFS gust time series");
  const peak = samples.reduce((best, row) => !best || row.gust_kmh > best.gust_kmh ? row : best, null);
  const maxStep = times.slice(1).reduce((step, at, i) => Math.max(step, (at - times[i]) / 36e5), 0);
  return { value: peak ? peak.gust_kmh : null, source_url: sourceUrl,
    sample_valid_at: peak ? peak.valid_at : null, source_period: null,
    coverage_hours: 0, complete: false, sample_count: samples.length,
    grid_latitude: gridLat, grid_longitude: gridLon, sampling_hours: maxStep,
    series_start: new Date(times[0]).toISOString(), series_end: new Date(times[times.length - 1]).toISOString(),
    method: "Maximum of source forecast samples whose valid times fall inside the requested window. Samples are not interpolated or assigned invented interval validity; zero interval coverage does not mean no forecast samples. This is not a complete continuous-window peak. The full source series is available at source_url." };
}
function stormCoordinates(place) {
  const raw = dmsStormCoordinates(labelledStormCoordinates(place));
  const s = raw.replace(/^\s*[\[(]\s*|\s*[\])]\s*$/g, "");
  // A leading decimal is part of the numeric token, never ignorable padding.
  // Explicit plus signs and compass suffixes must not trigger place-name search.
  const n = "([+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+))";
  const match = s.match(new RegExp("^" + n + "\\s*°?\\s*([NS])?(?:\\s*[,;/]\\s*|\\s+)" + n + "\\s*°?\\s*([EW])?\\s*$", "i"));
  if (!match) {
    if (/\d/.test(s) && /^[+\-\d.\s°NSEW,;/]+$/i.test(s)) {
      const error = new Error("invalid decimal latitude,longitude coordinates");
      error.storm_status = 400;
      throw error;
    }
    return null;
  }
  let lat = Number(match[1]), lon = Number(match[3]);
  const ns = (match[2] || "").toUpperCase(), ew = (match[4] || "").toUpperCase();
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 ||
      lat < 0 && ns === "N" || lon < 0 && ew === "E") {
    const error = new Error("coordinates outside bounds or contradictory sign and hemisphere");
    error.storm_status = 400;
    throw error;
  }
  if (ns === "S") lat = -Math.abs(lat);
  if (ew === "W") lon = -Math.abs(lon);
  return { lat: +lat.toFixed(4), lon: +lon.toFixed(4) };
}
async function stormPlace(place, executionCtx, structuredStorm = false, geocodeOptions = {}) {
  const co = stormCoordinates(place);
  if (co) return { ...co, name: `${co.lat}, ${co.lon}`, asked: place, country: null, qid: null, from_coordinates: true };
  const key = (structuredStorm ? "structured-storm:" : "") + place.trim().toLowerCase();
  const hit = STORM_PLACES.get(key);
  if (hit && Date.now() - hit.at < 864e5) return { ...hit.value };
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const cacheKey = new Request(`https://telegraph-sky.margyn.workers.dev/__storm-place-${structuredStorm ? "v5" : "v3"}?name=${encodeURIComponent(key)}`);
  if (cache) {
    const response = await cache.match(cacheKey);
    if (response) {
      const value = await response.json();
      STORM_PLACES.set(key, { at: Date.now(), value });
      return { ...value };
    }
  }
  const g = structuredStorm ? await stormNamedPlace(place) : await geocode(place, geocodeOptions);
  if (STORM_PLACES.size > 100) STORM_PLACES.clear();
  STORM_PLACES.set(key, { at: Date.now(), value: g });
  if (cache) {
    await stormCacheWrite(cache, cacheKey, new Response(JSON.stringify(g), { headers: { "content-type": "application/json", "cache-control": "public, max-age=86400" } }), executionCtx);
  }
  return g;
}
function stormPeriods(data) {
  const times = data.properties.timeseries;
  const units = data.properties.meta.units;
  if (units.wind_speed !== "m/s" || units.precipitation_amount !== "mm") throw new Error("unsupported MET forecast units");
  const periods = [];
  for (let i = 0; i < times.length; i++) {
    const t = times[i], start = Date.parse(t.time);
    const next = i + 1 < times.length ? Date.parse(times[i + 1].time) : start;
    const inst = t.data.instant.details;
    // Six-hour aggregates exist at hourly timestamps: clip to the next timestamp,
    // prorating explicitly, rather than repeatedly counting the whole six hours.
    const span = t.data.next_1_hours ? 1 : t.data.next_6_hours ? 6 : t.data.next_12_hours ? 12 : 0;
    const block = t.data[`next_${span}_hours`];
    const end = Math.min(start + span * 36e5, next || start);
    if (!span || end <= start) continue;
    const amount = block.details && block.details.precipitation_amount;
    periods.push({ start, end, wind: Number.isFinite(inst.wind_speed) ? kmh(inst.wind_speed) : null,
      gust: units.wind_speed_of_gust === "m/s" && Number.isFinite(inst.wind_speed_of_gust) ? kmh(inst.wind_speed_of_gust) : null,
      precip: Number.isFinite(amount) ? amount * (end - start) / (span * 36e5) : null,
      code: (block.summary || {}).symbol_code || null,
      thunder: block.details && block.details.probability_of_thunder,
      allocated: span * 36e5 !== end - start });
  }
  return periods;
}
function stormMetWind(data, now, to, sourceUrl) {
  // MET instant wind is a point-time ten-minute average, not a constant value
  // throughout the following precipitation interval. Retain the actual samples.
  const times = data ? data.properties.timeseries : [];
  const samples = times.filter((t) => Date.parse(t.time) >= now && Date.parse(t.time) <= to)
    .filter((t) => Number.isFinite(t.data.instant.details.wind_speed))
    .map((t) => ({ at: t.time, value: kmh(t.data.instant.details.wind_speed) }));
  const peak = samples.reduce((best, row) => !best || row.value > best.value ? row : best, null);
  return { value: peak ? r1(peak.value) : null, sample_valid_at: peak ? peak.at : null,
    source_period: null, source_url: sourceUrl, coverage_hours: 0, complete: false,
    sample_count: samples.length,
    method: "Maximum of MET instant wind samples with timestamps inside the requested window; each is a source ten-minute-average wind forecast. No interpolation or following-interval validity is invented; not a complete continuous-window maximum." };
}
function stormMetThunder(data, now, to, sourceUrl) {
  const evidence = [];
  if (!data) return evidence;
  const units = data.properties.meta.units;
  for (const t of data.properties.timeseries) {
    const start = Date.parse(t.time);
    // Each issued interval is checked independently: a six-hour thunder symbol
    // can coexist with a non-thundery one-hour block. Do not assign its occurrence
    // to a narrower subperiod or infer an unpublished probability.
    for (const hours of [1, 6, 12]) {
      const block = t.data[`next_${hours}_hours`], end = start + hours * 36e5;
      if (!block || !Number.isFinite(start) || start >= to || end <= now) continue;
      const symbol = (block.summary || {}).symbol_code || null;
      const probability = units.probability_of_thunder === "%" && block.details && Number.isFinite(block.details.probability_of_thunder) ? block.details.probability_of_thunder : null;
      if (!isThundery(symbol) && !(probability >= 20)) continue;
      evidence.push({ symbol_code: symbol, probability_of_thunder_pct: probability, source_url: sourceUrl,
        source_block: `next_${hours}_hours`, source_period: {
          start: new Date(start).toISOString(), end: new Date(end).toISOString(),
          overlap_start: new Date(Math.max(start, now)).toISOString(), overlap_end: new Date(Math.min(end, to)).toISOString() },
        timing: "The source indicates thunder within this entire issued interval; overlap does not localize thunder to the requested subwindow." });
    }
  }
  return evidence;
}
function stormSum(periods, field, from, to) {
  let value = 0, covered = 0, allocated = false;
  for (const p of periods) {
    const overlap = Math.max(0, Math.min(p.end, to) - Math.max(p.start, from));
    if (!overlap || !Number.isFinite(p[field])) continue;
    value += p[field] * overlap / (p.end - p.start);
    covered += overlap;
    allocated ||= p.allocated || overlap !== p.end - p.start;
  }
  return { value: covered ? r1(value) : null, coverage_hours: covered / 36e5,
    complete: covered >= to - from - 1, time_proportional_allocation: allocated };
}
function stormPeak(periods, field, from, to) {
  let value = null, sourcePeriod = null, covered = 0;
  for (const p of periods) {
    const overlap = Math.max(0, Math.min(p.end, to) - Math.max(p.start, from));
    if (!overlap || !Number.isFinite(p[field])) continue;
    covered += overlap;
    if (value === null || p[field] > value) {
      value = p[field];
      sourcePeriod = { start: new Date(p.start).toISOString(), end: new Date(p.end).toISOString(),
        overlap_start: new Date(Math.max(p.start, from)).toISOString(), overlap_end: new Date(Math.min(p.end, to)).toISOString() };
    }
  }
  return { value: value === null ? null : r1(value), source_period: sourcePeriod, coverage_hours: covered / 36e5, complete: covered >= to - from - 1 };
}
function stormMax24(periods, field, from, to) {
  const starts = new Set([from]);
  for (const p of periods) {
    if (p.start >= from && p.start < to) starts.add(p.start);
    if (p.end - 864e5 >= from && p.end - 864e5 < to) starts.add(p.end - 864e5);
  }
  let best = null;
  for (const start of starts) {
    const sum = stormSum(periods, field, start, Math.min(start + 864e5, to));
    if (sum.value !== null && (best === null || sum.value > best)) best = sum.value;
  }
  return best;
}
function stormNwsPeriods(prop, field, units) {
  if (!prop || !units.includes(prop.uom)) return [];
  return (prop.values || []).map((v) => {
    const [time, duration] = v.validTime.split("/");
    const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/.exec(duration);
    if (!m) return null;
    const start = Date.parse(time), length = (+m[1] || 0) * 864e5 + (+m[2] || 0) * 36e5 + (+m[3] || 0) * 6e4 + (+m[4] || 0) * 1e3;
    return length > 0 ? { start, end: start + length, [field]: v.value } : null;
  }).filter(Boolean);
}
function stormNwsThunder(prop, now, to, sourceUrl) {
  // Weather conditions have no numeric unit. Reuse only the strict duration
  // decoder and retain the issuer's actual condition/coverage qualifiers.
  const periods = stormNwsPeriods({ uom: "weather", values: (prop && prop.values) || [] }, "conditions", ["weather"]);
  return periods.filter((p) => p.start < to && p.end > now && Array.isArray(p.conditions)).flatMap((p) =>
    p.conditions.filter((c) => c && c.weather === "thunderstorms").map((condition) => ({
      condition, source_url: sourceUrl,
      source_period: { start: new Date(p.start).toISOString(), end: new Date(p.end).toISOString(),
        overlap_start: new Date(Math.max(p.start, now)).toISOString(), overlap_end: new Date(Math.min(p.end, to)).toISOString() }
    })));
}
function stormGeometryValid(geometry) {
  if (!geometry || !["Polygon", "MultiPolygon"].includes(geometry.type)) return false;
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  return Array.isArray(polygons) && polygons.length > 0 && polygons.every((p) => Array.isArray(p) && p.length > 0 &&
    p.every((r) => Array.isArray(r) && r.length >= 4 && r.every((c) => Array.isArray(c) && c.length >= 2 &&
      Number.isFinite(c[0]) && Number.isFinite(c[1]) && Math.abs(c[0]) <= 180 && Math.abs(c[1]) <= 90) &&
      r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1]));
}
function stormRingContains(ring, lon, lat) {
  if (!Array.isArray(ring) || ring.length < 4) return false;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (![xi, yi, xj, yj].every(Number.isFinite)) return false;
    const cross = (lon - xi) * (yj - yi) - (lat - yi) * (xj - xi);
    if (Math.abs(cross) < 1e-9 && lon >= Math.min(xi, xj) && lon <= Math.max(xi, xj) && lat >= Math.min(yi, yj) && lat <= Math.max(yi, yj)) return true;
    if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function stormGeometryContains(geometry, g) {
  if (!geometry || !Array.isArray(geometry.coordinates)) return false;
  const polygon = (rings) => Array.isArray(rings) && stormRingContains(rings[0], g.lon, g.lat) && !rings.slice(1).some((r) => stormRingContains(r, g.lon, g.lat));
  if (geometry.type === "Polygon") return polygon(geometry.coordinates);
  if (geometry.type === "MultiPolygon") return geometry.coordinates.some(polygon);
  // MET warning areas are polygons. Unsupported geometry is never assigned to a place.
  return false;
}
function stormMetAlerts(data, g, now, to) {
  if (!data || data.type !== "FeatureCollection" || !Array.isArray(data.features)) throw new Error("invalid MET warning collection");
  const alerts = [];
  for (const f of data.features) {
    const p = f && f.properties, interval = f && f.when && f.when.interval;
    if (!p || typeof p.id !== "string" || !p.id || typeof p.event !== "string" ||
        !Array.isArray(interval) || interval.length !== 2 || !stormGeometryValid(f.geometry)) throw new Error("invalid MET warning record or geometry");
    // A valid polygon outside the requested point cannot apply there. Do not
    // let an unrelated malformed event suppress this point's valid warnings.
    if (p.status !== "Actual" || !["Alert", "Update"].includes(p.type) || !stormGeometryContains(f.geometry, g)) continue;
    const start = Date.parse(interval && interval[0]), end = Date.parse(interval && interval[1]);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) throw new Error("invalid MET warning validity");
    if (end <= now || start >= to) continue;
    const resource = (p.resources || []).find((r) => r.mimeType === "application/xml" && /^https:\/\/api\.met\.no\/weatherapi\/metalerts\/2\.0\//.test(r.uri));
    alerts.push({ id: p.id, event: p.eventAwarenessName || p.event, event_code: p.event,
      severity: p.severity, certainty: p.certainty, headline: p.title, description: p.description,
      onset: interval[0], ends: interval[1], instruction: p.instruction, consequences: p.consequences,
      overlap_start: new Date(Math.max(now, start)).toISOString(), overlap_end: new Date(Math.min(to, end)).toISOString(),
      area: p.area, geographic_domain: p.geographicDomain, official_color: p.riskMatrixColor,
      source: "MET Norway", source_url: resource ? resource.uri : MET_ALERTS });
  }
  return alerts;
}
async function stormAlert(place, raw, hoursParam, executionCtx, nwsRelay) {
  const g = await stormPlace(place, executionCtx, true);
  const s = String(raw || "").toLowerCase();
  const hm = s.match(/(\d+)\s*hours?/), dm = s.match(/(\d+)\s*days?/);
  const hours = Number.isFinite(hoursParam) ? hoursParam : hm ? +hm[1] : dm ? +dm[1] * 24 : 24;
  if (!Number.isInteger(hours) || hours < 1 || hours > 240) throw new Error("window_hours must be an integer from 1 to 240");
  const now = Date.now(), to = now + hours * 36e5;
  const metUrl = `${MET}?lat=${g.lat}&lon=${g.lon}`;
  let data = null, periods = [], metStatus = "unavailable", metFailure = null;
  try {
    data = await stormFetch(metUrl, executionCtx);
    periods = stormPeriods(data);
    if (!periods.some((p) => p.start < to && p.end > now)) throw new Error("no current MET forecast coverage");
    metStatus = "available";
  } catch (err) {
    // A primary-provider outage must not hide independently available forecasts.
    data = null; periods = [];
    metFailure = `MET Norway forecast unavailable: ${String(err).slice(0, 120)}`;
  }
  const metWind = stormMetWind(data, now, to, metUrl);
  const metGust = metGustEvidence(data, now, to, metUrl);
  const metPrecip = { ...stormSum(periods, "precip", now, to), source_url: metUrl };
  const metRainWindow = rainWindowEvidence(periods, now, to, metUrl);
  const rainWindows = metRainWindow ? [metRainWindow] : [];
  const metMax24 = stormMax24(periods, "precip", now, to);
  let wind = metWind, gust = metGust, precip = metPrecip;
  let max24 = metMax24, snow = null, nwsEvidence = null, nwsThunder = [];
  const sources = data ? [stormSource("MET Norway locationforecast", metUrl, data.properties.meta.updated_at)] : [];
  const limitations = metFailure ? [metFailure] : [];
  let alertStatus = "not_supported", gridStatus = "not_supported", alerts = [], comparison = null;
  let nwsDelivery = null;
  let gfsStatus = "unavailable", gfsGust = null, gfsRain = null;
  let dwdStatus = "not_supported", dwdSnapshot = null;
  let ndfdStatus = "not_supported", ndfdEvidence = null;
  let franceStatus = "not_supported", franceSnapshot = null;
  let ukStatus = "not_supported", ukSnapshot = null;
  let hkoStatus = "not_supported", hkoSnapshot = null;
  let ecccStatus = "not_supported", ecccSnapshot = null;
  let swedenStatus = "not_supported", swedenSnapshot = null;
  let icelandStatus = "not_supported", icelandSnapshot = null;
  const us = g.country === "United States" || g.from_coordinates && g.lat >= 15 && g.lat <= 72 && g.lon >= -180 && g.lon <= -60;
  if (us) {
    let grid;
    try {
      const pointUrl = `${NWS}/points/${g.lat},${g.lon}`;
      const getNwsForecast = u => nwsStormSnapshot(u, {
        fetchSource: v => stormFetch(v, executionCtx),
        sourceRecord: v => stormSource("NWS forecast delivery", v),
        cache: typeof caches !== "undefined" ? caches.default : null, executionCtx, relay: nwsRelay
      });
      const pointResult = await getNwsForecast(pointUrl);
      const point = pointResult.value;
      const gridUrl = point.properties.forecastGridData;
      if (new URL(gridUrl).origin !== NWS) throw new Error("unexpected NWS grid URL");
      const gridResult = await getNwsForecast(gridUrl);
      grid = gridResult.value;
      nwsDelivery = { point: pointResult.delivery, grid: gridResult.delivery };
      gridStatus = "available";
      const gridSource = stormSource("NWS gridpoint forecast", gridUrl, grid.properties.updateTime);
      if (gridResult.delivery.mode === "recent_snapshot_after_delivery_failure") {
        gridSource.retrieved_at = gridResult.delivery.retrieved_at;
        gridSource.delivery = gridResult.delivery;
        delete gridSource.cache_valid_until;
      }
      sources.push(gridSource);
      if ([pointResult.delivery, gridResult.delivery].some(d => d.mode === "recent_snapshot_after_delivery_failure")) {
        limitations.push("NWS forecast delivery failed; a previously retrieved forecast less than one hour old and/or origin-valid point metadata is used, with original issue/retrieval clocks and forecast periods. Point metadata can have an older retrieval clock while within its original HTTP validity. The latest forecast was not confirmed. Coverage is recalculated for this window; official warning retrieval is separate and never falls back to these snapshots.");
      }
      const ng = { ...stormPeak(stormNwsPeriods(grid.properties.windGust, "gust", ["wmoUnit:km_h-1"]), "gust", now, to), source_url: gridUrl };
      const nw = { ...stormPeak(stormNwsPeriods(grid.properties.windSpeed, "wind", ["wmoUnit:km_h-1"]), "wind", now, to), source_url: gridUrl };
      const qp = stormNwsPeriods(grid.properties.quantitativePrecipitation, "precip", ["wmoUnit:mm"]);
      const np = { ...stormSum(qp, "precip", now, to), source_url: gridUrl };
      const nwsMax24 = stormMax24(qp, "precip", now, to);
      const nwsRainWindow = rainWindowEvidence(qp, now, to, gridUrl);
      if (nwsRainWindow) rainWindows.push(nwsRainWindow);
      nwsEvidence = { wind: nw, gust: ng, precipitation: np, max24: nwsMax24, source_url: gridUrl };
      nwsThunder = stormNwsThunder(grid.properties.weather, now, to, gridUrl);
      snow = stormSum(stormNwsPeriods(grid.properties.snowfallAmount, "snow", ["wmoUnit:mm"]), "snow", now, to);
      if (ng.complete || !gust.complete && ng.coverage_hours > gust.coverage_hours) gust = ng;
      if (nw.complete) wind = nw;
      if (np.complete) { precip = np; max24 = nwsMax24; }
      comparison = { met_peak_wind_kmh: metWind.value, nws_peak_wind_kmh: nw.value,
        met_precipitation_mm: metPrecip.value, nws_precipitation_mm: np.value,
        met_max_24h_precipitation_mm: metMax24, nws_max_24h_precipitation_mm: nwsMax24,
        both_cover_full_window: metWind.complete && nw.complete && metPrecip.complete && np.complete,
        note: "Independent forecasts, not observations; provider differences are retained, not averaged away." };
      if (comparison.both_cover_full_window) {
        comparison.wind_difference_kmh = r1(Math.abs(metWind.value - nw.value));
        comparison.precipitation_difference_mm = r1(Math.abs(metPrecip.value - np.value));
      }
    } catch (err) { gridStatus = "unavailable"; limitations.push(`NWS gridpoint forecast unavailable: ${String(err).slice(0, 120)}`); }
    // NDFD recovers missing interval coverage through an alternate NWS delivery.
    // A fully covered interval peak correctly has no exact occurrence timestamp;
    // that is not missing coverage and must not trigger a second NWS request.
    // Independent MET/GFS samples remain separate and retain their own timestamps.
    if (!gust.complete || !wind.complete || !precip.complete) {
      const ndfdUrl = stormNdfdUrl(g);
      try {
        const result = stormNdfd(await stormFetch(ndfdUrl, executionCtx), g, now, to, ndfdUrl);
        const np = { ...stormSum(result.precipitation_periods, "precip", now, to), source_url: ndfdUrl };
        ndfdEvidence = { ...result, precipitation: np, max24: stormMax24(result.precipitation_periods, "precip", now, to) };
        const ndfdRainWindow = rainWindowEvidence(result.precipitation_periods, now, to, ndfdUrl);
        if (ndfdRainWindow) rainWindows.push(ndfdRainWindow);
        ndfdStatus = "available";
        sources.push({ ...stormSource("NOAA/NWS NDFD storm forecast", ndfdUrl), generated_at: result.generated_at });
        if (gust.value === null && result.gust.value !== null) gust = result.gust;
        if (wind.value === null && result.wind.value !== null) wind = result.wind;
        if (!precip.complete && (np.complete || np.coverage_hours > precip.coverage_hours)) { precip = np; max24 = ndfdEvidence.max24; }
        limitations.push("NDFD is a second official NWS delivery, not an independent model relative to NWS grid forecasts. Its wind/gust timestamps are samples, not continuous coverage; rainfall retains actual source intervals. Response generation time is not model issue time.");
      } catch (err) { ndfdStatus = "unavailable"; limitations.push(`NDFD storm forecast unavailable: ${String(err).slice(0, 120)}`); }
    } else ndfdStatus = "not_needed";
    const alertUrl = `${NWS}/alerts/active?point=${g.lat},${g.lon}`;
    try {
      let result, deliveredUrl = alertUrl;
      try { result = await stormFetch(alertUrl, executionCtx); }
      catch (err) {
        // NWS documents /alerts with active=true as the same active collection.
        // Use that public delivery only on endpoint-specific 403/404 failures;
        // do not turn invalid input, rate limits or malformed data into retries.
        if (!/^Error: http (403|404) from api\.weather\.gov$/.test(String(err))) throw err;
        const alternate = new URL(`${NWS}/alerts`);
        alternate.searchParams.set("active", "true");
        alternate.searchParams.set("point", `${g.lat},${g.lon}`);
        deliveredUrl = alternate.href;
        result = await stormFetch(deliveredUrl, executionCtx);
        limitations.push("NWS active warnings were retrieved through the documented /alerts?active=true point-filtered delivery after the /alerts/active endpoint failed. Both are the same NWS warning product, not independent confirmations.");
      }
      alerts = stormNwsAlerts(result, now, to);
      alertStatus = "available";
      sources.push(stormSource("NWS active alerts", deliveredUrl));
    } catch (err) { alertStatus = "unavailable"; limitations.push(`NWS alerts unavailable: ${String(err).slice(0, 120)}`); }
  } else if (g.country === "Norway" || g.from_coordinates && g.lat >= 56 && g.lat <= 82 && g.lon >= -30 && g.lon <= 45) {
    try {
      const result = await stormFetch(MET_ALERTS, executionCtx);
      alerts = stormMetAlerts(result, g, now, to);
      // The coordinate lookup envelope extends beyond Norwegian jurisdiction.
      // A successful empty MET collection is not a local no-warning check there.
      // Keep actual point/time-matched alerts and source-resolved Norwegian places.
      alertStatus = g.country === "Norway" || alerts.length ? "available" : "coverage_unresolved";
      sources.push(stormSource("MET Norway meteorological warnings", MET_ALERTS));
      limitations.push("MET Norway warning snapshot is polled no more than every 10 minutes; cancellations since retrieval may not yet appear. NVE flood/landslide warnings and other countries' warning services are not included.");
      if (alertStatus === "coverage_unresolved") limitations.push("The MET Norway lookup envelope does not establish Norwegian jurisdiction for country-free coordinates. No matching MET warning leaves local warning coverage unresolved; it does not verify the absence of warnings issued by another country.");
    } catch (err) { alertStatus = "unavailable"; limitations.push(`MET Norway warnings unavailable: ${String(err).slice(0, 120)}`); }
  } else if (dwdWarningRegion(g)) {
    const warningUrl = dwdWarningUrl(g);
    try {
      const result = await stormFetch(warningUrl, executionCtx);
      dwdSnapshot = dwdWarnings(result, g, now, to, warningUrl, stormGeometryContains);
      alerts = dwdSnapshot.alerts;
      dwdStatus = alertStatus = "available";
      sources.push(stormSource("DWD official municipality warnings", warningUrl, dwdSnapshot.snapshot_at));
      limitations.push("DWD municipality warning polygons are matched to this point and time window. Text remains in the issuer's original language; this is a timestamped snapshot, not a prediction that no new warning will be issued. Altitude bounds, where supplied, remain issuer metadata; point containment alone does not resolve altitude applicability.");
    } catch (err) {
      dwdStatus = alertStatus = "unavailable";
      limitations.push(`DWD official warnings unavailable: ${String(err).slice(0, 120)}`);
    }
  } else if (franceRegion(g)) {
    try {
      const communeUrl = franceCommuneUrl(g);
      const commune = await stormFetch(communeUrl, executionCtx);
      const departments = await stormFetch(FRANCE_DEPARTMENTS, executionCtx);
      const department = franceDepartment(commune, departments);
      const feed = franceFeed(await stormFetch(FRANCE_FEED, executionCtx), department, departments, now, to);
      const resolved = [];
      for (const candidate of feed.candidates) {
        resolved.push(franceCap(await stormFetch(candidate.url, executionCtx), candidate, department, now, to));
      }
      alerts = resolved;
      franceStatus = alertStatus = "available";
      franceSnapshot = { snapshot_at: feed.snapshot_at, department, entries: feed.entries, candidates: feed.candidates.length, redistribution_url: "https://meteoalarm.org/en/live/", disclaimer: FRANCE_DISCLAIMER };
      sources.push(stormSource("Etalab API Géo point-to-commune", communeUrl), stormSource("Etalab/INSEE department identity", FRANCE_DEPARTMENTS), stormSource("Météo-France warnings via EUMETNET – MeteoAlarm", FRANCE_FEED, feed.snapshot_at));
      for (const candidate of feed.candidates) sources.push(stormSource("Météo-France original CAP", candidate.url, candidate.sent));
      limitations.push("Météo-France department-level warnings, not pinpoint impact predictions. French and issuer-supplied English messages are retained unchanged in original_cap_xml; issued upcoming warnings retain their future effective/onset time. MeteoAlarm snapshots are cached for at most 120 seconds subject to origin expiry. HTTP Date/Age validate transport freshness; Atom updated is the last content change, not a retrieval clock. Unsupported area semantics and any incomplete CAP lookup make the warning check unavailable.", FRANCE_DISCLAIMER);
    } catch (err) {
      franceStatus = alertStatus = "unavailable";
      limitations.push(`Météo-France official warning check unavailable: ${String(err).slice(0, 120)}`);
    }
   } else if (hkoRegion(g)) {
    try {
      const current = await stormFetch(HKO_SUMMARY, executionCtx);
      const detail = await stormFetch(HKO_INFO, executionCtx);
      hkoSnapshot = hkoWarnings(current, detail, g, now);
      alerts = hkoSnapshot.alerts;
      hkoStatus = alertStatus = "available";
      sources.push(stormSource("Hong Kong Observatory current warning summary", HKO_SUMMARY), stormSource("Hong Kong Observatory original warning information", HKO_INFO));
      limitations.push(hkoSnapshot.scope);
    } catch (err) {
      hkoStatus = alertStatus = "unavailable";
      limitations.push(`Hong Kong Observatory warnings unavailable: ${String(err).slice(0, 120)}`);
    }
   } else if (!ukRegion(g) && !ecccRegion(g) && !swedenRegion(g) && !icelandRegion(g)) limitations.push("Official local warning feeds are not integrated for this location; the global forecast is not an official warning check.");
  if (ukRegion(g)) {
    try {
      const feed = ukFeed(await stormFetch(UK_FEED, executionCtx), g, now, to, stormGeometryContains);
      const resolved = [];
      for (const candidate of feed.candidates) {
        resolved.push(ukCap(await stormFetch(candidate.url, executionCtx), candidate, g, now, to, stormGeometryContains));
      }
      alerts.push(...resolved);
      ukStatus = "available";
      alertStatus = g.country === "United Kingdom" || alerts.length ? "available" : "coverage_unresolved";
      ukSnapshot = { snapshot_at: feed.snapshot_at, entries: feed.entries, candidates: feed.candidates.length, redistribution_url: "https://meteoalarm.org/en/live/", disclaimer: FRANCE_DISCLAIMER };
      sources.push(stormSource("UK Met Office warnings via EUMETNET – MeteoAlarm", UK_FEED, feed.snapshot_at));
      for (const candidate of feed.candidates) sources.push(stormSource("UK Met Office original CAP", candidate.url, candidate.sent));
      limitations.push("UK Met Office weather warnings use exact CAP polygon and validity matching. Region names do not establish point containment. Issued upcoming messages retain their onset; message expiry is not an independently forecast event end. Unmatched coordinates do not establish UK jurisdiction. Original issuer text is retained unchanged. MeteoAlarm HTTP snapshots are limited to 120 seconds subject to origin expiry.", FRANCE_DISCLAIMER);
    } catch (err) {
      ukStatus = alertStatus = "unavailable";
      limitations.push(`UK Met Office official warnings unavailable: ${String(err).slice(0, 120)}`);
    }
  }
   // Independent lookup: MET's broad coordinate envelope overlaps Sweden.
   if (swedenRegion(g)) {
     try {
       const result = await swedenWarnings({ g, now, to, contains: stormGeometryContains,
         read: u => stormFetch(u, executionCtx), invalidate: async u => {
           STORM_SOURCES.delete(u);
           if (typeof caches !== "undefined") {
             try { await caches.default.delete(new Request(`https://telegraph-sky.margyn.workers.dev/__storm-source-v4?url=${encodeURIComponent(u)}`)); } catch (_) { /* Optional cache; no invented evidence on failure. */ }
           }
         } });
       const { feed, alerts: resolved } = result;
       alerts.push(...resolved);
       swedenStatus = g.country === "Sweden" || resolved.length ? "available" : "coverage_unresolved";
       if (swedenStatus === "available" || alertStatus !== "available") alertStatus = swedenStatus;
       swedenSnapshot = { snapshot_at: feed.snapshot_at, entries: feed.entries, candidates: feed.candidates.length, delivery: result.delivery || "canonical_feed", redistribution_url: "https://meteoalarm.org/en/live/", disclaimer: FRANCE_DISCLAIMER };
       sources.push(stormSource("SMHI official warnings via EUMETNET – MeteoAlarm", SWEDEN_FEED, feed.snapshot_at));
       for (const candidate of feed.candidates) sources.push(stormSource("SMHI original CAP", candidate.url, candidate.sent));
       limitations.push("SMHI warnings retain original CAP text, polygons, issuer severity, certainty and issued-upcoming validity. Exact point and UTC interval matching, not certain site impacts. Message expiry is not an independently specified event end. Unmatched country-free coordinates leave Swedish jurisdiction unresolved. Current MeteoAlarm transport is validated and cached for at most 120 seconds subject to original expiry; incomplete CAP retrieval makes this warning check unavailable.", FRANCE_DISCLAIMER);
     } catch (err) {
       swedenStatus = "unavailable";
       if (alertStatus !== "available") alertStatus = "unavailable";
       limitations.push(`SMHI official warnings unavailable: ${String(err).slice(0, 120)}`);
     }
   }
   // Independent lookup: MET's broad coordinate envelope overlaps Iceland.
   if (icelandRegion(g)) {
     try {
       const result = await icelandWarnings({ g, now, to, contains: stormGeometryContains,
         read: u => stormFetch(u, executionCtx), invalidate: async u => {
           STORM_SOURCES.delete(u);
           if (typeof caches !== "undefined") {
             try { await caches.default.delete(new Request(`https://telegraph-sky.margyn.workers.dev/__storm-source-v4?url=${encodeURIComponent(u)}`)); } catch (_) { /* Optional cache; fail closed if original feed still references withdrawn CAP. */ }
           }
         } });
       const { feed, alerts: resolved } = result;
       alerts.push(...resolved);
       icelandStatus = g.country === "Iceland" || resolved.length ? "available" : "coverage_unresolved";
       if (icelandStatus === "available" || alertStatus !== "available") alertStatus = icelandStatus;
       icelandSnapshot = { snapshot_at: feed.snapshot_at, entries: feed.entries, candidates: feed.candidates.length, delivery: result.delivery || "canonical_feed", redistribution_url: "https://meteoalarm.org/en/live/", disclaimer: FRANCE_DISCLAIMER };
       sources.push(stormSource("Icelandic Meteorological Office warnings via EUMETNET – MeteoAlarm", ICELAND_FEED, feed.snapshot_at));
       for (const candidate of feed.candidates) sources.push(stormSource("IMO original CAP", candidate.url, candidate.sent));
       limitations.push("IMO meteorological warnings retain exact original CAP polygons, text, responseType, issuer severity and uncertainty. Issued-upcoming onset remains in the future; point/UTC matching does not establish impacts at every site. Message expiry is not an independently specified event end. Geocode-only feed entries require an exact-identity polygon counterpart. Unmatched country-free coordinates do not establish Icelandic jurisdiction. MeteoAlarm transport is validated and cached for at most 120 seconds subject to original expiry; any incomplete CAP lookup makes this warning check unavailable.", FRANCE_DISCLAIMER);
     } catch (err) {
       icelandStatus = "unavailable";
       if (alertStatus !== "available") alertStatus = "unavailable";
       limitations.push(`IMO official warnings unavailable: ${String(err).slice(0, 120)}`);
     }
   }
   // Country-free coordinates can overlap the NWS lookup envelope and Canada.
   // Check ECCC independently: a failed NWS lookup must not suppress its polygons.
   if (ecccRegion(g)) {
     const url = ecccUrl(g);
     try {
       ecccSnapshot = ecccWarnings(await stormFetch(url, executionCtx), g, now, to, url, stormGeometryValid, stormGeometryContains);
       alerts.push(...ecccSnapshot.alerts);
       ecccStatus = g.country === "Canada" || ecccSnapshot.alerts.length ? "available" : "coverage_unresolved";
       if (ecccStatus === "available" || alertStatus !== "available") alertStatus = ecccStatus;
       sources.push(stormSource("ECCC GeoMet current weather alerts", url, ecccSnapshot.snapshot_at));
        limitations.push(ecccSnapshot.scope, "ECCC CAP severity is not supplied by this GeoMet response; colour/type are not converted into an invented severity or probability. Explicit issuer gust forecasts can contribute the existing numerical gust screening thresholds independently of CAP severity. Full original bilingual content and issuer properties remain in official_alerts.");
     } catch (err) {
       ecccStatus = "unavailable";
       if (alertStatus !== "available") alertStatus = "unavailable";
       limitations.push(`ECCC official weather alerts unavailable: ${String(err).slice(0, 120)}`);
     }
   }
   try {
     const gfsUrl = gfsNativeUrl(g, now, hours);
    const native = gfsNative(await stormFetch(gfsUrl, executionCtx), g, now, to, gfsUrl);
    gfsGust = native.gust;
    const gfsRainWindow = rainWindowEvidence(native.precipitation_periods, now, to, gfsUrl);
    if (gfsRainWindow) rainWindows.push(gfsRainWindow);
    const precipitation = { ...stormSum(native.precipitation_periods, "precip", now, to), source_url: gfsUrl };
    gfsRain = { precipitation, max24: stormMax24(native.precipitation_periods, "precip", now, to),
      source_url: gfsUrl, grid_latitude: native.grid_latitude, grid_longitude: native.grid_longitude,
      forecast_reference_times: native.forecast_reference_times,
      precipitation_periods: native.precipitation_periods.map(p => ({ start: new Date(p.start).toISOString(),
        end: new Date(p.end).toISOString(), precipitation_mm: p.precip, forecast_reference_time: p.forecast_reference_time })),
      excluded_nested_or_other_duration_intervals: native.excluded_nested_or_other_duration_intervals,
      missing_six_hour_intervals: native.missing_six_hour_intervals, method: native.rainfall_method };
    if (!precip.complete && (precipitation.complete || precipitation.coverage_hours > precip.coverage_hours)) {
      precip = precipitation; max24 = gfsRain.max24;
    }
    gfsStatus = "available";
    sources.push({ ...stormSource("NOAA/NCEP GFS gust and precipitation via NSF Unidata", gfsUrl),
      forecast_reference_times: [...new Set([...native.forecast_reference_times, ...native.gust.forecast_reference_times])],
      issue_time_scope: "Source-native forecast reference clocks, not response retrieval or observation times; multiple model cycles remain distinct." });
    limitations.push("GFS rainfall uses only source-native non-overlapping six-hour accumulation bounds; nested cumulative intervals are excluded. Boundary allocation is a time-proportional forecast estimate. MET and GFS issue times, grids and rainfall predictions can differ materially; both are retained, never averaged into a consensus. A lower GFS forecast cannot erase a higher MET hazard grade.");
    // Discrete samples cannot fill a complete interval. They can supply a true
    // available maximum when no interval-based gust forecast is present.
    if (gust.value === null && gfsGust.value !== null) gust = gfsGust;
    limitations.push(`GFS surface gusts are ${gfsGust.sampling_hours}-hourly nearest-grid forecast samples, not observations or guaranteed intervening peaks; ${gfsGust.sample_count} samples lie in this window.`);
  } catch (err) {
    limitations.push(`GFS source-native rainfall/gust delivery unavailable: ${String(err).slice(0, 120)}`);
    // Retain the previous valid gust delivery if the native rainfall transport fails.
    // No rainfall value is reconstructed from gusts or unavailable bounds.
    try {
      const fallbackUrl = stormGfsUrl(g, now, hours);
      gfsGust = stormGfsSamples(await stormFetch(fallbackUrl, executionCtx), g, now, to, fallbackUrl);
      gfsStatus = "available";
      sources.push(stormSource("NOAA/NCEP GFS gust forecast via NSF Unidata", fallbackUrl));
      if (gust.value === null && gfsGust.value !== null) gust = gfsGust;
    } catch (fallback) { limitations.push(`GFS gust fallback unavailable: ${String(fallback).slice(0, 120)}`); }
  }
  // NWS interval peaks and actual NDFD timestamped samples are distinct products.
  // Preserve the denser first-party sample series alongside GFS even when NWS
  // interval coverage is complete; short windows can contain no GFS sample.
  // This also keeps already-published NDFD evidence when grid delivery recovers.
  if (us && !ndfdEvidence) {
    const ndfdUrl = stormNdfdUrl(g);
    try {
      const result = stormNdfd(await stormFetch(ndfdUrl, executionCtx), g, now, to, ndfdUrl);
      const np = { ...stormSum(result.precipitation_periods, "precip", now, to), source_url: ndfdUrl };
      ndfdEvidence = { ...result, precipitation: np, max24: stormMax24(result.precipitation_periods, "precip", now, to) };
      const ndfdRainWindow = rainWindowEvidence(result.precipitation_periods, now, to, ndfdUrl);
      if (ndfdRainWindow) rainWindows.push(ndfdRainWindow);
      ndfdStatus = "available";
      sources.push({ ...stormSource("NOAA/NWS NDFD storm forecast", ndfdUrl), generated_at: result.generated_at });
      // Interval-based canonical selections remain untouched. The NDFD samples
      // contribute only their own timestamped values and known hazard evidence.
      limitations.push("NDFD supplies a separate timestamped gust/wind sample series alongside complete NWS intervals and GFS samples. Full-window NWS interval peaks remain unchanged; a sample time is not an observed event or an exact interval-peak time. NDFD is another official NWS delivery, not an independent model.");
    } catch (err) {
      ndfdStatus = "unavailable";
      limitations.push(`NDFD timestamped sample delivery unavailable: ${String(err).slice(0, 120)}`);
    }
  }
  if (![metWind, metGust, metPrecip, ...(nwsEvidence ? [nwsEvidence.wind, nwsEvidence.gust, nwsEvidence.precipitation] : []), ...(ndfdEvidence ? [ndfdEvidence.wind, ndfdEvidence.gust, ndfdEvidence.precipitation] : []), gfsGust, gfsRain && gfsRain.precipitation].some((x) => x && Number.isFinite(x.value)) && !alerts.length) throw new Error("no available forecast or applicable official warning evidence");
  if (!gust.complete) limitations.push(gust.sample_count ? "The sampled gust maximum is available separately; a full-window gust maximum remains unknown." : `Gust forecasts cover ${r1(gust.coverage_hours)} of ${hours} hours; sustained winds are not substituted for gusts.`);
  if (!precip.complete) limitations.push(`Precipitation forecasts cover ${r1(precip.coverage_hours)} of ${hours} hours; missing periods are not zero rainfall.`);
  if (!wind.complete) limitations.push(wind.sample_count ? `The selected wind forecast has ${wind.sample_count} source timestamp samples in the window, not continuous interval coverage. The available sampled maximum is not a full-window bound.` : `Wind forecasts cover ${r1(wind.coverage_hours)} of ${hours} hours.`);
  const metThunderEvidence = stormMetThunder(data, now, to, metUrl);
  const metThunder = metThunderEvidence.length > 0;
  const thunder = metThunder || nwsThunder.length > 0;
  const factors = [];
  const add = (name, value, moderate, high, severe, sourceUrl, evidence) => {
    // Retain sourced below-threshold assessments as well as breaches. An empty
    // breach list otherwise loses the evidence behind a LOW screening result.
    if (Number.isFinite(value)) factors.push({ hazard: name, value, grade: value >= severe ? 3 : value >= high ? 2 : value >= moderate ? 1 : 0,
      screening_threshold: moderate, threshold_breached: value >= moderate,
      source_url: sourceUrl, ...(evidence ? { complete: evidence.complete, coverage_hours: evidence.coverage_hours,
        ...(evidence.source_period ? { source_period: evidence.source_period } : {}),
        ...(evidence.sample_valid_at ? { sample_valid_at: evidence.sample_valid_at } : {}) } : {}) });
  };
  // Canonical numeric fields select a provider, but hazard screening retains every
  // fetched provider's evidence. A lower independent forecast cannot erase a breach.
  add("wind_gust_kmh", metGust.value, 60, 90, 120, metUrl, metGust);
  add("sustained_wind_kmh", metWind.value, 40, 60, 90, metUrl, metWind);
  add("max_24h_precipitation_mm", metMax24, 20, 40, 80, metUrl, metPrecip);
  if (nwsEvidence) {
    add("wind_gust_kmh", nwsEvidence.gust.value, 60, 90, 120, nwsEvidence.source_url, nwsEvidence.gust);
    add("sustained_wind_kmh", nwsEvidence.wind.value, 40, 60, 90, nwsEvidence.source_url, nwsEvidence.wind);
    add("max_24h_precipitation_mm", nwsEvidence.max24, 20, 40, 80, nwsEvidence.source_url, nwsEvidence.precipitation);
  }
  if (ndfdEvidence) {
    add("wind_gust_kmh", ndfdEvidence.gust.value, 60, 90, 120, ndfdEvidence.source_url, ndfdEvidence.gust);
    add("sustained_wind_kmh", ndfdEvidence.wind.value, 40, 60, 90, ndfdEvidence.source_url, ndfdEvidence.wind);
    add("max_24h_precipitation_mm", ndfdEvidence.max24, 20, 40, 80, ndfdEvidence.source_url, ndfdEvidence.precipitation);
  }
  if (gfsGust) add("wind_gust_kmh", gfsGust.value, 60, 90, 120, gfsGust.source_url, gfsGust);
  if (gfsRain) add("max_24h_precipitation_mm", gfsRain.max24, 20, 40, 80, gfsRain.source_url, gfsRain.precipitation);
  add("snowfall_mm", snow && snow.value, 30, 60, 100, nwsEvidence && nwsEvidence.source_url, snow);
  if (metThunder) factors.push({ hazard: "forecast_thunder", grade: 1, source_url: metUrl,
    source_period: metThunderEvidence[0].source_period, source_block: metThunderEvidence[0].source_block });
  if (nwsThunder.length) factors.push({ hazard: "forecast_thunder", grade: 1, source_url: nwsEvidence.source_url,
    source_period: nwsThunder[0].source_period, qualifier: nwsThunder[0].condition.coverage });
  const grades = { Minor: 0, Moderate: 1, Severe: 2, Extreme: 3, Unknown: 0 };
   for (const a of alerts) {
     // Retain an explicit issuer forecast as well as numerical model forecasts.
     // The ECCC parser supplies this only from its exact expected-gust sentence;
     // this is not a colour/impact-to-CAP conversion or full-window gust bound.
     if (a.source === "Environment and Climate Change Canada" && a.expected_gust_forecast) {
       add("wind_gust_kmh", a.expected_gust_forecast.value_kmh, 60, 90, 120, a.source_url,
         { complete:false, coverage_hours:0, source_period:{ start:a.onset, end:a.ends,
           overlap_start:a.overlap_start, overlap_end:a.overlap_end } });
       factors[factors.length - 1].issuer_sentence = a.expected_gust_forecast.issuer_sentence;
       factors[factors.length - 1].timing_scope = "Expected gust within the issuer event interval; overlap does not pinpoint occurrence. Not continuous coverage or a full-window maximum.";
     }
     // A 2-D match cannot establish that an altitude-restricted DWD warning
     // applies to the user's site. Retain it prominently but do not raise the
     // screening grade on an unresolved vertical applicability condition.
     const conditional = a.source === "DWD" && (Number.isFinite(a.altitude_ft) || Number.isFinite(a.ceiling_ft));
     factors.push({ hazard: a.event, grade: conditional ? 0 : grades[a.severity] || 0, source_url: a.source_url,
       ...(conditional ? { issuer_severity: a.severity, screening_grade_applied: false,
         applicability: "Source polygon and validity match; altitude applicability unresolved." } : {}) });
   }
   for (const f of factors) {
     if (f.hazard !== "max_24h_precipitation_mm") continue;
     const ev = rainWindows.find(w => w.source_url === f.source_url);
     if (!ev || ev.value !== f.value) continue;
     f.source_period = ev.source_period;
     f.peak_window_duration_hours = ev.duration_hours;
     f.peak_window_coverage_hours = ev.coverage_hours;
     f.peak_window_complete = ev.complete;
     f.timing_scope = "Forecast interval integration window, not an exact storm occurrence time.";
     f.applied_screening_threshold = f.grade > 0 ? [20,40,80][f.grade-1] : null;
     f.screening_grade_name = ["LOW","MODERATE","HIGH","SEVERE"][f.grade];
   }
   const grade = Math.max(0, ...factors.map((f) => f.grade));
  const riskLevel = ["LOW", "MODERATE", "HIGH", "SEVERE"][grade], riskScore = [0.1, 0.4, 0.7, 0.95][grade];
  const window = `${new Date(now).toISOString()} to ${new Date(to).toISOString()} (${hours} hours, UTC)`;
  const thresholdResults = stormThresholdResults(stormThresholdRequests(raw), {
    wind, gust, metWind, metGust, nwsEvidence, ndfdEvidence, gfsGust, alerts, now, to
  });
  const thresholdResult = thresholdResults[0] || null;
  const dominant = [...new Set(factors.filter((f) => f.grade === grade && grade > 0).map((f) => f.hazard.replace(/_/g, " ")))];
  let summary = `${g.name}: ${riskLevel} weather-disruption screening (${riskScore}, severity index, not probability), next ${hours} ${hours === 1 ? "hour" : "hours"}; UTC ${new Date(now).toISOString()} to ${new Date(to).toISOString()}.`;
  // Prioritize applicable issuer text before secondary forecast diagnostics.
  // Exact excerpts retain the source wording; complete text stays in official_alerts.
  if (alerts.length) {
    const ordered = [...alerts].sort((a, b) => (grades[b.severity] || 0) - (grades[a.severity] || 0));
    summary += ` Official alerts (${alerts.length}): ` + ordered.slice(0, 2).map((a) => {
      const text = String(a.instruction || a.description || "");
      const excerpt = text.slice(0, 220);
      return `${a.source} ${a.event}, issuer severity ${a.severity}, ${a.onset} to ${a.ends}${a.expires ? `; message expires ${a.expires}` : ""}${a.source === "DWD" ? "; polygon/time match, issuer altitude bounds retained" : ""}${excerpt ? `; issuer text: "${excerpt}"${text.length > excerpt.length ? " [excerpt]" : ""}` : ""}`;
    }).join(" | ") + (alerts.length > 2 ? "; additional alerts in official_alerts." : ".");
  } else summary += alertStatus === "available" ? " No applicable official alerts in the retrieved issuer snapshot." : " Local official warning check unavailable or unsupported.";
  const gustAt = gust.sample_valid_at || gust.source_period && `${gust.source_period.start} to ${gust.source_period.end}`;
  const gustIssuer = ndfdEvidence && gust.source_url === ndfdEvidence.source_url ? "NOAA/NWS NDFD" : gust.source_url && new URL(gust.source_url).origin === NWS ? "NWS" : gust.source_url && new URL(gust.source_url).hostname === "api.met.no" ? "MET" : "GFS";
  summary += gust.value === null ? " Gust forecast unavailable." : ` Available ${gustIssuer} gust ${gust.value} km/h${gust.sample_count ? `, maximum of ${gust.sample_count} in-window samples` : " forecast-period peak"}${gustAt ? ` at ${gustAt}` : ""}; ${gust.complete ? "source intervals cover the requested window" : "full-window maximum unknown"}.`;
  const windAt = wind.sample_valid_at || wind.source_period && `${wind.source_period.start} to ${wind.source_period.end}`;
  summary += ` Wind ${wind.value === null ? "unknown" : `${wind.value} km/h${wind.complete ? " forecast-period peak" : " sampled/partial peak"}${windAt ? ` at ${windAt}` : ""}`}; precipitation ${precip.complete ? `${precip.value} mm (time-allocated forecast)` : precip.value === null ? "unavailable" : `${precip.value} mm over ${r1(precip.coverage_hours)} covered hours; full-window total unknown`}.`;
  summary += thunder ? " Thunder indicated in an overlapping source forecast period." : " Thunder not indicated in available forecast conditions; not proof of absence.";
  summary += dominant.length ? ` Screening drivers: ${dominant.join(", ")}.` : " No screening threshold breach in available evidence; missing data do not confirm safety.";
   for (const result of thresholdResults) summary += ` Requested ${result.metric} ${result.operator}${result.value} ${result.unit}: ${result.exceeded === null ? "unknown" : result.exceeded ? "source comparison met" : "comparison not met in selected full-window forecast"}.`;
  if (metThunder) summary += " MET thunder is indicated in an overlapping issued interval, not localized to its overlap.";
  if (comparison) summary += " Independent MET/NWS differences are retained, not averaged.";
  summary += " Source timestamps, sample maxima, full issuer text and coverage are in structured fields.";
  const samplePeak = (values) => values.filter((x) => x && Number.isFinite(x.value) && x.sample_valid_at)
    .reduce((best, x) => !best || x.value > best.value ? x : best, null);
  const gustSample = samplePeak([metGust, ndfdEvidence && ndfdEvidence.gust, gfsGust]);
  const windSample = samplePeak([metWind, ndfdEvidence && ndfdEvidence.wind]);
  const sampleTiming = "Sample timestamps belong only to the accompanying sampled forecast/value. Canonical selected wind/gust values and source periods remain in coverage; an interval maximum has no exact sample or occurrence time. Different forecast products are not observations or a consensus.";
  const answer = {
    summary, intent: "STORM_ALERT_GENERAL", location: g.name, risk_score: riskScore, risk_level: riskLevel,
    peak_gust_kmh: gust.complete ? gust.value : null, precipitation_mm: precip.complete ? precip.value : null,
    window, window_hours: hours, window_start: new Date(now).toISOString(), window_end: new Date(to).toISOString(),
    country: g.country, latitude: g.lat, longitude: g.lon, wikidata_id: g.qid,
    requested_location: place, coordinate_sources: g.coordinate_sources || [],
    available_peak_gust_valid_at: gustSample ? gustSample.sample_valid_at : null,
    available_peak_gust_sample_kmh: gustSample ? gustSample.value : null,
    available_peak_gust_sample_forecast: gustSample,
    peak_wind_sample_valid_at: windSample ? windSample.sample_valid_at : null,
    peak_wind_sample_kmh: windSample ? windSample.value : null, peak_wind_sample_forecast: windSample,
    sample_timing_scope: sampleTiming,
    peak_wind_kmh: wind.value, peak_wind_source_period: wind.source_period, available_peak_gust_kmh: gust.value, peak_gust_source_period: gust.source_period,
    available_precipitation_mm: precip.value, max_24h_precipitation_mm: max24,
    total_precipitation_mm: precip.complete ? precip.value : null, total_precip_mm: precip.complete ? precip.value : null,
    total_snowfall_cm: snow && snow.complete && snow.value !== null ? r1(snow.value / 10) : null,
    thunderstorms: thunder ? true : null, thunder_status: thunder ? "indicated" : "not_indicated_in_available_forecast_conditions",
    nws_thunder_evidence: nwsThunder, met_thunder_evidence: metThunderEvidence,
    // A satisfied upper peak bound is not a threshold breach. Keep the legacy
    // field's hazard polarity, while threshold_result answers the comparison.
    breach: thresholdResult ? thresholdResult.exceeded === null ? null :
      ["<", "<="].includes(thresholdResult.operator) ? !thresholdResult.exceeded : thresholdResult.exceeded : grade > 0,
    level: ["none", "advisory", "warning", "warning"][grade],
    official_alerts: alerts, official_alert_status: alertStatus, nws_grid_status: gridStatus, met_forecast_status: metStatus,
    nws_forecast_delivery: nwsDelivery,
    dwd_warning_status: dwdStatus, dwd_warning_snapshot: dwdSnapshot ? { snapshot_at: dwdSnapshot.snapshot_at, candidates: dwdSnapshot.candidates } : null,
    france_warning_status: franceStatus, france_warning_snapshot: franceSnapshot,
    uk_warning_status: ukStatus, uk_warning_snapshot: ukSnapshot,
    eccc_warning_status: ecccStatus, eccc_warning_snapshot: ecccSnapshot ? { snapshot_at:ecccSnapshot.snapshot_at, returned_features:ecccSnapshot.returned_features, terminated_alerts:ecccSnapshot.terminated_alerts, scope:ecccSnapshot.scope } : null,
    hko_warning_status: hkoStatus, hko_warning_snapshot: hkoSnapshot ? { cancelled_or_expired: hkoSnapshot.cancelled_or_expired, scope: hkoSnapshot.scope } : null,
    smhi_warning_status: swedenStatus, smhi_warning_snapshot: swedenSnapshot,
    imo_warning_status: icelandStatus, imo_warning_snapshot: icelandSnapshot,
    gfs_gust_status: gfsStatus, sampled_gust_forecast: gfsGust,
    gfs_precipitation_status: gfsRain ? "available" : "unavailable", gfs_precipitation_forecast: gfsRain,
    precipitation_source_comparison: gfsRain ? { met_available_mm: metPrecip.value,
      met_coverage_hours: metPrecip.coverage_hours, met_max_up_to_24h_mm: metMax24,
      met_model_updated_at: data ? data.properties.meta.updated_at : null,
      gfs_available_mm: gfsRain.precipitation.value, gfs_coverage_hours: gfsRain.precipitation.coverage_hours,
      gfs_max_up_to_24h_mm: gfsRain.max24, gfs_forecast_reference_times: gfsRain.forecast_reference_times,
      gfs_grid_latitude: gfsRain.grid_latitude, gfs_grid_longitude: gfsRain.grid_longitude,
      agreement_verified: false, note: "Independent forecast models, different issue clocks, grids and interval definitions; neither is verified as observed rainfall. Differences are retained, not averaged. The maximum known hazard grade retains each provider's breach." } : null,
    ndfd_storm_status: ndfdStatus, ndfd_storm_forecast: ndfdEvidence,
    gust_source_comparison: gfsGust ? { met_available_peak_kmh: metGust.value,
      nws_available_peak_kmh: nwsEvidence ? nwsEvidence.gust.value : null, ndfd_sampled_peak_kmh: ndfdEvidence ? ndfdEvidence.gust.value : null, gfs_sampled_peak_kmh: gfsGust.value,
      agreement_verified: false, note: "Source forecast values are retained. NDFD is an alternative NWS delivery, not independent of the NWS grid. MET and GFS are separate forecast products. Different grid locations, sampling times and period definitions do not establish exact agreement; no consensus or observation is claimed." } : null,
    official_alert_scope: swedenStatus === "available" ? "SMHI original meteorological CAP warning polygons via MeteoAlarm; exact point/time matching, original issuer uncertainty, not a comprehensive check of every Swedish hazard service" : ecccStatus === "available" ? ecccSnapshot.scope : hkoStatus === "available" ? hkoSnapshot.scope : ukStatus === "available" ? "UK Met Office weather-warning CAP polygons; exact point/time matching, not all UK hazard services or proof of UK jurisdiction at unmatched coordinates" : us ? "NWS point-specific active warnings" : dwdWarningRegion(g) ? "DWD municipality warning polygons; point/time matching, issuer altitude bounds retained" : sources.some((x) => x.url === MET_ALERTS) ? "MET Norway meteorological warning polygons; not a comprehensive check of every national hazard service" : franceStatus === "available" ? "Météo-France department-level warnings via MeteoAlarm; official commune containment and department identity, exact issued validity; no pinpoint impact prediction" : "No available integrated official warning check for this location",
    source_comparison: comparison, coverage: { wind, gust, precipitation: precip }, limitations,
    risk_policy: { name: "SkyWire screening v8", kind: "discrete heuristic severity index, NOT storm probability or an official warning",
      hko_policy: "HKO code/type and original text are not converted into invented CAP severity. Where HKO explicitly states fire risk is Extreme, its exact fire-risk word raises known weather-disruption screening under the existing grade table. This is not storm probability or an HKO-issued storm grade. Unspecified warning duration/expiry stays unknown; territory-level and subregional exposure remains in each bulletin.",
      grade_scores: { LOW: 0.1, MODERATE: 0.4, HIGH: 0.7, SEVERE: 0.95 },
      thresholds: { gust_kmh: [60, 90, 120], sustained_wind_kmh: [40, 60, 90], max_24h_precipitation_mm: [20, 40, 80], snowfall_mm: [30, 60, 100] },
       missing_data: "LOW is a lower-bound screening result, not confirmation of safety; unknown hazards cannot lower a known grade.",
       dwd_altitude_policy: "DWD warnings with issuer altitude bounds are retained as geographically/time-matched advisories; without requested site elevation they do not raise the screening index. Original issuer severity and instructions are not downgraded or rewritten.",
      provider_selection: "Full-window NWS values are preferred for US canonical numeric fields; MET values remain visible. The screening grade is the maximum known hazard grade across all fetched independent forecasts (including discrete GFS and NDFD gust samples; NDFD is an alternative NWS delivery) and applicable official alerts, not an averaged forecast or calibrated probability. GFS precipitation uses only explicit non-overlapping six-hour source bounds and can recover incomplete canonical rainfall coverage; nested cumulative intervals are excluded. Lower independent rainfall cannot erase a known higher hazard grade. MET instant sustained wind, MET timestamped gust values and GFS gust samples do not fill missing interval coverage. MET JSON does not supply gust period bounds; its precipitation intervals are not gust validity intervals. MET thunder evidence uses each full issued interval; an overlapping interval is not a localized event time.",
      precipitation_method: "Non-overlapping source intervals; boundary fractions are time-proportional estimates, not observed hourly rainfall." },
      risk_factors: factors, threshold_result: thresholdResult,
      ...(thresholdResults.length ? { threshold_results: thresholdResults } : {}),
     precipitation_peak_windows: rainWindows,
    source: sources.map((x) => x.name).join(", "), sources,
    attribution: [CREDIT_MET, CREDIT_WD].concat(us ? [CREDIT_NWS] : []).concat(dwdStatus === "available" ? [DWD_WARNING_CREDIT] : []).concat(franceStatus === "available" ? [FRANCE_CREDIT] : []).concat(ukStatus === "available" ? [UK_CREDIT] : []).concat(ecccSnapshot ? [ECCC_CREDIT] : []).concat(hkoStatus === "available" ? [HKO_CREDIT] : []).concat(swedenSnapshot ? [SWEDEN_CREDIT] : []).concat(gfsGust ? [CREDIT_GFS] : []).join(" "),
    model_updated_at: data ? data.properties.meta.updated_at : null, as_of: new Date(now).toISOString()
  };
  if (icelandStatus === "available") answer.official_alert_scope = "Icelandic Meteorological Office original meteorological CAP polygons via MeteoAlarm; exact point/time matching with issuer uncertainty retained, not every Icelandic hazard service or certain impacts at every site";
  if (icelandSnapshot) answer.attribution += " " + ICELAND_CREDIT;
  answer.summary = stormSummary(answer);
  if (nwsDelivery && [nwsDelivery.point, nwsDelivery.grid].some(d => d.mode === "recent_snapshot_after_delivery_failure")) {
    answer.summary += ` NWS delivery revalidation failed; the retained forecast was retrieved at ${nwsDelivery.grid.retrieved_at}${nwsDelivery.grid.source_updated_at ? ` and issued/updated at ${nwsDelivery.grid.source_updated_at}` : ""}. It is less than one hour since retrieval; the latest forecast is not confirmed. Official warning retrieval is separate.`;
  }
  return canonicalStormFields(answer);
}
__name(stormAlert, "stormAlert");
function verifyForecastClaim(raw, fc) {
  const s = String(raw || "").toLowerCase().replace(/[’‘]/g, "'");
  const days = fc.forecast || [];
  if (!days.length) return null;
  const hiMax = Math.max(...days.map((d) => d.high_c));
  const loMin = Math.min(...days.map((d) => d.low_c));
  // An absent published probability is unknown, never a measured 0%. Keep
  // an explicitly reported zero distinct from a completely missing series.
  const probabilities = days.map((d) => d.precipitation_probability_percent).filter((p) => typeof p === "number" && Number.isFinite(p));
  const popMax = probabilities.length ? Math.max(...probabilities) : null;
  const probabilityNote = popMax === null ? "precipitation probability unavailable in the returned forecast" : `peak reported precipitation chance ${popMax}%`;
  const precipAny = days.some((d) => (d.precipitation_mm ?? 0) >= 0.5) || popMax >= 40;
  const snowAny = days.some((d) => /snow|sleet/.test(d.condition || ""));
  // Consume the whole signed/decimal literal and its explicit temperature unit.
  // In particular, 100°F must never become trailing 00 interpreted as 0°C.
  const tm = s.match(/(hit|reach|reaches|above|over|exceed(?:ing|s)?|up to|as high as|below|under|as low as|down to|highs? of|lows? of|around|about)?\s*(?<![\w.+\-])([+-]?\d{1,3}(?:\.\d+)?)(?![\d.])\s*(?:°\s*(celsius|fahrenheit|c\b|f\b)?|deg(?:rees?)?\s*(celsius|fahrenheit|c\b|f\b)?|celsius\b|fahrenheit\b|c\b|f\b)/);
  if (tm) {
    const cmp = tm[1] || "";
    const input = Number(tm[2]);
    const fahrenheit = /(?:fahrenheit|f)\s*$/.test(tm[0]);
    const val = fahrenheit ? (input - 32) * 5 / 9 : input;
    const threshold = fahrenheit ? `${input}°F (${r1(val)}°C)` : `${input}°C`;
    let ok;
    let how;
    if (/below|under|as low as|down to|low/.test(cmp)) {
      ok = loMin <= val;
      how = `below ${threshold}`;
    } else if (/around|about/.test(cmp)) {
      ok = Math.abs(hiMax - val) <= 1.5;
      how = `around ${threshold}`;
    } else {
      ok = hiMax >= val;
      how = `${threshold} or higher`;
    }
    return {
      verdict: ok ? "Correct" : "Incorrect",
      reason: `the forecast ${ok ? "supports" : "does not support"} ${how}: the high over the window is ${degC(hiMax)} and the low is ${degC(loMin)}`
    };
  }
  if (/\bno rain\b|\bdry\b|\bstay dry\b|\bwon'?t rain\b/.test(s)) {
    return {
      verdict: precipAny ? "Incorrect" : "Correct",
      reason: `the forecast ${precipAny ? "indicates precipitation, so a dry claim is not supported" : "shows little or no rain, so a dry claim is supported"} (${probabilityNote})`
    };
  }
  if (/\brain|raining|wet|showers?|precip/.test(s)) {
    return {
      verdict: precipAny ? "Correct" : "Incorrect",
      reason: `the forecast ${precipAny ? "indicates precipitation" : "shows little or no rain"} (${probabilityNote})`
    };
  }
  if (/\bsnow|snowing|snowfall|blizzard\b/.test(s)) {
    // Evaluate the polarity of the snow claim; the word "snow" alone does not
    // mean the caller asserts that snow will occur. Keep another clause's
    // negation (e.g. "not rain but snow") out of this decision.
    const negated = /\bno\s+(?:snow(?:fall)?|blizzards?)\b|\b(?:not|won't|doesn't|isn't|aren't)\s+(?:be\s+)?snow(?:ing)?\b|\bsnow(?:fall)?\s+(?:(?:is|will be)\s+)?not\s+expected\b/.test(s);
    const conditionsKnown = days.every(d => typeof d.condition === "string" && d.condition.trim());
    if (!snowAny && !conditionsKnown) return {
      verdict: "Partially correct",
      reason: "snow conditions are unavailable for part of the forecast window, so this snow claim cannot be fully checked"
    };
    const ok = negated ? !snowAny : snowAny;
    return {
      verdict: ok ? "Correct" : "Incorrect",
      reason: negated
        ? `the available forecast ${snowAny ? "includes wintry precipitation, so the no-snow claim is not supported" : "does not show snow, so the no-snow claim is supported"} over the window; this checks the forecast, not an observed outcome`
        : `the forecast ${snowAny ? "does include wintry precipitation" : "does not show snow"} over the window`
    };
  }
  return null;
}
__name(verifyForecastClaim, "verifyForecastClaim");
async function forecastVerify(place, raw, opts = {}) {
  const date = resolveDate(opts.date, raw);
  if (date) return recordedPresentation(await historicalWeather(place, date,
    p => stormPlace(p, undefined, false, { timeoutMs: 2500, tries: 1 })));
  if (!/\btoday\b|\btomorrow\b|\bnext\b|\bforecast\b|\bweekend\b|\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(String(raw)) && opts.days === undefined && opts.hours === undefined) {
    throw new Error('historical verification requires a past date; legacy forecast claims require an explicit forecast window');
  }
  const fc = await forecast(place, raw, opts);
  const claim = verifyForecastClaim(raw, fc);
  const verdict = claim ? claim.verdict : "Reported";
  const summary = claim ? `${claim.verdict}. ${claim.reason[0].toUpperCase()}${claim.reason.slice(1)}. ${fc.summary}` : fc.summary;
  return { ...fc, intent: "WEATHER_FORECAST_VERIFY", verdict, summary };
}
__name(forecastVerify, "forecastVerify");
var jsonResponse = /* @__PURE__ */ __name((body, status = 200, ttl = 0, compact = false) => new Response(JSON.stringify(body, null, compact ? undefined : 1), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": ttl ? `public, max-age=${ttl}` : "no-store",
    "access-control-allow-origin": "*"
  }
}), "jsonResponse");
var MEMO = /* @__PURE__ */ new Map();
var MEMO_TTL_MS = 1e4;
var RECENT = [];
var HISTORICAL_ANSWERS = new Map();
async function historicalAnswer(key, date, run) {
  const now = Date.now();
  const currentSourceScope = (body) => !String(body?.source || "").startsWith("Hong Kong Observatory") || body.licence_scope === "data_gov_hk_open_data_only";
  const hit = HISTORICAL_ANSWERS.get(key);
  if (hit && now < hit.until && currentSourceScope(hit.body)) return hit.body;
  const cache = typeof caches !== "undefined" ? caches.default : null;
    // Existing entries are complete, checked observations with absolute expiry;
    // preserve them. Missing/partial Irish records were never cached here.
    const cacheKey = new Request(`https://telegraph-sky.margyn.workers.dev/__historical-answer-v13-station-check?key=${encodeURIComponent(key)}`);
  const stored = cache ? await cache.match(cacheKey) : null;
  if (stored) {
    const body = await stored.json();
    // Do not extend a cached answer's TTL on cache hits.
    const until = Number(stored.headers.get("x-skywire-until"));
    if (Number.isFinite(until) && now < until && currentSourceScope(body)) {
      if (HISTORICAL_ANSWERS.size >= 256) HISTORICAL_ANSWERS.clear();
      HISTORICAL_ANSWERS.set(key, { body, until });
      return body;
    }
  }
  const body = await run();
  // Cache only complete, successful observations. Conflicts, errors, and
  // partially missing fields are retried; no cached abstention becomes truth.
  if (body.status === "observed" && [body.temp_max_c, body.temp_min_c, body.precipitation_mm].every(Number.isFinite) && /^agrees_/.test(body.cross_check?.status || "")) {
    const ttl = now - Date.parse(`${date}T00:00:00Z`) > 7 * 864e5 ? 900 : 60;
    // A final answer cannot outlive the oldest cited cached source response.
    const sourceExpiry = Object.values(body.source_access || {}).map(v => Date.parse(v.expires_at)).filter(Number.isFinite);
    const until = Math.min(Date.now() + ttl * 1000, ...sourceExpiry);
    if (until <= Date.now()) return body;
    if (HISTORICAL_ANSWERS.size >= 256) HISTORICAL_ANSWERS.clear();
    HISTORICAL_ANSWERS.set(key, { body, until });
    if (cache) {
      try { await cache.put(cacheKey, new Response(JSON.stringify(body), { headers: { "content-type": "application/json", "cache-control": `public, max-age=${Math.max(1, Math.floor((until - Date.now()) / 1000))}`, "x-skywire-until": String(until) } })); } catch (_) { /* Memory cache remains usable. */ }
    }
  }
  return body;
}
async function memoized(key, fn) {
  const hit = MEMO.get(key);
  if (hit && Date.now() - hit.at < MEMO_TTL_MS) return hit.body;
  const body = await fn();
  if (MEMO.size > 200) MEMO.clear();
  MEMO.set(key, { at: Date.now(), body });
  return body;
}
__name(memoized, "memoized");
function readPlace(q) {
  const raw = q.get("question") || q.get("query") || q.get("q") || q.get("location") || q.get("city") || q.get("place") || q.get("lat_lon") || "";
  const structured = q.get("location") || q.get("city") || q.get("place");
  return { raw, place: extractPlace(structured || raw) };
}
__name(readPlace, "readPlace");
var intParam = /* @__PURE__ */ __name((q, name, min, max) => {
  const v = parseInt(q.get(name) || "", 10);
  return Number.isFinite(v) && v >= min && v <= max ? v : void 0;
}, "intParam");
import { TEMPERATURE_STATION_INDEX } from "./temperature-stations.mjs";

// Current-temperature improvement. Build grafts this into the downloaded module.
// GAZETTEER_JSON is generated exclusively from retained Wikidata responses.
var TEMPERATURE_GAZETTEER = new Map(Object.entries({"london": {"name": "London", "country": "United Kingdom", "lat": 51.5072, "lon": -0.1275, "qid": "Q84", "coordinate_source": "https://www.wikidata.org/wiki/Q84"}, "karachi": {"name": "Karachi", "country": "Pakistan", "lat": 24.86, "lon": 67.01, "qid": "Q8660", "coordinate_source": "https://www.wikidata.org/wiki/Q8660"}, "tokyo": {"name": "Tokyo", "country": "Japan", "lat": 35.6894, "lon": 139.6917, "qid": "Q1490", "coordinate_source": "https://www.wikidata.org/wiki/Q1490"}, "toronto": {"name": "Toronto", "country": "Canada", "lat": 43.6703, "lon": -79.3867, "qid": "Q172", "coordinate_source": "https://www.wikidata.org/wiki/Q172"}, "new york city": {"name": "New York City", "country": "United States", "lat": 40.7128, "lon": -74.0061, "qid": "Q60", "coordinate_source": "https://www.wikidata.org/wiki/Q60"}, "new york": {"name": "New York City", "country": "United States", "lat": 40.7128, "lon": -74.0061, "qid": "Q60", "coordinate_source": "https://www.wikidata.org/wiki/Q60"}, "berlin-mitte": {"name": "Berlin-Mitte", "country": "Germany", "lat": 52.5194, "lon": 13.4067, "qid": "Q2013767", "coordinate_source": "https://www.wikidata.org/wiki/Q2013767"}, "lima": {"name": "Lima", "country": "Peru", "lat": -12.06, "lon": -77.0375, "qid": "Q2868", "coordinate_source": "https://www.wikidata.org/wiki/Q2868"}}));
var TEMPERATURE_GEO_CACHE = new Map();
var TEMPERATURE_SOURCE_CACHE = new Map();
var AWC_METAR = "https://aviationweather.gov/api/data/metar";
var CREDIT_AWC = "Nearby station observations from NOAA Aviation Weather Center METAR data (https://aviationweather.gov/). Station identity, distance and observation time are disclosed; the observation is not an on-site measurement at the requested point.";

// Canonical ICAO identifiers are case-insensitive. Lowercase identifiers
// require a catalogued instrument; unknown four-letter place names retain
// their geocoder path. Known city/code collisions still prefer the city pin.
function temperatureBareStation(input) {
  const text = String(input).trim();
  return /^[A-Z][A-Z0-9]{3}$/i.test(text) &&
    (text === text.toUpperCase() || TEMPERATURE_STATION_INDEX.some(s => s[0] === text.toUpperCase()));
}

async function temperatureGeocode(place) {
  const coordinates = temperatureCoordinates(place);
  if (coordinates) {
    return { ...coordinates, name: String(place), asked: String(place), country: null,
      qid: null, from_coordinates: true, coordinate_source: "caller" };
  }
  // Reject malformed coordinate inputs rather than silently searching a number.
  if (/^\s*[+-]?\d+(?:\.\d+)?\s*[,;]\s*[+-]?\d+(?:\.\d+)?\s*$/.test(String(place))) {
    throw new Error("coordinates outside latitude/longitude bounds");
  }
  const stationMatch = String(place).trim().match(/^(?:(?:ICAO|METAR|station)\s*:?\s*)?([A-Z][A-Z0-9]{3})$/i);
  const explicitPrefix = /^(?:ICAO|METAR|station)\s*:?\s*/i.test(String(place).trim());
  const bareCode = temperatureBareStation(place);
  const key = String(place).trim().toLowerCase();
  const pin = TEMPERATURE_GAZETTEER.get(key);
  // Known city names are case-insensitive, including city/ICAO collisions.
  // Explicit ICAO/METAR/station prefixes still select the exact instrument.
  if (pin && !explicitPrefix) return { ...pin, asked: String(place) };
  if (stationMatch && (explicitPrefix || bareCode)) {
    const id = stationMatch[1].toUpperCase();
    const station = TEMPERATURE_STATION_INDEX.find(s => s[0] === id);
    if (station) return { name: id, asked: String(place), country: null, lat: station[1], lon: station[2],
      qid: null, station_id: id, coordinate_source: "https://aviationweather.gov/data/cache/stations.cache.json.gz" };
    if (explicitPrefix) throw new Error(`Unknown catalogued METAR station ${id}`);
  }

  const hit = TEMPERATURE_GEO_CACHE.get(key);
  if (hit && Date.now() < hit.until) return { ...hit.value, asked: String(place) };
  const resolved = await geocode(place);
  if (TEMPERATURE_GEO_CACHE.size >= 256) TEMPERATURE_GEO_CACHE.clear();
  const value = { ...resolved, coordinate_source: `https://www.wikidata.org/wiki/${resolved.qid}` };
  TEMPERATURE_GEO_CACHE.set(key, { value, until: Date.now() + 86400000 });
  return value;
}

function stationDistanceKm(lat1, lon1, lat2, lon2) {
  const rad = Math.PI / 180;
  const a = Math.sin((lat2 - lat1) * rad / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin((lon2 - lon1) * rad / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
}

// Temperature-only public-source cache. Absolute source expiry is authoritative.
var TEMPERATURE_PENDING = new Map();
function temperatureCoordinates(raw) {
  const match = String(raw || "").trim().match(/^([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*[,;]\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))$/);
  if (!match) {
    // The legacy cardinal parser consumes a leading decimal point as padding,
    // turning .5 N into 5 N, and cannot read a leading-decimal longitude.
    // Normalize numeric tokens before that parser; preserve signs/hemispheres.
    const normalized = String(raw || "").replace(/(^|[\s,;/(\[])([+-]?)\.(\d+)/g,
      (_, separator, sign, digits) => `${separator}${sign}0.${digits}`);
    // Explicit positive magnitudes are valid with compass suffixes. The
    // legacy parser accepts a minus but not a plus; strip only a token-leading
    // plus, preserving the magnitude and the N/S/E/W hemisphere. Otherwise a
    // valid coordinate can fall through to unrelated place-search results.
    return parseLatLon(normalized.replace(/(^|[\s,;/(\[])\+(?=\d)/g, "$1"));
  }
  const lat = Number(match[1]), lon = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat: +lat.toFixed(4), lon: +lon.toFixed(4) };
}
function temperatureExpiry(response, kind) {
  const now = Date.now();
  if (kind === "observation" || kind === "observation-recovery") return now + 60000;
  const expires = Date.parse(response.headers.get("expires") || "");
  const maxAge = /(?:^|,)\s*max-age=(\d+)/i.exec(response.headers.get("cache-control") || "");
  const age = Math.max(0, Number(response.headers.get("age")) || 0);
  const relative = maxAge ? now + Math.max(0, Number(maxAge[1]) - age) * 1000 : null;
  // Never extend an explicit expired response by a default TTL.
  const limits = [expires, relative].filter(Number.isFinite);
  return limits.length ? Math.min(...limits) : now + 60000;
}
async function temperatureSource(url, kind) {
  // Observation-first recovery has its own full source budget and cache. A
  // legacy optional 1.5-second timeout must not suppress this required lookup.
  const cacheKey = kind === "observation-recovery" ? `observed-recovery:${url}` : url;
  const hit = TEMPERATURE_SOURCE_CACHE.get(cacheKey);
  if (hit && Date.now() < hit.until) {
    if (hit.error) throw new Error(hit.error);
    return hit.value;
  }
  if (TEMPERATURE_PENDING.has(cacheKey)) return TEMPERATURE_PENDING.get(cacheKey);
  const pending = temperatureSourceUncached(url, kind, hit, cacheKey);
  TEMPERATURE_PENDING.set(cacheKey, pending);
  try { return await pending; } finally { TEMPERATURE_PENDING.delete(cacheKey); }
}
async function temperatureSourceUncached(url, kind, hit, cacheKey = url) {
  // Only full forecast responses use edge caching. Observation ages remain bounded
  // and empty observations are cached for one minute rather than repeatedly polled.
  const cache = kind.startsWith("met") && typeof caches !== "undefined" ? caches.default : null;
  const key = new Request(`https://telegraph-sky.margyn.workers.dev/__temperature-source-v5?url=${encodeURIComponent(url)}`);
  if (cache) {
    try {
      const response = await cache.match(key);
      const until = response && Date.parse(response.headers.get("x-sky-valid-until") || "");
      if (response && Number.isFinite(until) && until > Date.now()) {
        const value = await response.json();
        if (TEMPERATURE_SOURCE_CACHE.size >= 256) TEMPERATURE_SOURCE_CACHE.clear();
        TEMPERATURE_SOURCE_CACHE.set(cacheKey, { value, until,
          lastModified: response.headers.get("last-modified") });
        return value;
      }
    } catch (_) { /* An optional cache failure does not block the public source. */ }
  }
  let last;
  const attempts = kind === "met" ? 2 : 1;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const headers = { "user-agent": UA, accept: "application/json" };
      if (kind.startsWith("met") && hit && hit.lastModified) headers["if-modified-since"] = hit.lastModified;
      // The same fresh station lookup already has a 4.5-second budget on the
      // observed route. A shorter legacy budget intermittently drops a real
      // independent station check from otherwise identical weather requests.
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(kind === "met-compact" ? 2500 : 4500) });
      if (response.status === 304 && hit && hit.value) {
        hit.until = temperatureExpiry(response, kind);
        return hit.value;
      }
      if (!response.ok) {
        const error = new Error(`http ${response.status} from ${new URL(url).host}`);
        error.retryable = response.status === 429 || response.status >= 500;
        const retryAfter = response.headers.get("retry-after");
        if (retryAfter) {
          const seconds = /^\d+$/.test(retryAfter) ? Number(retryAfter) : (Date.parse(retryAfter) - Date.now()) / 1000;
          error.retryAfterMs = Math.max(600, seconds * 1000);
          if (!Number.isFinite(seconds) || seconds > 3) error.retryable = false;
        }
        throw error;
      }
      const value = response.status === 204 && (kind === "observation" || kind === "observation-recovery") ? [] : await response.json();
      const until = temperatureExpiry(response, kind);
      if (TEMPERATURE_SOURCE_CACHE.size >= 256) TEMPERATURE_SOURCE_CACHE.clear();
      TEMPERATURE_SOURCE_CACHE.set(cacheKey, { value, until, lastModified: response.headers.get("last-modified") });
      if (cache && until > Date.now()) {
        const stored = new Response(JSON.stringify(value), { headers: {
          "content-type": "application/json", "cache-control": `public, max-age=${Math.max(1, Math.floor((until - Date.now()) / 1000))}`,
          "x-sky-valid-until": new Date(until).toISOString(),
          ...(response.headers.get("last-modified") ? { "last-modified": response.headers.get("last-modified") } : {})
        } });
        try { await cache.put(key, stored); } catch (_) { /* Optional cache. */ }
      }
      return value;
    } catch (error) {
      last = error;
      if (error.retryable === false) break;
      if (attempt + 1 < attempts) await new Promise((resolve) => setTimeout(resolve, error.retryAfterMs || 600));
    }
  }
  if (kind === "observation" || kind === "observation-recovery") {
    if (TEMPERATURE_SOURCE_CACHE.size >= 256) TEMPERATURE_SOURCE_CACHE.clear();
    TEMPERATURE_SOURCE_CACHE.set(cacheKey, { error: String(last), until: Date.now() + 60000 });
  }
  throw last;
}

// All station identifiers and coordinates are derived from NOAA's public global
// catalogue. No temperatures, forecast labels, or evaluation answers are bundled.
function temperatureObservationUrl(g) {
  if (g.station_id) return `${AWC_METAR}?ids=${g.station_id}&format=json&hours=2`;
  const nearby = TEMPERATURE_STATION_INDEX.map(([id, lat, lon]) => ({
    id, distance: stationDistanceKm(g.lat, g.lon, lat, lon)
  })).filter(s => s.distance <= 30).sort((a, b) => a.distance - b.distance).slice(0, 8);
  if (!nearby.length) return null;
  return `${AWC_METAR}?ids=${nearby.map(s => s.id).join(",")}&format=json&hours=2`;
}

function temperatureCondition(point) {
  const symbol = point?.data?.next_1_hours?.summary?.symbol_code;
  return symbol ? symWord(symbol) : null;
}

function temperatureDetails(model) {
  const d = model?.details;
  if (!d) return {};
  const within = (value, min, max) => Number.isFinite(value) && value >= min && value <= max ? value : null;
  return {
    apparent_temperature_c: within(d.apparent_air_temperature, -100, 80),
    condition: model.condition,
    relative_humidity_percent: within(d.relative_humidity, 0, 100),
    wind_speed_kmh: Number.isFinite(d.wind_speed) && d.wind_speed >= 0 ? r1(d.wind_speed * 3.6) : null,
    wind_gust_kmh: Number.isFinite(d.wind_speed_of_gust) && d.wind_speed_of_gust >= 0 ? r1(d.wind_speed_of_gust * 3.6) : null,
    wind_direction_deg: within(d.wind_from_direction, 0, 360),
    cloud_cover_percent: within(d.cloud_area_fraction, 0, 100)
  };
}

function temperatureLocation(q, fallback) {
  const structured = q.get("location") || q.get("city") || q.get("place");
  const raw = structured || q.get("question") || q.get("query") || q.get("q") || q.get("lat_lon") || "";
  if (structured) {
    const anotherSelector = () => ["lat", "lon", "latitude", "longitude", "lng", "lat_lon"].some(key => q.has(key)) ||
      ["location", "city", "place"].some(key => q.getAll(key).some(value => value.trim() !== structured.trim()));
    const stationLabel = structured.trim().match(/^ICAO\s+code\s*:?\s*([A-Z][A-Z0-9]{3})$/i);
    if (stationLabel) {
      if (anotherSelector()) throw new Error("provide one unambiguous station selector");
      return `ICAO ${stationLabel[1].toUpperCase()}`;
    }
    // A complete explicitly reversed pair is not an unlabelled lon/lat pair.
    // Retain the existing forward parser and reject additional point selectors.
    const reverse = structured.trim().match(/^(?:longitude|lon|lng)\s*[:=]?\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*[,;]\s*(?:latitude|lat)\s*[:=]?\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))$/i);
    if (reverse) {
      const point = temperatureCoordinates(`${reverse[2]},${reverse[1]}`);
      if (!point || anotherSelector()) {
        throw new Error("provide one unambiguous latitude,longitude pair");
      }
      return `${point.lat},${point.lon}`;
    }
    // The same notation already works for storm. Normalize explicit structured
    // point inputs before they can escape to the settlement geocoder.
    const decoded = dmsStormCoordinates(structured);
    if (decoded !== structured.trim()) {
      const point = temperatureCoordinates(decoded);
      if (!point || ["lat", "lon", "latitude", "longitude", "lat_lon"].some(key => q.has(key)) ||
          q.has("lng") || ["location", "city", "place"].some(key => q.getAll(key).some(value => value.trim() !== structured.trim()))) {
        throw new Error("provide one unambiguous latitude,longitude pair");
      }
      return `${point.lat},${point.lon}`;
    }
  }
  // For an explicit split coordinate transport, bind both axes before an
  // alias can silently select a different geographical point.
  if (!structured && ["lat", "latitude", "lon", "longitude", "lng"].some(key => q.has(key))) {
    const axisValue = (keys, limit) => {
      const values = keys.flatMap(key => q.getAll(key)).map(value => value.trim());
      if (!values.length || values.some(value => !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) || Math.abs(Number(value)) > limit) ||
          new Set(values.map(Number)).size !== 1) throw new Error("provide one valid and unambiguous value for each axis");
      return Number(values[0]);
    };
    const lat = axisValue(["lat", "latitude"], 90);
    const lon = axisValue(["lon", "longitude", "lng"], 180);
    if (q.has("lat_lon") && q.getAll("lat_lon").some(value => {
      const other = temperatureCoordinates(value);
      return !other || other.lat !== +lat.toFixed(4) || other.lon !== +lon.toFixed(4);
    })) throw new Error("split coordinates and lat_lon disagree");
    if (!raw || q.has("lat_lon") && raw === q.get("lat_lon")) return `${+lat.toFixed(4)},${+lon.toFixed(4)}`;
    // Leave free-text parsing intact, but never silently answer a different
    // point when the text carries another coordinate pair.
    const onlyText = new URLSearchParams(q);
    for (const key of ["lat", "latitude", "lon", "longitude", "lng", "lat_lon"]) onlyText.delete(key);
    const resolved = temperatureLocation(onlyText, fallback);
    const point = resolved && temperatureCoordinates(resolved);
    if (!point || point.lat !== +lat.toFixed(4) || point.lon !== +lon.toFixed(4)) throw new Error("text and split coordinates disagree");
    return `${point.lat},${point.lon}`;
  }
  const direct = temperatureCoordinates(raw);
  if (direct) return `${direct.lat},${direct.lon}`;
  const pair = String(raw).match(/(?:\b(?:at|in|near|coordinates?)\s*[:=]?\s*|^)([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)(?=\s|[,?;]|$)/i);
  if (pair) return `${pair[1]},${pair[2]}`;
  // Labelled coordinates accept signed leading or trailing decimal points,
  // just as bare coordinate pairs do. Never send explicit points to place search.
  const labelled = String(raw).match(/\blat(?:itude)?\s*[:=]?\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*[,; ]+\s*lon(?:gitude)?\s*[:=]?\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))/i);
  if (labelled) return `${labelled[1]},${labelled[2]}`;
  // Bare canonical place names retain their spelling and country qualifiers.
  // Only an actual temperature/weather question gets clause extraction. The
  // generic capital-run heuristic must not turn units into a city or lose a
  // lowercase location. No geocoding result or temperature is guessed here.
  // Canonical place names can start with command words (Tell City, Show Low).
  // Only recognize a legacy question in a structured field when it also names
  // the weather quantity and has question/command or place-clause grammar.
  const isQuestion = structured
    ? /\b(?:temperature|weather)\b/i.test(raw) &&
      (/^(?:what(?:['’]s)?|how|tell|show|give|please|is|are|does|do|can|could|should|would|will)\b/i.test(raw) || /\b(?:in|at|near|around|for)\s+/i.test(raw))
    : /\b(?:temperature|weather)\b/i.test(raw) || /^(?:what|how|tell|show|give)\b/i.test(raw);
  if (!isQuestion) return structured ? String(structured).trim().replace(/[?!]+$/, "") || null : fallback;
  const withoutUnits = String(raw)
    .replace(/\b(?:in\s+)?(?:degrees?\s+)?(?:celsius|fahrenheit|kelvin|centigrade)\b/gi, "")
    .replace(/\s*°\s*[CF]\b/gi, "")
    .replace(/\b(?:right\s+now|currently|today|tonight)\b/gi, "")
    .replace(/[?!.\s,]+$/, "");
  const placeClause = withoutUnits.match(/\b(?:in|at|near|around|for)\s+(.+)$/i);
  if (placeClause) {
    const place = placeClause[1].replace(/[,;]\s*(?:what|how|and|please)\b.*$/i, "")
      .replace(/[?!.\s,]+$/, "").trim();
    if (place && !/^(?:degrees?|air|temperature|weather)$/i.test(place)) return place;
  }
  const cleaned = withoutUnits.replace(/\b(?:air|degrees?)\b/gi, " ");
  return extractPlace(cleaned);
}

function metarUrl(g) {
  const deltaLon = Math.min(2, 0.3 / Math.max(0.15, Math.cos(g.lat * Math.PI / 180)));
  // Avoid wrapping boxes at the date line. These locations use the point model.
  if (g.lon - deltaLon < -180 || g.lon + deltaLon > 180 || Math.abs(g.lat) > 85) return null;
  const bbox = [Math.max(-90, g.lat - 0.3), g.lon - deltaLon,
    Math.min(90, g.lat + 0.3), g.lon + deltaLon].map((v) => +v.toFixed(4)).join(",");
  return `${AWC_METAR}?bbox=${bbox}&format=json&hours=2`;
}

function selectStation(items, g, nowMs = Date.now()) {
  if (!Array.isArray(items)) return null;
  const latest = new Map();
  for (const item of items) {
    if (![item.temp, item.lat, item.lon, item.obsTime].every(Number.isFinite) ||
        item.temp < -90 || item.temp > 60 || !item.icaoId) continue;
    const age = nowMs - item.obsTime * 1000;
    const distance = stationDistanceKm(g.lat, g.lon, item.lat, item.lon);
    if (age < 0 || age > 5400000 || distance > 30) continue;
    const previous = latest.get(item.icaoId);
    if (!previous || item.obsTime > previous.obsTime) latest.set(item.icaoId, { ...item, distance_km: distance });
  }
  return [...latest.values()].sort((a, b) => a.distance_km - b.distance_km || b.obsTime - a.obsTime)[0] || null;
}

function currentModelPoint(data, nowMs = Date.now()) {
  if (data?.properties?.meta?.units?.air_temperature !== "celsius") return null;
  const series = data?.properties?.timeseries;
  if (!Array.isArray(series)) return null;
  const current = series.filter((point) => {
    const at = Date.parse(point.time);
    const temperature = point.data?.instant?.details?.air_temperature;
    return Number.isFinite(at) && at <= nowMs && nowMs - at <= 5400000 &&
      Number.isFinite(temperature) && temperature >= -90 && temperature <= 60;
  }).sort((a, b) => Date.parse(b.time) - Date.parse(a.time))[0];
  return current ? { temperature_c: current.data.instant.details.air_temperature,
    valid_at: current.time, updated_at: data.properties.meta.updated_at,
    details: current.data.instant.details, condition: temperatureCondition(current) } : null;
}

async function currentTemperature(place, raw = "", observationFirstRecovery = false) {
  // Resolve exact instruments before static metadata lookup. Newly reporting
  // stations can be absent from that index; the observed service validates the
  // live exact ID, coordinates, age and scalar before returning its report.
  // Known city/code collisions retain city semantics unless explicitly prefixed.
  const input = String(place).trim();
  const exact = /^(?:(?:ICAO|METAR|station)\s*:?\s*)?([A-Z][A-Z0-9]{3})$/i.test(input);
  const explicit = /^(?:ICAO|METAR|station)\s*:?\s*/i.test(input);
  const bare = temperatureBareStation(input);
  // Observation-first fallback is already resolving this request. Do not route
  // its model-recovery call back into the observation service when no report exists.
  if (!observationFirstRecovery && exact && (explicit || bare) && (explicit || !TEMPERATURE_GAZETTEER.has(input.toLowerCase()))) {
    const exactObservation = await currentObservedTemperature(place, raw, true);
    if (exactObservation) return exactObservation;
    // An unprefixed four-letter place is not an instrument unless its exact
    // report resolves. Preserve point-model city semantics for ROME/NICE/etc.;
    // the observation-first service must not silently replace that point with
    // a different nearby instrument merely because the place is upper-case.
  }
  const g = await temperatureGeocode(place);
  // An explicit ICAO/METAR station asks for its measured temperature. Use the
  // existing exact-station route and its full budget, never a point forecast.
  // That route abstains if this station has no fresh report.
  if (g.station_id) return currentObservedTemperature(place, raw);
  let observationUrl = temperatureObservationUrl(g);
  let station = null;
  let observationStatus = observationUrl ? "no_fresh_nearby_station" : "no_catalogued_station_within_30km";
  let observationRetrieval = null;
  let snapshotRefused = false;
  const readObservation = async () => {
  // The observed route already shares NOAA's minute-updated complete snapshot.
  // Reuse that same source for the point model's independent check instead of
  // waiting on a slower per-place history API that can lose fresh instruments.
  // The primary point estimate and the existing no-snapshot API recovery remain
  // source copies of their respective products; never blend their temperatures.
  try {
    station = selectStation(await metarCacheSource(UA), g);
    if (station) {
      observationUrl = METAR_CACHE_URL;
      observationStatus = "available";
      observationRetrieval = "noaa_complete_snapshot";
    }
  } catch (error) {
    snapshotRefused = /http (?:401|403|429)\b/.test(String(error));
    if (snapshotRefused) observationStatus = "upstream_unavailable";
  }
  if (!station && observationUrl && !snapshotRefused) {
    try {
      const observations = await temperatureSource(observationUrl, observationFirstRecovery ? "observation-recovery" : "observation");
      const eligible = observationFirstRecovery && Array.isArray(observations)
        ? observations.filter(item => item.obsTime * 1000 <= Date.now()) : observations;
      station = selectStation(g.station_id ? eligible.filter(item => item.icaoId === g.station_id) : eligible, g);
      if (station) {
        observationStatus = "available";
        observationRetrieval = "noaa_station_history_api";
      }
    } catch (error) {
      observationStatus = "upstream_unavailable";
    }
  }
  };
  const completeUrl = `${MET}?lat=${g.lat}&lon=${g.lon}`;
  const compactUrl = `${MET.replace(/\/complete$/, "/compact")}?lat=${g.lat}&lon=${g.lon}`;
  // Current temperature needs the common instant fields, not the complete
  // probability payload. Full-weather/feels-like questions retain complete-first
  // retrieval because compact may omit those ancillary parameters.
  const compactFirst = !/\bweather\b/i.test(raw) && !parseAspects(raw).any;
  const firstUrl = compactFirst ? compactUrl : completeUrl;
  const secondUrl = compactFirst ? completeUrl : compactUrl;
  let modelUrl = firstUrl;
  let model = null;
  let completeStatus = "not_attempted";
  let compactStatus = "not_attempted";
  let completeError = null;
  let compactError = null;
  let firstError = null;
  const attemptModel = async (url, kind, isCompact) => {
    let status = "no_current_sample", errorText = null;
    try {
      const point = currentModelPoint(await temperatureSource(url, kind));
      if (point) {
        model = point;
        modelUrl = url;
        status = "available";
      }
    } catch (error) {
      status = "upstream_unavailable";
      errorText = String(error).slice(0, 180);
    }
    if (isCompact) { compactStatus = status; compactError = errorText; }
    else { completeStatus = status; completeError = errorText; }
    return errorText;
  };
  // A temperature-only call makes at most one attempt per representation. Give
  // the first compact attempt the full 4.5-second budget, avoiding the failed
  // aggressive timeout experiment. Broader weather calls retain their prior
  // complete retry and compact fallback budgets.
  const readPointModel = async () => {
    firstError = await attemptModel(firstUrl, compactFirst ? "met-primary" : "met", compactFirst);
    if (!model && !/http (?:401|403|429)\b/.test(firstError || "")) {
      await attemptModel(secondUrl, compactFirst ? "met-fallback" : "met-compact", !compactFirst);
    } else if (!model) {
      if (compactFirst) completeStatus = "not_attempted_access_or_quota_refusal";
      else compactStatus = "not_attempted_access_or_quota_refusal";
    }
  };
  if (observationFirstRecovery) {
    await readObservation();
    if (station && station.obsTime * 1000 <= Date.now()) {
      return observedTemperatureAnswer(g, place, station, observationUrl);
    }
    await readPointModel();
  } else {
    // Keep both results and their evidence. Neither source waits to start for
    // the other provider, and each provider's own fallback remains sequential.
    await Promise.all([readObservation(), readPointModel()]);
  }
  if (!station && !model) throw new Error("No recent nearby observation or current model hour available");
  // A point estimate describes the requested coordinates. A nearby station is
  // independently useful but may have a different microclimate; never silently
  // substitute its reading for the modeled temperature at the requested point.
  const stationAt = station ? new Date(station.obsTime * 1000).toISOString() : null;
  const temperature = model ? model.temperature_c : station.temp;
  const at = model ? model.valid_at : stationAt;
  const source = model ? "MET Norway locationforecast" : "NOAA Aviation Weather Center METAR";
  let summary = model
    ? `MET Norway's air-temperature forecast estimate for ${placeLabel(g)} is ${temperature} degrees Celsius, valid at ${at}.`
    : `Latest nearby air-temperature observation for ${placeLabel(g)}: ${temperature} degrees Celsius at ${station.name || station.icaoId} (${station.icaoId}), ${r1(station.distance_km)} km from the requested point, observed at ${at}; the point model is unavailable.`;
  if (model && station) summary += " An independent nearby station check is available in the station and independent_check fields; it represents a different site and method.";
  if (model && !station) summary += observationStatus === "upstream_unavailable"
    ? " The independent observation service was unavailable within its time budget."
    : " No recent station observation within 30 km was available for an independent check.";
  if (model && (/\bweather\b/i.test(raw) || parseAspects(raw).any)) {
    const d = temperatureDetails(model);
    const asp = parseAspects(raw);
    const clauses = [];
    if (d.condition) clauses.push(`the next-hour sky forecast is ${d.condition}`);
    if ((asp.humidity || /\bweather\b/i.test(raw)) && d.relative_humidity_percent != null) clauses.push(`modeled humidity ${d.relative_humidity_percent}%`);
    if ((asp.wind || /\bweather\b/i.test(raw)) && d.wind_speed_kmh != null) clauses.push(`modeled wind ${d.wind_speed_kmh} km/h`);
    if (asp.feels) clauses.push(d.apparent_temperature_c == null ? "a source-reported feels-like temperature is unavailable" : `source-reported feels-like temperature ${d.apparent_temperature_c} degrees Celsius`);
    if (clauses.length) summary += " " + clauses.join("; ") + ".";
  }
  return {
    intent: "WEATHER_CHECK_TEMPERATURE", location: g.name, country: g.country,
    requested_location: place, latitude: g.lat, longitude: g.lon, wikidata_id: g.qid,
    temperature_c: temperature, temp_c: temperature,
    ...temperatureDetails(model),
    measurement_kind: model ? "point_model_estimate" : "nearby_station_observation",
    summary, observed_at: model ? null : stationAt, valid_at: at,
    as_of: new Date().toISOString(), source,
    source_url: model ? modelUrl : observationUrl,
    coordinate_source: g.coordinate_source,
    station: station ? { id: station.icaoId, name: station.name || null,
      latitude: station.lat, longitude: station.lon, distance_km: r1(station.distance_km),
      temperature_c: station.temp, observed_at: stationAt,
      raw_metar: station.rawOb || null } : null,
    model_temperature_c: model?.temperature_c ?? null,
    model_valid_at: model?.valid_at ?? null, model_updated_at: model?.updated_at ?? null,
    model_source_url: model ? modelUrl : null,
    independent_check: station && model ? {
      absolute_difference_c: r1(Math.abs(station.temp - model.temperature_c)),
      comparison: "Nearby observed station versus point forecast; distinct sites and methods, not identical measurements"
    } : null,
    model_access: { retrieval_order: compactFirst ? "compact_then_complete" : "complete_then_compact",
      complete_status: completeStatus, complete_error: completeError, compact_error: compactError,
      compact_status: compactStatus, complete_url: completeUrl,
      compact_url: compactStatus === "not_attempted" || compactStatus === "not_attempted_access_or_quota_refusal" ? null : compactUrl },
    observation_status: observationStatus,
    observation_retrieval: observationRetrieval,
    observation_source_url: observationUrl,
    station_catalogue_source: "https://aviationweather.gov/data/cache/stations.cache.json.gz",
    attribution: [station ? CREDIT_AWC : null, model ? CREDIT_MET : null,
      g.qid ? CREDIT_WD : null].filter(Boolean).join(" ")
  };
}

// MET Locationforecast altitude is terrain height, not height in the air.
// An unadjusted station observation cannot answer this explicit constraint.
async function terrainTemperature(place, raw, altitude) {
  const g = await temperatureGeocode(place);
  if (g.station_id) throw new Error("terrain altitude does not apply to a requested station observation");
  const suffix = `?lat=${g.lat}&lon=${g.lon}&altitude=${altitude}`;
  const compact = !/\bweather\b/i.test(raw) && !parseAspects(raw).any;
  const urls = compact ? [MET.replace(/\/complete$/, "/compact") + suffix, MET + suffix] :
    [MET + suffix, MET.replace(/\/complete$/, "/compact") + suffix];
  for (const [i, url] of urls.entries()) {
    let model;
    try {
      const data = await temperatureSource(url, i === 0 ? "met-primary" : "met-fallback");
      const coords = data?.geometry?.coordinates;
      // The provider may echo its own terrain estimate if the request was not
      // applied. Do not describe that value as a requested-altitude answer.
      if (data?.geometry?.type === "Point" && Array.isArray(coords) &&
          coords[0] === g.lon && coords[1] === g.lat && coords[2] === altitude) model = currentModelPoint(data);
    } catch (error) {
      if (/http (?:401|403|429)\b/.test(String(error))) throw error;
    }
    if (!model) continue;
    const value = model.temperature_c;
    return {intent:"WEATHER_CHECK_TEMPERATURE", location:g.name, requested_location:place, country:g.country,
      latitude:g.lat, longitude:g.lon, wikidata_id:g.qid, coordinate_source:g.coordinate_source,
      temperature_c:value, temp_c:value, ...temperatureDetails(model), measurement_kind:"point_model_estimate",
      ground_altitude_m:altitude, observed_at:null, valid_at:model.valid_at, as_of:new Date().toISOString(),
      source:"MET Norway locationforecast", source_url:url, model_temperature_c:value,
      model_valid_at:model.valid_at, model_updated_at:model.updated_at, model_source_url:url,
      summary:`MET Norway's air-temperature estimate for ${placeLabel(g)} at ${altitude} m ground altitude is ${value} degrees Celsius, valid at ${model.valid_at}. This is a forecast estimate, not a station observation.`,
      attribution:[CREDIT_MET, g.qid ? CREDIT_WD : null].filter(Boolean).join(" ")};
  }
  throw new Error("No verified MET temperature at the requested coordinates and ground altitude");
}

// Observation-first temperature service. Metadata comes from the existing NOAA
// catalogue index; measured temperatures are fetched, never bundled or inferred.
var OBSERVED_TEMPERATURE_CACHE = new Map();
var OBSERVED_TEMPERATURE_PENDING = new Map();
async function observedTemperatureSource(url) {
  const hit = OBSERVED_TEMPERATURE_CACHE.get(url);
  if (hit && Date.now() < hit.until) {
    if (hit.error) throw new Error(hit.error);
    return hit.value;
  }
  if (OBSERVED_TEMPERATURE_PENDING.has(url)) return OBSERVED_TEMPERATURE_PENDING.get(url);
  const pending = (async () => {
    try {
      const response = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" },
        signal: AbortSignal.timeout(4500) });
      if (!response.ok) throw new Error(`http ${response.status} from ${new URL(url).host}`);
      const value = response.status === 204 ? [] : await response.json();
      if (!Array.isArray(value)) throw new Error("METAR response is not an array");
      if (OBSERVED_TEMPERATURE_CACHE.size >= 256) OBSERVED_TEMPERATURE_CACHE.clear();
      const noStore = /(?:^|,)\s*(?:no-store|no-cache)\b/i.test(response.headers.get("cache-control") || "");
      if (!noStore) OBSERVED_TEMPERATURE_CACHE.set(url, { value, until: Date.now() + 60000 });
      return value;
    } catch (error) {
      if (OBSERVED_TEMPERATURE_CACHE.size >= 256) OBSERVED_TEMPERATURE_CACHE.clear();
      OBSERVED_TEMPERATURE_CACHE.set(url, { error: String(error), until: Date.now() + 60000 });
      throw error;
    }
  })();
  OBSERVED_TEMPERATURE_PENDING.set(url, pending);
  try { return await pending; } finally { OBSERVED_TEMPERATURE_PENDING.delete(url); }
}

// Recover an observation already fetched by the existing point-service fallback.
// The response's parsed station fields are source copies, not weather labels.
function recoveredObservedStation(answer, g, nowMs = Date.now()) {
  const s = answer?.station;
  const observedMs = Date.parse(s?.observed_at || "");
  if (!s || !Number.isFinite(observedMs) || observedMs > nowMs ||
      (g.station_id && s.id !== g.station_id)) return null;
  return selectStation([{ icaoId: s.id, name: s.name, lat: s.latitude, lon: s.longitude,
    temp: s.temperature_c, obsTime: observedMs / 1000, rawOb: s.raw_metar,
    reportTime: s.report_time || null }], g, nowMs);
}

function observedTemperatureAnswer(g, place, station, url) {
  const observedAt = new Date(station.obsTime * 1000).toISOString();
  const measuredStation = { id: station.icaoId, name: station.name || null, latitude: station.lat,
    longitude: station.lon, distance_km: r1(station.distance_km), temperature_c: station.temp,
    observed_at: observedAt, report_time: station.reportTime || null, raw_metar: station.rawOb || null };
  return {
    intent: "WEATHER_CHECK_TEMPERATURE", requested_service: "observation_first",
    requested_location: place, location: g.name, country: g.country, latitude: g.lat, longitude: g.lon,
    coordinate_source: g.coordinate_source, temperature_c: station.temp, temp_c: station.temp,
    measurement_kind: g.station_id ? "requested_station_observation" : "nearby_station_observation",
    observed_at: observedAt, valid_at: observedAt, as_of: new Date().toISOString(),
    source: "NOAA Aviation Weather Center METAR", source_url: url,
    measurement_latitude: station.lat, measurement_longitude: station.lon,
    station: measuredStation, observation_status: "available", observation_source_url: url,
    station_catalogue_source: "https://aviationweather.gov/data/cache/stations.cache.json.gz",
    model_temperature_c: null, model_source_url: null,
    summary: `Latest air-temperature observation at ${station.name || station.icaoId} (${station.icaoId}) is ${station.temp} degrees Celsius, observed at ${observedAt}. The station is ${r1(station.distance_km)} km from the requested coordinates; this is a station reading, not a modeled or on-site city-point temperature.`,
    attribution: [CREDIT_AWC, g.qid ? CREDIT_WD : null].filter(Boolean).join(" ")
  };
}

async function currentObservedTemperature(place, raw = "", exactOnly = false) {
  const input = String(place).trim();
  const exact = input.match(/^(?:(?:ICAO|METAR|station)\s*:?\s*)?([A-Z][A-Z0-9]{3})$/i);
  const explicit = /^(?:ICAO|METAR|station)\s*:?\s*/i.test(input);
  const bare = temperatureBareStation(input);
  // A newly reporting instrument need not appear in a static metadata bundle.
  // Resolve only the exact source-reported ID, coordinates and observation.
  // Preserve known city/code collisions and existing catalogued station paths.
  if (exact && (explicit || bare) &&
      (explicit || !TEMPERATURE_GAZETTEER.has(input.toLowerCase())) &&
      !TEMPERATURE_STATION_INDEX.some(s => s[0] === exact[1].toUpperCase())) {
    const id = exact[1].toUpperCase();
    let reports = [];
    let sourceUrl = METAR_CACHE_URL;
    let snapshotStatus = "no_fresh_requested_station", snapshotError = null;
    const eligibleExact = (items) => items.filter(s => s.icaoId === id &&
      [s.lat, s.lon, s.temp, s.obsTime].every(Number.isFinite) &&
      Math.abs(s.lat) <= 90 && Math.abs(s.lon) <= 180 && s.temp >= -90 && s.temp <= 60 &&
      s.obsTime * 1000 <= Date.now() && Date.now() - s.obsTime * 1000 <= 5400000)
      .sort((a, b) => b.obsTime - a.obsTime);
    try { reports = eligibleExact(await metarCacheSource(UA)); }
    catch (error) {
      snapshotStatus = "upstream_unavailable";
      snapshotError = String(error).slice(0, 180);
      if (/http (?:401|403|429)\b/.test(snapshotError)) throw error;
    }
    // Dynamic instruments have the same exact-ID API recovery as catalogued
    // instruments. A bulk transport failure/omission must not make a real
    // singleton report unreachable. Coordinates are copied from that report;
    // neighboring instruments and point models cannot satisfy an exact request.
    let primaryError = null;
    if (!reports.length) {
      sourceUrl = `${AWC_METAR}?ids=${id}&format=json&hours=2`;
      try { reports = eligibleExact(await observedTemperatureSource(sourceUrl)); }
      catch (error) {
        primaryError = String(error).slice(0, 180);
        if (!/http (?:401|403|429)\b/.test(primaryError)) {
          sourceUrl = sourceUrl.replace("&hours=2", "");
          try { reports = eligibleExact(await observedTemperatureSource(sourceUrl)); }
          catch (_) { /* Unavailable exact reports still abstain below. */ }
        }
      }
    }
    const report = reports[0];
    if (report) {
      const g = { name: id, asked: place, country: null, qid: null,
        lat: report.lat, lon: report.lon, station_id: id, coordinate_source: sourceUrl };
      const station = selectStation([report], g);
      if (station) return { ...observedTemperatureAnswer(g, place, station, sourceUrl),
        observation_retrieval: sourceUrl === METAR_CACHE_URL ? "noaa_complete_snapshot" : "noaa_exact_station_api",
        observation_snapshot_status: sourceUrl === METAR_CACHE_URL ? "available" : snapshotStatus,
        ...(snapshotError ? { observation_snapshot_error: snapshotError } : {}),
        ...(primaryError ? { observation_primary_error: primaryError } : {}),
        station_resolution: sourceUrl === METAR_CACHE_URL ? "exact_instrument_from_live_noaa_snapshot" : "exact_instrument_from_live_noaa_api" };
    }
    if (explicit) throw new Error(`No fresh observation for requested station ${id}`);
    if (exactOnly) return null;
  }
  const g = await temperatureGeocode(place);
  // Share the complete NOAA snapshot for places and exact instruments alike.
  // Filter an exact request BEFORE nearest-site selection; an absent, stale or
  // future exact report continues through the established singleton history
  // and same-instrument recovery, never a neighboring station or point model.
  let snapshotStatus = g.station_id ? "no_fresh_requested_station" : "no_fresh_nearby_station";
  let snapshotError = null;
  try {
    const reports = await metarCacheSource(UA);
    const snapshot = selectStation(g.station_id ? reports.filter(s => s.icaoId === g.station_id) : reports, g);
    if (snapshot) return {
      ...observedTemperatureAnswer(g, place, snapshot, METAR_CACHE_URL),
      observation_retrieval: "noaa_complete_snapshot",
      observation_snapshot_status: "available"
    };
  } catch (error) {
    snapshotStatus = "upstream_unavailable";
    snapshotError = String(error).slice(0, 180);
  }
  const historyUrl = temperatureObservationUrl(g);
  // Most city/point requests need only the latest report at each nearby site.
  // Keep the two-hour history for existing recovery and explicit station inputs:
  // it can contain an eligible older report when the latest is not yet valid.
  const url = historyUrl && !g.station_id ? historyUrl.replace("&hours=2", "") : historyUrl;
  let station = null, status = url ? "no_fresh_nearby_station" : "no_catalogued_station_within_30km", errorText = null;
  if (url) {
    try {
      const items = await observedTemperatureSource(url);
      // Explicit station requests must never use a different station. The raw
      // observation timestamp, not receipt/report time, controls eligibility.
      const eligible = items.filter(item => item.obsTime * 1000 <= Date.now() &&
        (!g.station_id || item.icaoId === g.station_id));
      station = selectStation(eligible, g);
      if (station) status = "available";
    } catch (error) { status = "upstream_unavailable"; errorText = String(error).slice(0, 180); }
  }
  if (!station) {
    // A transient history-endpoint failure must not hide an available latest
    // report from the same requested instrument. Preserve access/quota refusals;
    // never recover an exact-station request with another site or a model.
    if (g.station_id && status === "upstream_unavailable" &&
        !/http (?:401|403|429)\b/.test(errorText || "")) {
      const latestUrl = historyUrl.replace("&hours=2", "");
      try {
        const latest = await observedTemperatureSource(latestUrl);
        const exact = selectStation(latest.filter(item => item.icaoId === g.station_id), g);
        if (exact) return {
          ...observedTemperatureAnswer(g, place, exact, latestUrl),
          observation_snapshot_status: snapshotStatus, observation_snapshot_error: snapshotError, observation_primary_status: status, observation_primary_error: errorText,
          observation_primary_source_url: url,
          observation_recovery: "same_station_latest_report_after_history_failure"
        };
      } catch (error) {
        errorText = `${errorText}; latest report recovery: ${String(error).slice(0, 100)}`;
      }
    }
    if (g.station_id) throw new Error(`No fresh observation for requested station ${g.station_id}: ${errorText || status}`);
    const fallback = await currentTemperature(place, raw, true);
    // A retry by the existing point fallback can recover an actual station even
    // when the first observation request timed out. Honor observation-first:
    // use that fresh exact-site report, rather than the simultaneously fetched
    // model. No extra upstream request or station/model averaging is needed.
    const recovered = fallback.observation_source_url === historyUrl
      ? recoveredObservedStation(fallback, g) : null;
    if (recovered) return {
      ...observedTemperatureAnswer(g, place, recovered, historyUrl),
      observation_snapshot_status: snapshotStatus, observation_snapshot_error: snapshotError, observation_primary_status: status, observation_primary_error: errorText,
      observation_primary_source_url: url,
      observation_recovery: "fresh_station_from_existing_point_fallback"
    };
    return { ...fallback, requested_service: "observation_first", observation_snapshot_status: snapshotStatus, observation_snapshot_error: snapshotError, observation_primary_status: status,
      observation_primary_error: errorText, observation_primary_source_url: url,
      summary: `${fallback.summary} Observation-first retrieval did not yield a fresh station report; the returned measurement_kind identifies the fallback.` };
  }
  return { ...observedTemperatureAnswer(g, place, station, url), observation_snapshot_status: snapshotStatus, observation_snapshot_error: snapshotError };
}

var worker_default = {
  async fetch(request, env, executionCtx) {
    const url = new URL(request.url);
    let path = url.pathname.replace(/\/+$/, "") || "/";
    const q = url.searchParams;
    if (path === "/__last") return jsonResponse({ recent: RECENT.slice(-25) });
    if (path === "/health") {
      return jsonResponse({ ok: true, intents: ["WEATHER_CHECK", "WEATHER_FORECAST", "STORM_ALERT", "WEATHER_FORECAST_VERIFY"] });
    }
    RECENT.push({
      at: (/* @__PURE__ */ new Date()).toISOString(),
      method: request.method,
      url: request.url,
      ua: request.headers.get("user-agent"),
      via: request.headers.get("x-telegraph-node") || request.headers.get("x-forwarded-for")
    });
    if (RECENT.length > 50) RECENT.shift();
    const placePath = request.method === "GET" && /^(\/(?:weather|forecast))\/([^/]+)$/.exec(path);
    if (placePath) {
      let location;
      try { location = decodeURIComponent(placePath[2]).trim(); } catch (_) { /* rejected below */ }
      if (!location || /[/\\{}\x00-\x1f\x7f]/.test(location) || new TextEncoder().encode(location).length > 256) {
        return jsonResponse({ error: "invalid location path segment" }, 400);
      }
      if (["location", "city", "place"].some(key => q.getAll(key).some(value => value.trim() !== location))) {
        return jsonResponse({ error: "path and query locations disagree" }, 400);
      }
      q.set("location", location);
      path = placePath[1];
    }
    if (path === "/") {
      return jsonResponse({
        service: "SkyWire weather miner",
        intents: {
          WEATHER_CHECK: "/weather?location=London or ?question=<the whole question>",
          WEATHER_FORECAST: "/forecast?location=London&days=3 or ?question=",
          STORM_ALERT: "/storm?location=Miami&hours=48 or ?question=",
          WEATHER_FORECAST_VERIFY: "/forecast-verify?location=London&date=2025-07-01; explicit future-window questions retain legacy forecast-claim support",
          WEATHER_FORECAST_VERIFY_GENERAL: "/forecast-verify?location=<place>&date=<past YYYY-MM-DD>"
        },
        sources: {
          forecast: "MET Norway locationforecast 2.0, CC BY 4.0 and NLOD 2.0",
          gusts_rain_odds_snow_us: "US National Weather Service, US Government open data",
          coordinates: "Wikidata, CC0 1.0",
          historical_observations: "NOAA GHCN-Daily, cross-checked with IEM (public domain) / ECCC (Open Government Licence - Canada); station proximity and unresolved conflicts disclosed"
        },
        attribution: [CREDIT_MET, CREDIT_NWS, CREDIT_WD].join(" ")
      });
    }
    const routes = {
      // The memo key carries the question, not just the place: the answer covers the aspects the
      // question asked about, so keying on the place alone lets a wind question answer a plain one.
      "/weather": {
        fallback: "London",
        run: (place2, raw2) => q.has("altitude") ? terrainTemperature(place2, raw2, Number(q.get("altitude"))) : currentTemperature(place2, raw2),
        key: (place2, raw2) => `c24:${place2.toLowerCase()}:${String(raw2).slice(0, 200)}:${Math.floor(Date.now() / 3600000)}` +
          (q.has("altitude") ? `:ground-m:${Number(q.get("altitude"))}` : "")
      },
      "/weather-observed": {
        fallback: "London",
        run: (place2, raw2) => currentObservedTemperature(place2, raw2),
        key: (place2, raw2) => `o17:${place2.toLowerCase()}:${String(raw2).slice(0, 200)}:${Math.floor(Date.now() / 60000)}`
      },
      "/forecast": {
        fallback: "London",
        run: (place2, raw2) => improvedForecast(place2, raw2 + " " + (q.get("when") || "") + " " + (q.get("focus") || ""), {
          window_hours: q.has("window_hours") ? q.get("window_hours") : undefined,
          hours: q.has("hours") ? q.get("hours") : undefined,
          days: q.has("days") ? q.get("days") : undefined,
          focus: q.get("focus") || undefined, timezone: q.get("timezone") || undefined
        }, { place: p => stormPlace(p, executionCtx), source: u => stormFetch(u, executionCtx),
          metSource: u => forecastMetFetch(u, { cache: typeof caches !== 'undefined' ? caches.default : null, executionCtx }),
          sourceRecord: (name, u, updatedAt) => u.startsWith('https://api.met.no/weatherapi/locationforecast/2.0/') ? forecastMetSource(name, u, updatedAt) : stormSource(name, u, updatedAt),
          symbol: symWord, attribution: CREDIT_MET + " " + CREDIT_WD }),
         key: (place2, raw2) => `f19:${place2.toLowerCase()}:${q.toString()}:${raw2}`
      },
      "/storm": {
        fallback: "Miami",
        run: /* @__PURE__ */ __name((place2, raw2) => stormAlert(place2, raw2, q.has("window_hours") ? Number(q.get("window_hours")) : q.has("hours") ? Number(q.get("hours")) : void 0, executionCtx, env?.NWS_STORM_SNAPSHOTS), "run"),
        key: /* @__PURE__ */ __name((place2, raw2) => `s11:${place2.toLowerCase()}:${q.get("window_hours") || q.get("hours") || ""}:${raw2}`, "key")
      },
      "/forecast-verify": {
        fallback: "London",
        run: /* @__PURE__ */ __name((place2, raw2) => forecastVerify(place2, raw2, { date: q.get("date"), days: intParam(q, "days", 1, 7), hours: intParam(q, "hours", 1, 72) }), "run"),
        key: /* @__PURE__ */ __name((place2, raw2) => `${/^ICAO\b/i.test(place2) ? "fv14-icao" : "fv13"}:${place2.toLowerCase()}:${q.get("date") || ""}:${q.get("days") || ""}:${q.get("hours") || ""}:${String(raw2)}`, "key")
      }
    };
    const route = routes[path];
    if (!route) {
      return jsonResponse({ error: "not found", usage: "/weather, /forecast or /storm with ?location= or ?question=" }, 404);
    }
    let { raw, place } = readPlace(q);
    if (path === "/weather" || path === "/weather-observed") {
      try { place = temperatureLocation(q, place); }
      catch (err) { return jsonResponse({ error: "invalid temperature location", detail: String(err).slice(0, 180) }, 400); }
    }
    if (path === "/forecast") {
      // Canonical location is a place name, not a weather question. Keep words
      // such as High, Snow and Rain, including lowercase and country qualifiers.
      if (q.has("location")) {
        place = q.get("location").trim() || null;
        if (!q.get("question") && !q.get("query") && !q.get("q")) raw = "";
        if (new TextEncoder().encode(place || "").length > 256) return jsonResponse({ error: "location must be at most 256 UTF-8 bytes" }, 400);
      }
      if (!place) return jsonResponse({ error: "location is required" }, 400);
      for (const name of ["window_hours", "hours", "days"]) {
        const max = name === "days" ? 10 : 240;
        if (q.has(name) && (!/^\d+$/.test(q.get(name)) || Number(q.get(name)) < 1 || Number(q.get(name)) > max)) return jsonResponse({ error: "invalid forecast parameters", detail: `${name} must be an integer from 1 to ${max}` }, 400);
      }
    }
    if (path === "/forecast-verify") {
      try {
        const date = resolveDate(q.get("date"), raw);
        if (!date && !/\btoday\b|\btomorrow\b|\bnext\b|\bforecast\b|\bweekend\b|\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(String(raw)) && !q.has("days") && !q.has("hours")) return jsonResponse({ error: "past date required", detail: "Provide date=YYYY-MM-DD for recorded weather verification." }, 400);
        // Canonical historical inputs are already place names, not questions.
        // Preserve names containing words such as Rain, Snow, High, Low or Will.
        // Only free-text/legacy requests need the question-word extractor.
        if (date) {
          const explicit = q.get("location") ?? q.get("city") ?? q.get("place");
          place = explicit !== null ? historicalInputPlace(explicit) : historicalQuestionPlace(raw);
        }
      } catch (err) { return jsonResponse({ error: "invalid historical date", detail: String(err) }, 400); }
      if (!resolveDate(q.get("date"), raw) && !q.get("location") && !q.get("city") && !q.get("place")) place = extractPlace(stripHistoricalDates(raw).replace(/\b(?:recorded|historical|past|verify|verified|verification|was|were|maximum|minimum)\b/gi, " "));
      if (!place) return jsonResponse({ error: "location is required for verification" }, 400);
    }
    if (path === "/storm") {
      try { place = stormInputPlace(q, place); }
      catch (err) { return jsonResponse({ error: "invalid storm parameters", detail: String(err) }, 400); }
    }
    if (path === "/storm" && (!place || q.has("window_hours") && (!/^\d+$/.test(q.get("window_hours")) || Number(q.get("window_hours")) < 1 || Number(q.get("window_hours")) > 240) || q.has("hours") && (!/^\d+$/.test(q.get("hours")) || Number(q.get("hours")) < 1 || Number(q.get("hours")) > 240))) {
      return jsonResponse({ error: "invalid storm parameters", detail: "Provide location and integer window_hours (or legacy hours) from 1 to 240." }, 400);
    }
    if ((path === "/weather" || path === "/weather-observed") && !place) return jsonResponse({ error: "location is required" }, 400);
    if ((path === "/weather" || path === "/weather-observed") && q.has("altitude")) {
      const altitude = q.get("altitude");
      if (path === "/weather-observed" || /^(?:ICAO|METAR|station)\b/i.test(place) || q.getAll("altitude").length !== 1 ||
          !/^-?(?:0|[1-9]\d{0,3})$/.test(altitude) || Number(altitude) < -500 || Number(altitude) > 9000) {
        return jsonResponse({error:"invalid ground altitude",detail:"Use one whole ground-surface altitude in metres (-500 to 9000) on /weather, not a station observation or atmospheric height."},400);
      }
    }
    const target = place || route.fallback;
    try {
      const historicalDate = path === "/forecast-verify" ? resolveDate(q.get("date"), raw) : null;
      const run = () => route.run(target, raw);
      const body = historicalDate ? await historicalAnswer(route.key(target, raw), historicalDate, run) : path === "/storm" ? await stormMemoized(route.key(target, raw), run) : await memoized(route.key(target, raw), run);
      // Presentation applies to cached and freshly fetched historical records.
      // Keep cache expiry and all evidence intact; no source refetch is needed.
      return jsonResponse(historicalDate ? recordedPresentation(body) : body, 200, path === "/storm" ? stormAnswerTtl(body) : 10, path === "/forecast");
    } catch (err) {
      return jsonResponse({
        error: `weather data unavailable for ${target}`,
        detail: String(err).slice(0, 180),
        summary: `A live weather reading for ${target} could not be retrieved at this time.`,
        confidence: 0.1,
        as_of: (/* @__PURE__ */ new Date()).toISOString()
      }, path === "/storm" && err.storm_status === 400 ? 400 : path === "/weather" || path === "/weather-observed" || path === "/storm" || path === "/forecast-verify" || path === "/forecast" ? 502 : 200);
    }
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map
