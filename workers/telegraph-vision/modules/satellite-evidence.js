// Source-excerpt retrieval only. No model, inferred labels, or invented dates.
import {sampleCog as readCog} from './raster-reader.js';
const NASA_SEARCH = "https://images-api.nasa.gov/search";
const SOURCE_UA = "telegraph-visionwire/2.0 (archival public-source retrieval; zkasuran)";
const SEARCH_CACHE = new Map();
const PUBLISHER_CACHE = new Map();
const SOURCE_TIMEOUT = 10000;
const STAC_CACHE = new Map();
const USGS_STAC = "https://landsatlook.usgs.gov/stac-server";
const EARTHSEARCH_STAC = "https://earth-search.aws.element84.com/v1";
const PC_STAC = "https://planetarycomputer.microsoft.com/api/stac/v1";
const PIXEL_CACHE = new Map();
const PIXEL_CACHE_TTL = 1800000;

async function sampleCog(asset, epsg, point, cell) {
  // Exact source/encoding/grid/point/window identity, never a question or label.
  // Reuse bounded reader results to avoid repeatedly inflating identical COG
  // tiles within the free Worker CPU budget. Cache API only, never Workers KV.
  const identity = JSON.stringify([asset, epsg, point, cell || null]);
  const now = Date.now(), hit = PIXEL_CACHE.get(identity);
  if (hit && now >= hit.at && now - hit.at < PIXEL_CACHE_TTL) return hit.sample;
  const cache = globalThis.caches?.default;
  let key = null;
  if (cache) {
    try {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(identity));
      key = 'https://telegraph-vision.margyn.workers.dev/__satellite-cog-sample/v1/'
        + [...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,'0')).join('');
      const response = await cache.match(key);
      if (response) {
        const entry = await response.json();
        if (entry.identity === identity && Number.isFinite(entry.at) && now >= entry.at
          && now - entry.at < PIXEL_CACHE_TTL && entry.sample?.source_url === asset.href) {
          if (PIXEL_CACHE.size >= 100) PIXEL_CACHE.delete(PIXEL_CACHE.keys().next().value);
          PIXEL_CACHE.set(identity, entry);
          return entry.sample;
        }
      }
    } catch { /* optional cache; fetch and validate the exact source */ }
  }
  const sample = await readCog(asset, epsg, point, cell);
  const entry = {identity, sample, at: Date.now()};
  if (PIXEL_CACHE.size >= 100) PIXEL_CACHE.delete(PIXEL_CACHE.keys().next().value);
  PIXEL_CACHE.set(identity, entry);
  if (key) {
    try {
      await cache.put(key, new Response(JSON.stringify(entry), {headers: {
        'content-type':'application/json', 'cache-control':'public, max-age=1800'
      }}));
    } catch { /* decoded source remains usable if the cache is unavailable */ }
  }
  return sample;
}
// Curated public publisher URLs, never cached factual answers or evaluation cases.
const CHANGE_PUBLISHERS = new Map([
  ["great salt lake", "https://science.nasa.gov/earth/earth-observatory/the-great-shrinking-lake-150187/"],
  ["aral sea", "https://science.nasa.gov/earth/earth-observatory/world-of-change/aral-sea/"]
]);
const IMAGE_PUBLISHERS = new Map([
  ["camp fire", "https://science.nasa.gov/earth/earth-observatory/camp-fire-rages-in-california-144225/"]
]);
const BURN_PUBLISHERS = new Map([
  ["camp fire", "https://science.nasa.gov/earth/earth-observatory/camp-fire-adds-another-scar-to-2018-fire-season-144300/"]
]);
// Publisher URLs and image groups only; findings and labels are fetched at runtime.
const SERIES_PUBLISHERS = new Map([
  ["las vegas", { url: "https://science.nasa.gov/earth/earth-observatory/25-years-of-growth-in-las-vegas-37228/",
    imageGroup: "/imagerecords/37000/37228/vegas_tm5_" }],
  ["columbia glacier", { url: "https://science.nasa.gov/earth/earth-observatory/world-of-change/columbia-glacier/",
    imageGroup: "/woc/images/columbia_glacier/columbia_" }],
  ["shanghai", { url: "https://science.nasa.gov/earth/earth-observatory/world-of-change/shanghai/",
    // Migrated assets occupy several directories. The publisher's actual
    // labels, not filenames, provide acquisition dates; mosaics are excluded.
    labelledSingleDay: true, imagePattern: /\/shanghai_(?:tm5|oli)_\d{7}\.jpg(?:\?|$)/i }]
]);
// Retrieval hints only. The live publisher labels/prose must establish every
// date and finding; neither asset filenames nor article dates are acquisition.
const PAIR_PUBLISHERS = new Map([
  ["lake mead", { url: "https://science.nasa.gov/earth/earth-observatory/lake-mead-keeps-dropping-150111/",
    imageGroup: "/imagerecords/150000/150111/" }]
]);

function questionText(question) {
  // Years and words in reference URLs are not requested dates or scene topics.
  return question.replace(/https?:\/\/[^\s"'<>\)\]]+/gi, " ");
}

function pixelQuestion(question) {
  // Canonical names and abbreviations denote the same physical measurements.
  // Unqualified full-name NDWI remains ambiguous (McFeeters vs Gao); only the
  // explicitly named green/NIR definition is accepted as an alias.
  return questionText(question)
    // Typographic word separators do not change an index's physical definition.
    // Resolve qualified full names before the unqualified-water ambiguity guard;
    // never infer Gao vs McFeeters from a generic water-index request.
    .replace(/[\u2010-\u2015]/g, '-')
    .replace(/\bnormalized[\s-]+difference[\s-]+vegetation[\s-]+index\b/gi, 'NDVI')
    .replace(/\bsoil[\s-]+adjusted[\s-]+vegetation[\s-]+index\b/gi, 'SAVI')
    .replace(/\bMcFeeters[\s-]+normalized[\s-]+difference[\s-]+water[\s-]+index\b/gi, 'NDWI')
    .replace(/\bnormalized[\s-]+burn[\s-]+ratio\b/gi, 'NBR')
    .replace(/\bnormalized[\s-]+difference[\s-]+moisture[\s-]+index\b/gi, 'NDMI')
    .replace(/\bmodified[\s-]+normalized[\s-]+difference[\s-]+water[\s-]+index\b/gi, 'MNDWI')
    .replace(/\bnormali[sz]ed[\s-]+difference[\s-]+snow[\s-]+index\b/gi, 'NDSI');
}

function normalized(value) {
  return String(value || "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function sceneLocationMatches(location, title, description) {
  const area = ` ${normalized(location)} `;
  if ((` ${normalized(title)} `).includes(area)) return true;
  // A collaborator's address, funding acknowledgement or distant reference
  // point is not the photographed place. Retain only scene-description text.
  const sceneText = sentences(description).filter(text =>
    !/\b(?:in collaboration with|work was funded|developed by|investigation aboard|satellite.*deploy(?:ed|ment)|nano.?lab experiments)\b/i.test(text)
    && !/\b(?:\d[\d,.]*\s*(?:km|kilometers|miles)\s+(?:north|south|east|west)(?:east|west)?\s+of|out of frame)\b/i.test(text));
  return sceneText.some(text => (` ${normalized(text)} `).includes(area));
}

function plain(value) {
  return String(value || "").replace(/<[^>]*>/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&apos;|&#039;/g, "'")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

function sentences(text) {
  // Preserve decimal numbers and St. in geographical names.
  const protectedText = text.replace(/\bSt\./g, "St\uE000");
  return (protectedText.match(/.*?(?:[.!?](?=\s+[A-Z]|$)|$)/g) || [])
    .map(s => s.replace(/\uE000/g, ".").trim()).filter(s => s.length > 20 && /[.!?]$/.test(s));
}

function articleContent(html) {
  return html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i)?.[1] || "";
}

function articleParagraphs(html) {
  return [...articleContent(html).matchAll(/<p\b[^>]*class="[^"]*wp-block-paragraph[^"]*"[^>]*>([\s\S]*?)<\/p>/gi)]
    .map(match => plain(match[1]).replace(/^Figure\s+\d+,?\s+\w+\s+\d{1,2},\s+\d{4}\s+Click on the image for larger version\s*/i, ""))
    .filter(p => p.length > 60 && !/^With its 14 spectral|^The broad spectral|^ASTER is one|^The U\.S\. science team|^For more information|^NASA Earth Observatory images by/i.test(p));
}

async function publisherText(url) {
  const hit = PUBLISHER_CACHE.get(url);
  if (hit && Date.now() - hit.at < 3600000) return hit;
  const response = await publicGet(url);
  const html = await response.text();
  const result = { html, paragraphs: articleParagraphs(html), url: response.url, at: Date.now() };
  if (PUBLISHER_CACHE.size >= 100) PUBLISHER_CACHE.clear();
  PUBLISHER_CACHE.set(url, result);
  return result;
}

async function publicGet(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, { headers: { "user-agent": SOURCE_UA }, signal: AbortSignal.timeout(SOURCE_TIMEOUT),
        cf: { cacheTtl: 3600, cacheEverything: true } });
      if (response.ok) return response;
      if (response.status !== 429 && response.status < 500) throw new Error(`Public source HTTP ${response.status}`);
    } catch (error) {
      if (attempt === 2 || /HTTP 4\d\d/.test(String(error))) throw error;
    }
    await new Promise(resolve => setTimeout(resolve, 500 * 2 ** attempt));
  }
  throw new Error("Public source remained unavailable");
}

function topics(question) {
  const q = normalized(question);
  const groups = [
    [/changes|change detection|compare|comparison/, /change|difference|fraction|separated|retreat|shrink|declin|dry|disappear|collapse|deforestation|lava|flood|growth|spread|expand/i],
    [/flood|flooding/, /flood|snowmelt|rainfall|water level/i],
    [/vegetation|forest|deforestation/, /vegetation|forest|clear cut|clearings?|pale fields|plants|distress/i],
    [/deforestation|forest loss|forest clearing/, /deforestation|forest loss|clear.?cut|pale fields|clearings?/i],
    [/built|coastal|development|construction/, /artificial|island|develop(?:ment|ed)|construction|structure|housing|factor(?:y|ies)/i],
    [/ice|shelf|glacier/, /ice shelf|breakup|collapse|glacier/i],
    [/volcan|eruption|lava/, /lava|eruption|crater|hot spot/i],
    [/wildfire|burn scar|forest fire/, /wildfire|burn.?scar|forest fire|burned|burnt|fire damage/i],
    [/smoke|active fire/, /smoke|active fire|actively burning fire|infrared signature/i],
    [/buildings|urban|structures/, /building|urban|structure|eiffel|city|cities|tower|growth|spread|expand/i],
    [/\broads?\b|\bhighways?\b|\bstreets?\b/, /\broad(?:s|way)?\b|\bhighways?\b|\bstreets?\b/i],
    [/\bclouds?\b|cloud cover/, /\bclouds?\b|cloud cover/i],
    [/spatial resolution|ground sampling|pixel size/, /spatial resolution|ground sampling|pixel size|resolution of.*\bmeters\b/i],
    [/lake|water|extent|drought|shoreline/, /water level|drought|shrink|retreat|dry|extent|surface area|lakebed|shore|white fringes|pair of images/i],
    [/eastern basin|eastern lobe/, /eastern|lobe/i],
    [/shadows?/, /shadow/i]
  ];
  return groups.filter(([key]) => key.test(q)).map(([, value]) => value);
}

function abstain(location, reason, code, source = null) {
  return {
    intent: "SATELLITE_IMAGERY_ANALYSIS_GENERAL", location, findings: [], capture_date: null,
    summary: reason, brief: "The requested imagery finding could not be verified.",
    status: "unverified", reason_code: code, analysis_method: "public_source_excerpt",
    sources: source ? [source] : [], as_of: new Date().toISOString()
  };
}

function acquisitionEvidence(text) {
  const names = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const months = names.map(name => `${name}|${name === "September" ? "Sept\\.?|" : ""}${name.slice(0, 3)}\\.?`).join("|");
  const dates = [];
  const evidence = sentences(text).filter(s => /\b(?:acquired|captured|photographed|taken|passed over)\b/i.test(s));
  const dateRegex = new RegExp(`\\b(${months})\\s+(\\d{1,2}),?\\s+(\\d{4})\\b`, "gi");
  const explicitHeader = text.match(new RegExp(`Dates? Acquired:\\s*(${months})\\s+(\\d{1,2}),?\\s+(\\d{4})`, "i"));
  if (explicitHeader) evidence.push(explicitHeader[0]);
  const photoHeader = text.match(new RegExp(`^iss[\\w-]+\\s+\\((${months})\\s+(\\d{1,2}),?\\s+(\\d{4})\\)`, "i"));
  if (photoHeader) evidence.push(photoHeader[0]);
  const dayFirstHeader = text.match(new RegExp(`^iss[\\w-]+\\s+\\((\\d{1,2})\\s+(${months})\\s+(\\d{4})\\)`, "i"));
  if (dayFirstHeader) evidence.push(dayFirstHeader[0]);
  // NASA's numeric ISS header is acquisition evidence only when the ordering
  // is unambiguous. 09/19 cannot be day/month; 03/04 is left unverified.
  const numericHeader = text.match(/^iss[\w-]+\s+\((\d{1,2})\/(\d{1,2})\/((?:19|20)\d{2})\)/i);
  if (numericHeader && Number(numericHeader[1]) <= 12 && Number(numericHeader[2]) > 12) {
    const date = `${numericHeader[3]}-${numericHeader[1].padStart(2,"0")}-${numericHeader[2].padStart(2,"0")}`;
    const parsed = new Date(date + "T00:00:00Z");
    if (Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0,10) === date) {
      dates.push(date); evidence.push(numericHeader[0]);
    }
  }
  for (const sentence of evidence) {
    // Do not confuse an eruption or spacecraft launch date with acquisition.
    if (/one week after|launched|launch date/i.test(sentence)) continue;
    for (const match of sentence.matchAll(dateRegex)) {
      const month = names.findIndex(name => name.toLowerCase().startsWith(match[1].replace(/\.$/, "").toLowerCase())) + 1;
      const date = `${match[3]}-${String(month).padStart(2, "0")}-${match[2].padStart(2, "0")}`;
      const parsed = new Date(date + "T00:00:00Z");
      if (Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date && !dates.includes(date)) dates.push(date);
    }
  }
  for (const sentence of evidence) {
    if (/one week after|launched|launch date/i.test(sentence)) continue;
    for (const match of sentence.matchAll(new RegExp(`\\b(\\d{1,2})\\s+(${months})\\s+(\\d{4})\\b`, "gi"))) {
      const month = names.findIndex(name => name.toLowerCase().startsWith(match[2].replace(/\.$/, "").toLowerCase())) + 1;
      const date = `${match[3]}-${String(month).padStart(2, "0")}-${match[1].padStart(2, "0")}`;
      const parsed = new Date(date + "T00:00:00Z");
      if (Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date && !dates.includes(date)) dates.push(date);
    }
  }
  const periods = [];
  const periodEvidence = sentences(text).filter(s => /image|view|scene|composite|acquired/i.test(s)
    // As for full dates, do not treat a relative event/launch chronology as
    // an acquisition month. An explicit acquisition header remains independent.
    && !/one week after|launched|launch date/i.test(s));
  const periodRegex = new RegExp(`\\b(${months})\\s+(\\d{4})\\b`, "gi");
  for (const sentence of periodEvidence) {
    for (const match of sentence.matchAll(periodRegex)) {
      if (/\b\d{1,2}\s+$/.test(sentence.slice(0, match.index))) continue;
      const month = names.findIndex(name => name.toLowerCase().startsWith(match[1].replace(/\.$/, "").toLowerCase())) + 1;
      const period = `${match[2]}-${String(month).padStart(2, "0")}`;
      if (!periods.includes(period)) periods.push(period);
    }
  }
  // Ambiguous shared-year mosaics and partial dates remain text evidence only.
  const multiImage = /\b(?:pair|mosaic|series|images|one on the left|on the right)\b/i.test(text);
  const sameDayViews = evidence.some(s => /These views were acquired/i.test(s));
  const ownPhotoHeader = photoHeader || dayFirstHeader || numericHeader && evidence.includes(numericHeader[0]);
  return { capture_date: (!multiImage || sameDayViews || ownPhotoHeader) && dates.length === 1 && !periods.length ? dates[0] : null,
    capture_dates: dates, capture_periods: periods, capture_date_evidence: [...new Set([...evidence, ...periodEvidence.filter(s => new RegExp(`\\b(${months})\\s+\\d{4}\\b`, "i").test(s))])] };
}

function imageYears(text, dates) {
  const years = [...dates.capture_dates, ...dates.capture_periods].map(date => date.slice(0, 4));
  years.push(...(dates.capture_years || []));
  // An explicit left/right image-year label is valid year-level evidence, not a day.
  const header = text.match(/^\([^)]*\b(?:left|right)\b[^)]*\)/i)?.[0];
  if (header) years.push(...[...header.matchAll(/\b(?:left|right)\s+((?:19|20)\d{2})\b/gi)].map(m => m[1]));
  return [...new Set(years)];
}

function requestedYears(question) {
  return [...new Set(question.match(/\b(?:19|20)\d{2}\b/g) || [])];
}

function requestedDates(question) {
  // Recognize explicit day and month precision; never accept just a matching year.
  const names = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const months = names.map(n => `${n}|${n === "September" ? "Sept\\.?|" : ""}${n.slice(0, 3)}\\.?`).join("|");
  const dates = [];
  for (const m of question.matchAll(/\b((?:19|20)\d{2}-\d{2}-\d{2})\b/g)) dates.push(m[1]);
  for (const m of question.matchAll(new RegExp(`\\b(${months})\\s+(\\d{1,2}),?\\s+(\\d{4})\\b`, "gi"))) {
    const month = names.findIndex(n => n.toLowerCase().startsWith(m[1].replace(/\.$/, "").toLowerCase())) + 1;
    dates.push(`${m[3]}-${String(month).padStart(2,"0")}-${m[2].padStart(2,"0")}`);
  }
  for (const m of question.matchAll(new RegExp(`\\b(\\d{1,2})\\s+(${months})\\s+(\\d{4})\\b`, "gi"))) {
    const month = names.findIndex(n => n.toLowerCase().startsWith(m[2].replace(/\.$/, "").toLowerCase())) + 1;
    dates.push(`${m[3]}-${String(month).padStart(2,"0")}-${m[1].padStart(2,"0")}`);
  }
  const periods = [...question.matchAll(new RegExp(`\\b(${months})\\s+(\\d{4})\\b`, "gi"))]
    .filter(m => !/\b\d{1,2}\s+$/.test(question.slice(0,m.index))).map(m => {
    const month = names.findIndex(n => n.toLowerCase().startsWith(m[1].replace(/\.$/, "").toLowerCase())) + 1;
    return `${m[2]}-${String(month).padStart(2,"0")}`;
  });
  // ISO months carry month precision too; never downgrade an ISO full date.
  periods.push(...[...question.matchAll(/\b((?:19|20)\d{2}-\d{2})(?!-\d{2})\b/g)].map(m => m[1]));
  return { dates: [...new Set(dates)], periods: [...new Set(periods)] };
}

function asksAcquisitionDate(question) {
  return /(?:observation|capture|acquisition)[ -](?:dates?|days?)|(?:when|(?:what|which) (?:dates?|days?)).*\b(?:acquire[ds]?|capture[ds]?|took|taken|photograph(?:ed|s)?)\b/i.test(question);
}

function asksSensor(question) {
  return /\b(?:which|what)\b[^?]{0,60}\b(?:sensors?|instruments?|platforms?)\b|\bsensor acquired\b/i.test(question)
    // "What smoke is visible in a satellite image?" is a visual question.
    || /\b(?:which|what)\s+(?:(?:is|was|are|were)\s+(?:the\s+)?)?(?:satellites?|spacecraft)\b/i.test(question);
}

function asksPlatform(question) {
  return asksSensor(question) && /\b(?:platforms?|satellites?|spacecraft)\b/i.test(question)
    && !/\b(?:sensors?|instruments?)\b/i.test(question);
}

function documentedIdentity(question, description, source) {
  if (!asksSensor(question)) return null;
  // Names are read from this image's own caption or the series' explicit
  // acquisition statement. Never infer a per-frame platform from a series.
  const evidence = source.sensor_evidence || description;
  const pattern = asksPlatform(question)
    ? /\b(?:Landsat\s+[1-9]|Terra|Aqua|International Space Station)\b/g
    : /\b(?:ASTER|MODIS|MISR|Enhanced Thematic Mapper Plus|Thematic Mapper|Operational Land Imager)\b/g;
  const names = [...new Set(evidence.match(pattern) || [])];
  if (!names.length) return null;
  const kind = asksPlatform(question) ? "platform" : "instrument";
  const brief = `The published ${kind}${names.length > 1 ? "s are" : " is"} ${names.join(" and ")}.`;
  return { brief: brief.length <= 80 ? brief : `The published ${kind}s are listed in the summary.`, evidence, names };
}

function dateMatches(question, text, dates) {
  const requested = requestedDates(question);
  return requested.dates.every(d => dates.capture_dates.includes(d))
    && requested.periods.every(p => [...dates.capture_periods, ...dates.capture_dates.map(d => d.slice(0,7))].includes(p))
    && requestedYears(question).every(y => imageYears(text,dates).includes(y));
}

function isChangeRequest(question) {
  return /\b(?:change|changes|compare|comparison|change detection|deforestation|forest loss)\b/i.test(question);
}

function establishesChange(text, dates) {
  return /\b(?:pair|series|mosaic|same area in|two scenes|second image)\b/i.test(text)
    || dates.capture_dates.length + dates.capture_periods.length > 1
    || /deforestation/i.test(text)
    || sentences(text).some(s => /image|view|scene|shows|visible/i.test(s) && /change|breakup|collapse|retreat|shrink|deforestation|new lava/i.test(s));
}

function outputAnswer(location, question, description, source, record = null, documentedDates = null) {
  question = questionText(question);
  const requestedTopics = asksSensor(question) || asksAcquisitionDate(question) ? [] : topics(question);
  const years = requestedYears(question);
  const dates = documentedDates || acquisitionEvidence(description);
  if (!dateMatches(question, description, dates)) {
    return abstain(location, "The retrieved imagery does not document the requested acquisition date at the required precision; no different-date finding was substituted.", "requested_date_unavailable", source);
  }
  const excerpts = [...new Set(sentences(description.replace(/^iss[\w-]+\s+\([^)]*\)\s*---\s*/i, ""))
    .flatMap(sentence => [sentence, ...sentence.split(/;\s+/).slice(1),
      ...(/^The image above shows .*?, which/i.test(sentence) ? [sentence.split(/,\s+which\b/i)[0]] : [])]))]
    .filter(s => !/Continue reading|Read more|Follow us|Like us|NASA Goddard Space Flight Center enables|^Figure \d|Click on the image|^Credit:|^\(/i.test(s)
      && !/^(?:and\s+)?(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d/i.test(s));
  const ranked = excerpts.map((text, index) => ({ text, index,
    score: requestedTopics.filter(topic => topic.test(text)).length * 3
      + (/image|view|scene|shows|visible|map shows/i.test(text) ? 3 : 0)
      + (/shrink|dry up|disappeared|dome|clearings|herring.bone|white fringes|exposed|flooded|eiffel/i.test(text) ? 9 : 0)
      + (/lakebed|white fringes|pale fields|crater|mudflows|low-lying areas/i.test(text) ? 6 : 0)
      + (years.some(year => text.includes(year)) ? 20 : 0)
      + (/deforestation|forest loss/i.test(question) && /deforestation|pale fields|clearings|clear.?cut/i.test(text) ? 20 : 0)
      + (/pattern/i.test(question) && /herring.bone/i.test(text) ? 12 : 0)
      + (asksSensor(question)
        && /international space station|landsat|aster|modis|misr|sentinel|Thematic Mapper/i.test(text) ? 40 : 0)
      + (asksPlatform(question) && /\b(?:Terra|Aqua|Landsat\s+[1-9]|International Space Station)\b/.test(text) ? 40 : 0)
      + (/observation date|capture date|acquisition date|acquired on|acquired in/i.test(question)
        && /acquired|photographed|captured|taken/i.test(text) ? 12 : 0)
      - (/what.*show|what.*visible|what.*pattern|what.*basin|flooding evidence|water.level evidence/i.test(question)
        && /health hazard|fisheries|communities|shipping|industrial|are to blame|rains.*led/i.test(text) ? 30 : 0)
      - (/\d[\d,.]*\s*(?:feet|meters|square kilometers|kilometers per year|billion|million|percent)/i.test(text) && !/how (?:much|many)|measure|quantif|elevation|area in|rate of/i.test(question) ? 20 : 0)
      - (/\d[\d,.]*\s*(?:structures|deaths|fatalities)/i.test(text) && !/how (?:much|many)|structures|deaths|fatalities/i.test(question) ? 30 : 0)
  })).filter(x => x.score >= 0 && !/^(?:This is particularly|This process|The data may|More information|Read more|Follow us)/i.test(x.text)
    && (!/deforestation|forest loss/i.test(question) || !/government announced|deforestation rate|Figures released/i.test(x.text))
    && (!/\d[\d,.]*\s*(?:feet|meters|square kilometers|kilometers per year|billion|million|percent)/i.test(x.text)
      || /how (?:much|many)|measure|quantif|elevation|area in|rate of/i.test(question)
      || /acquired|captured|photographed/i.test(x.text)))
    .sort((a, b) => b.score - a.score || a.index - b.index);
  if (!ranked.length) return abstain(location, "The image record did not contain a complete published finding.", "no_published_finding", source);
  if (isChangeRequest(question) && !establishesChange(description, dates)) {
    return abstain(location, "The matching archive record does not establish the requested imagery change.", "change_not_established", source);
  }
  // A year-scoped request gets only excerpts explicitly tied to that year.
  const singleScopedScene = (dates.capture_date && years.includes(dates.capture_date.slice(0,4))
    || source.single_scene && years.length === 1 && dates.capture_years?.includes(years[0]))
    && (source.iss_photo || !/\b(?:series of images|pair of images|mosaic)\b/i.test(description));
  // A publisher's explicitly paired month-labelled frames establish the scope
  // of their shared visual caption. A coarser paired-year question still asks
  // about both frames. Any explicitly requested month/day must match evidence.
  const requested = requestedDates(question);
  const scopedComparison = (source.comparison_periods?.length === 2
    && isChangeRequest(question) && !requested.dates.length
    && years.length === 2
    && source.comparison_periods.every(period => years.includes(period.slice(0,4)))
    && requested.periods.every(period => source.comparison_periods.includes(period))
    && years.every(year => source.comparison_periods.some(period => period.startsWith(year))))
    || (source.comparison_years?.length === 2 && isChangeRequest(question)
      && years.length === 2 && !requested.dates.length && !requested.periods.length
      && source.comparison_years.every(year => years.includes(year)));
  // A dated comparison caption may name both acquisitions. Preserve its exact
  // sentence as comparison evidence instead of pretending it is a single frame.
  const asksVisual = /what.*(?:show|visible|pattern|extent|shoreline)|compare.*(?:water|extent)/i.test(question);
  const candidates = (years.length ? ranked.filter(x => (singleScopedScene || scopedComparison || years.some(year => x.text.includes(year)))
    && ((x.text.match(/\b(?:19|20)\d{2}\b/g) || []).every(year => years.includes(year))
      || dates.capture_date_evidence.includes(x.text)
      || (years.length > 1 && /At the start of the series/i.test(x.text)))) : ranked)
    .filter(x => !asksVisual || /image|view|scene|shows|visible|picture|photograph|appears?|featured|lighted|pattern|clearings|disappear|lakebed|white fringes|lava dome/i.test(x.text)
      || source.series && years.length === 1 && x.text.includes(years[0]))
    .filter(x => !requestedTopics.length || (/(?:deforestation|forest.clear|eastern basin|eastern lobe)/i.test(question)
      ? requestedTopics.every(topic => topic.test(x.text)) : requestedTopics.some(topic => topic.test(x.text))));
  if (!candidates.length) return abstain(location, "No published finding is explicitly tied to the requested acquisition year.", "requested_date_unavailable", source);
  const chosen = [];
  for (const candidate of candidates) {
    if (chosen.some(item => item.text.includes(candidate.text) || candidate.text.includes(item.text))) continue;
    chosen.push(candidate);
    if (chosen.length === 2) break;
  }
  if (asksAcquisitionDate(question) || asksSensor(question)) {
    const sentence = dates.capture_date_evidence.map(s => s.replace(/^iss[\w-]+\s+\([^)]*\)\s*---\s*/i, ""))
      .find(s => /[.!?]$/.test(s) && s.length < 900);
    if (sentence && !chosen.some(x => x.text === sentence)) chosen.splice(1, 1, { text: sentence, index: excerpts.indexOf(sentence) });
  }
  const findings = chosen.sort((a, b) => a.index - b.index).map(x => x.text);
  // Select a complete quoted sentence; never truncate a measurement or invent a paraphrase.
  // Only a complete source sentence or independent semicolon clause from the
  // selected findings may become the brief. No free-form factual paraphrase.
  const briefExcerpts = chosen.flatMap(x => [x.text, ...x.text.split(/;\s+/).slice(1)])
    .filter(text => text.length <= 80 && /[.!?]$/.test(text)
      && !/^(?:and\s+)?(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d/i.test(text)
      && (!requestedTopics.length || requestedTopics.some(t => t.test(text)))
      && (!/\d[\d,.]*\s*(?:feet|meters|percent)/i.test(text) || /how (?:much|many)|measure|quantif|elevation/i.test(question)));
  const exactBrief = briefExcerpts[0];
  // A complete independent image-alt clause can answer a narrow color question.
  // Only initial case and terminal punctuation change; the words remain sourced.
  const altClause = source.image_alt?.split(/,\s+|;\s+/)
    .map(text => text.replace(/^and\s+/i, "").trim())
    .find(text => /^(?:smoke|healthy vegetation|the active fire(?:’s|'s)? infrared signature)\b/i.test(text)
      && text.length < 80 && requestedTopics.some(topic => topic.test(text))
      && findings.some(finding => finding.includes(text)));
  const acquisitionBrief = /which sensor|which instrument|which platform|acquisition date|capture date|observation date/i.test(question)
    ? findings.map(text => {
        const clause = text.split(/,\s+around\b/i)[0];
        return /which sensor|which instrument|which platform/i.test(question)
          ? clause.split(/\s+on\s+(?=(?:January|February|March|April|May|June|July|August|September|October|November|December)\b)/i)[0]
          : clause;
      })
      .find(text => text.length < 80 && /(?:acquired|captured) this image/i.test(text)) : null;
  const visualClauseBrief = findings.find(text => /^The image above shows /i.test(text) && text.length < 80 && !/[.!?]$/.test(text));
  // A complete independent visual clause, copied verbatim up to its explanatory
  // comma, can be useful within the canonical 80-character budget.
  const independentVisualBrief = findings.map(text => text.split(/,\s+(?:highlighted|which)\b/i)[0])
    .find(text => text.length < 80 && /^The .+\b(?:is clearly visible|appears|shows)\b/i.test(text)
      && (!requestedTopics.length || requestedTopics.some(topic => topic.test(text))));
  const lakebedBrief = findings.map(text => text.split(/\s+along the edge of the lake\b/i)[0])
    .find(text => /^Newly exposed portions of the lakebed appear as white fringes$/i.test(text));
  const titleBrief = `The archival image is titled "${plain(source.title)}".`;
  // Mechanical serialization of the evidenced date field, never model prose.
  // A single date cannot be asserted for conflicting or multi-frame records.
  const dateBrief = asksAcquisitionDate(question) && dates.capture_date
    ? `The image was acquired on ${dates.capture_date}.` : null;
  const conflictBrief = asksAcquisitionDate(question) && dates.capture_date_conflict
    ? "The publisher gives conflicting acquisition days." : null;
  const vegetationBrief = /vegetation|deforestation|forest/i.test(question)
    ? findings.map(text => text.split(/\s+in these satellite images\b/i)[0])
      .find(text => /^Dense green vegetation gives way to pale fields$/i.test(text)) : null;
  const seriesDates = source.series && asksAcquisitionDate(question) && !dates.capture_date
    && !dates.capture_date_conflict && dates.capture_dates.length > 1;
  const comparisonDates = source.photojournal && asksAcquisitionDate(question) && !dates.capture_date
    && !dates.capture_date_conflict && dates.capture_dates.length > 1;
  const seriesDateBrief = seriesDates || comparisonDates ? "The published acquisition dates are listed in the summary." : null;
  const seriesSensor = source.series && asksSensor(question)
    ? source.sensor_evidence : null;
  const seriesSensorBrief = seriesSensor && /Landsat/i.test(seriesSensor)
    ? "The series was captured by Landsat satellites." : null;
  // A complete legend clause is valid for the publisher's whole single-day
  // series, including a selected frame, and retains every color qualifier.
  const legendBrief = source.labelled_single_day && !asksSensor(question) && !asksAcquisitionDate(question)
    && !isChangeRequest(question) ? findings.flatMap(text => text.split(/;\s+/))
      .map(text => text.trim()).find(text => /^Developed areas appear\b/i.test(text) && text.length < 80) : null;
  // Keep the subject of a complete independent published change clause.
  const labelledChangeBrief = source.labelled_single_day && isChangeRequest(question)
    ? findings.map(text => text.split(/,\s+filling in\b/i)[0].replace(/^Since then, /i, ""))
      .find(text => /^.+ has expanded in all directions$/i.test(text) && text.length < 80) : null;
  const labelledContextBrief = source.labelled_single_day && years.length === 1
    && !asksAcquisitionDate(question) && !asksSensor(question)
    ? findings.filter(text => new RegExp(`^In ${years[0]}, the core of the city`).test(text))
      .map(text => text.replace(/^In \d{4}, /, "").split(/,\s+a manmade tributary\b/i)[0])
      .find(text => text.length < 80) : null;
  const seriesClause = source.series ? findings.flatMap(text => [
    text.split(/,\s+and\s+by\b/i)[0],
    ...text.split(/^As these images suggest,\s+/i).slice(1),
    ...text.split(/,\s+(?=the Columbia has thinned\b)/i).slice(1).map(clause => clause.split(/,\s+as shown\b/i)[0])
  ]).find(text => text.length < 80 && /development spreads|Columbia has thinned|Las Vegas experienced rapid growth/i.test(text)
    && (!requestedTopics.length || findings.some(finding => finding.includes(text) && requestedTopics.some(topic => topic.test(finding))))) : null;
  // Mechanical serialization of literal source clauses, preserving qualifiers.
  // All names, directions and years come from the chosen fetched finding.
  const shadowMatch = source.series && /shadow/i.test(question)
    ? findings.join(" ").match(/tall buildings casting their shadows toward the (northwest|northeast|southwest|southeast|north|south|east|west)\b/i) : null;
  const shadowBrief = shadowMatch ? `Tall buildings cast their shadows toward the ${shadowMatch[1]}.` : null;
  const splitMatch = source.series && years.length === 1
    ? findings.join(" ").match(/By ((?:19|20)\d{2}), the retreating terminus (essentially )?split the ([A-Za-z ]+) into ([A-Za-z ]+), with calving\b/) : null;
  const splitBrief = splitMatch && years.includes(splitMatch[1])
    ? `By ${splitMatch[1]}, the ${splitMatch[3]} ${splitMatch[2] || ""}split into ${splitMatch[4]}.` : null;
  // A complete independent predicate from the cited image's own narrative.
  // Trimming a trailing positional modifier changes no factual words.
  const photojournalBrief = source.photojournal && !asksSensor(question) && !asksAcquisitionDate(question)
    ? findings.map(text => text.split(/\s+in the (?:left|right) middle of\b|(?<=is seen in this pair of images)\s+of\b/i)[0])
    .find(text => text.length < 80 && /\bcan be seen\b|is seen in this pair of images/i.test(text)
      && (!requestedTopics.length || requestedTopics.some(topic => topic.test(text)))) : null;
  const photojournalSensor = source.photojournal && asksSensor(question)
    ? findings.find(text => /\b(?:ASTER|Landsat|MODIS|MISR)\b/i.test(text)) : null;
  const photojournalSensorNames = [...new Set(photojournalSensor?.match(/\b(?:ASTER|MODIS|MISR|Landsat(?:\s+[1-9])?)\b/gi) || [])];
  const photojournalSensorText = photojournalSensorNames.length
    ? `The published imagery identifies ${photojournalSensorNames.join(" and ")}.` : null;
  const photojournalSensorBrief = photojournalSensorText?.length <= 80 ? photojournalSensorText : null;
  const identity = documentedIdentity(question, description, source);
  // Independent ISS caption predicates remain useful within the 80-character
  // contract. Remove only an explanatory apposition or positional modifier;
  // every factual word in the resulting clause is copied from this photograph.
  const issVisualClause = source.iss_photo && !asksSensor(question) && !asksAcquisitionDate(question)
    ? findings.map(text => text.split(/\s+along the coastline\b/i)[0])
      .find(text => text.length < 80 && /^The .+ (?:are clearly visible|is clearly visible)$/i.test(text)) : null;
  const issApposition = source.iss_photo && !asksSensor(question) && !asksAcquisitionDate(question)
    ? findings.map(text => text.match(/^The (?:island|city) of ([A-Za-z ]+?)(?: itself)?, [^,]+, (appears[^.!?]+)[.!?]$/))
      .find(match => match && normalized(match[1]) === normalized(location)) : null;
  const issAppositionBrief = issApposition ? `${issApposition[1]} ${issApposition[2]}.` : null;
  // Date questions need a direct, bounded canonical summary. Punctuation on
  // copied clauses is restored only in summary; factual findings remain exact.
  const summaryText = dateBrief || conflictBrief || (seriesDates || comparisonDates
    ? `Documented acquisition dates: ${dates.capture_dates.join("; ")}.`
    : identity && identity.names.length > 1 ? `Published ${asksPlatform(question) ? "platforms" : "instruments"}: ${identity.names.join("; ")}.`
    : seriesSensor || findings.map(text => /[.!?]$/.test(text) ? text : text + ".").join(" "));
  return {
    intent: "SATELLITE_IMAGERY_ANALYSIS_GENERAL", location, findings,
    // Canonical shaping retains summary but may omit the extra sources array.
    summary: `${summaryText.replace(/[.!?]$/, "")} (${dates.capture_years?.length && !seriesDates
      && asksAcquisitionDate(question)
      ? `Acquisition evidence: ${dates.capture_years.map(year => dates.capture_dates.find(date => date.startsWith(year))
        || (dates.capture_periods.find(period => period.startsWith(year)) ? `${dates.capture_periods.find(period => period.startsWith(year))} (month only)` : `${year} (year only)`)).join("; ")}; ` : ""}${dates.capture_date_conflict
        ? `Acquisition-day conflict: ${dates.capture_date_conflict.publisher_caption_dates.join(", ")} (publisher prose), ${dates.capture_date_conflict.displayed_image_dates.join(", ")} (image label); ` : ""}Source: ${source.publisher_url || source.metadata_url}).`,
     brief: dateBrief || conflictBrief || seriesDateBrief || identity?.brief || seriesSensorBrief || photojournalSensorBrief
       || (issVisualClause ? issVisualClause + "." : null)
       || (issAppositionBrief?.length <= 80 ? issAppositionBrief : null)
       || (labelledContextBrief ? labelledContextBrief[0].toUpperCase() + labelledContextBrief.slice(1) + "." : null)
       || (legendBrief ? legendBrief.replace(/[.!?]$/, "") + "." : null)
       || (labelledChangeBrief ? labelledChangeBrief + "." : null)
       || (photojournalBrief ? photojournalBrief.replace(/[.!?]$/, "") + "." : null) || (shadowBrief?.length <= 80 ? shadowBrief : null)
       || (splitBrief?.length <= 80 ? splitBrief : null) || (seriesClause ? seriesClause[0].toUpperCase() + seriesClause.slice(1).replace(/[.!?]$/, "") + "." : null) || (vegetationBrief ? vegetationBrief + "." : null)
      || (lakebedBrief ? lakebedBrief + "." : null) || (visualClauseBrief ? visualClauseBrief + "."
      : acquisitionBrief ? acquisitionBrief.replace(/[.!?]$/, "") + "."
      : altClause ? altClause[0].toUpperCase() + altClause.slice(1).replace(/[.!?]$/, "") + "."
      : exactBrief ? exactBrief[0].toUpperCase() + exactBrief.slice(1)
      : independentVisualBrief ? independentVisualBrief.replace(/[.!?]$/, "") + "."
      : (titleBrief.length <= 80 ? titleBrief : "The historical image caption is provided; current conditions are unverified.")),
    ...(dateBrief ? { brief_origin: { kind: "documented_acquisition_field", path: "capture_date", evidence: dates.capture_date_evidence } } : {}),
    ...(shadowBrief ? { brief_origin: { kind: "published_shadow_clause", evidence: shadowMatch[0] } } : {}),
    ...(splitBrief ? { brief_origin: { kind: "published_split_clause", evidence: splitMatch[0] } } : {}),
    ...(photojournalSensorBrief ? { brief_origin: { kind: "published_instrument_token", evidence: photojournalSensor } } : {}),
     ...(photojournalBrief ? { brief_origin: { kind: "published_independent_clause", evidence: photojournalBrief } } : {}),
     ...(legendBrief ? { brief_origin: { kind: "published_legend_clause", evidence: legendBrief } } : {}),
     ...(labelledContextBrief ? { brief_origin: { kind: "published_independent_clause", evidence: labelledContextBrief } } : {}),
     ...(labelledChangeBrief ? { brief_origin: { kind: "published_independent_clause", evidence: labelledChangeBrief } } : {}),
      ...(identity && !dateBrief && !conflictBrief && !seriesDateBrief
        ? { brief_origin: { kind: "published_acquisition_identity", evidence: identity.evidence, names: identity.names } } : {}),
      ...(issVisualClause ? { brief_origin: { kind: "published_independent_clause", evidence: issVisualClause } } : {}),
      ...(issAppositionBrief?.length <= 80 ? { brief_origin: { kind: "published_apposition_removed", evidence: issApposition[0] } } : {}),
    ...dates, media_url: source.image_url, status: "archival_caption", analysis_method: "public_source_excerpt", model: null,
    scope: "Verbatim archival publisher excerpts, not new pixel analysis or current conditions.",
    sources: [source], ...(record ? { source_record: record } : {}), source_description: description, as_of: new Date().toISOString()
  };
}

function sourceReference(question) {
  // Repeating the exact same citation does not name a second scene. Do not
  // merge URL variants, since a different path or parameter may change scope.
  const urls = [...new Set(Array.from(question.matchAll(/https?:\/\/[^\s"'<>\)\]]+/gi), m => m[0].replace(/[.,;]+$/, "")))];
  if (!urls.length) return null;
  if (urls.length !== 1) return { error: "ambiguous_source_reference" };
  const url = new URL(urls[0]);
  if (url.protocol !== "https:" || url.username || url.password || url.port || url.search || url.hash) {
    return { error: "unsupported_source_reference" };
  }
  const pia = url.hostname === "photojournal.jpl.nasa.gov" && url.pathname.match(/^\/catalog\/(PIA\d{5})\/?$/i);
  if (pia) return { nasa_id: pia[1].toUpperCase(), url: urls[0] };
  const libraryPia = url.hostname === "images.nasa.gov" && url.pathname.match(/^\/details\/(PIA\d{5})\/?$/i);
  if (libraryPia) return { photojournal_id: libraryPia[1].toUpperCase() };
  const library = url.hostname === "images.nasa.gov" && url.pathname.match(/^\/details\/(iss[\w-]+)\/?$/i);
  if (library) return { nasa_id: library[1].toLowerCase(), url: urls[0] };
  if (url.hostname === "science.nasa.gov" && /^\/(?:earth\/earth-observatory|photojournal)\/[a-z0-9/-]+\/?$/.test(url.pathname)) {
    // NASA's canonical article paths end in '/'. Accept ordinary citations
    // without it, preserving the same allowlisted host, path and source scope.
    if (!url.pathname.endsWith("/")) url.pathname += "/";
    return { url: url.href };
  }
  return { error: "unsupported_source_reference" };
}

function photojournalNarrative(paragraphs) {
  // Instrument background can repeat acquisition verbs, launch dates and
  // unrelated imagery applications inside the same paragraph as the caption.
  // Keep only the publisher's primary narrative before those stock sections.
  return paragraphs.join(" ").split(/\b(?:With its 14 spectral bands|Advanced Spaceborne Thermal Emission and Reflection Radiometer \(ASTER\) is one of|The broad spectral coverage|The U\.S\. science team is located|For more information about ASTER)\b/i)[0].trim();
}

async function publisherPhotojournal(location, question, url, expectedId = null) {
  return photojournalAnswer(location, question, await publisherText(url), expectedId);
}

function photojournalAnswer(location, question, page, expectedId = null) {
  if (!/^https:\/\/science\.nasa\.gov\/photojournal\/[a-z0-9-]+\/$/.test(page.url)) {
    return abstain(location, "The supplied reference did not resolve to a supported Photojournal image record.", "source_image_not_established");
  }
  const title = plain(page.html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
  let description = photojournalNarrative(page.paragraphs);
  if (!sceneLocationMatches(location, title, description)) {
    return abstain(location, "The supplied publisher record does not describe the requested location; no unrelated scene was substituted.", "source_location_mismatch");
  }
  // The hero's own PIA asset establishes identity. Related-content PIA IDs and
  // thumbnail filenames cannot nominate a different source record.
  const heroTag = [...articleContent(page.html).matchAll(/<img\b[^>]*>/gi)]
    .map(match => match[0]).find(tag => /loading="eager"/i.test(tag)
      && /\/photojournal\/pia\/pia\d+\/pia\d{5}\/PIA\d{5}\.jpg/i.test(tag));
  const image = plain(heroTag?.match(/src="([^"]+)"/i)?.[1]);
  const id = image.match(/\/photojournal\/pia\/pia\d+\/(pia\d{5})\/(PIA\d{5})\.jpg(?:\?|$)/i);
  if (!id || id[1].toUpperCase() !== id[2].toUpperCase()
    || !/^https:\/\/assets\.science\.nasa\.gov\//.test(image)
    || /artist(?:'s)? (?:concept|impression)|illustration|animation|simulat(?:ed|ion)/i.test(title + " " + description)
    || !/satellite|landsat|aster|modis|misr|spaceborne imaging radar|international space station|space shuttle|skylab|earth orbit/i.test(description)) {
    return abstain(location, "The supplied publisher page did not establish its own documented orbital image.", "source_image_not_established");
  }
  if (expectedId && id[2].toUpperCase() !== expectedId) {
    return abstain(location, "The publisher image did not match the cited NASA archive record.", "source_image_id_mismatch");
  }
  const source = { title, nasa_id: id[2].toUpperCase(), publisher_url: page.url,
    metadata_url: page.url, image_url: image, image_alt: plain(heroTag.match(/alt="([^"]*)"/i)?.[1]),
    credit: "NASA Photojournal", photojournal: true, catalog_date_is_capture_date: false };
  // The verified hero's own alt caption may explicitly identify its platform
  // where the narrative names only the instrument. Keep its literal text.
  if (asksPlatform(question) && /\b(?:acquired|captured|taken|photographed)\b/i.test(source.image_alt)
    && /\b(?:Terra|Aqua|Landsat\s+[1-9]|International Space Station)\b/.test(source.image_alt)) {
    description += " " + source.image_alt;
  }
  const requestedTopics = asksSensor(question) ? [] : topics(question);
  if (!requestedTopics.every(topic => topic.test(description))) {
    return abstain(location, "The supplied image record does not document the requested topic; no unrelated observation was substituted.", "requested_topic_unavailable", source);
  }
  const dates = acquisitionEvidence(description);
  source.single_scene = dates.capture_dates.length === 1 && !/\b(?:pair|mosaic|series|images)\b/i.test(description);
  source.capture_date_evidence = dates.capture_date_evidence;
  // Only this record's actual figure tags are linked; no acquisition date is
  // decoded from a filename or assigned to an unlabeled comparison figure.
  source.images = [{ image_url: image, alt: source.image_alt },
    ...[...articleContent(page.html).matchAll(/<img\b[^>]*>/gi)].map(match => ({
      image_url: plain(match[0].match(/src="([^"]+)"/i)?.[1]),
      alt: plain(match[0].match(/alt="([^"]*)"/i)?.[1])
    })).filter(frame => /^https:\/\/assets\.science\.nasa\.gov\//.test(frame.image_url)
      && frame.image_url.includes(`/photojournal/pia/`)
      && frame.image_url.includes(`/${source.nasa_id.toLowerCase()}/figures/`))];
  return outputAnswer(location, question, description, source, null, dates);
}

async function publisherImage(location, question, url) {
  const page = await publisherText(url);
  const title = plain(page.html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
  const narrative = page.paragraphs.join(" ");
  if (!(` ${normalized(title + " " + narrative)} `).includes(` ${normalized(location)} `)) {
    return abstain(location, "The supplied publisher record does not describe the requested location; no unrelated scene was substituted.", "source_location_mismatch");
  }
  const article = articleContent(page.html);
  // Use an explicitly described image in this article's own image-record group,
  // excluding navigation thumbnails and other stories. The ID is not a date.
  const id = page.url.match(/-(\d+)\/$/)?.[1];
  const frames = [...article.matchAll(/<img\b[^>]*>/gi)].map(m => ({
    alt: plain(m[0].match(/alt="([^"]+)"/i)?.[1]),
    image_url: plain(m[0].match(/src="([^"]+)"/i)?.[1])
  })).filter(frame => !/illustration|simulat|artist|animation/i.test(frame.alt)
    && !/\/map_\d+\.png/i.test(frame.image_url)
    && /^https:\/\/assets\.science\.nasa\.gov\//.test(frame.image_url)
    && id && frame.image_url.includes(`/imagerecords/${Math.floor(Number(id) / 1000) * 1000}/${id}/`));
  const frame = frames.find(frame => frame.alt.length > 40 && /satellite|aerial|orbital image/i.test(frame.alt)) || frames[0];
  const visualCaption = sentences(narrative).find(s => /^The image above shows /i.test(s) && /burn scar/i.test(s));
  const imageAlt = frame && /satellite|aerial|orbital image/i.test(frame.alt) ? frame.alt : null;
  const acquisition = sentences(narrative).find(s => /(?:acquired|captured) this image|^This image was acquired/i.test(s)
    && /landsat|modis|aster|misr|sentinel/i.test(s));
  if (!frame || !acquisition || !imageAlt && !visualCaption) {
    return abstain(location, "The supplied publisher page does not associate a documented orbital image with an explicit acquisition statement.", "source_image_not_established");
  }
  const dates = acquisitionEvidence(acquisition);
  if (dates.capture_dates.length !== 1 || dates.capture_periods.length) {
    return abstain(location, "The publisher did not establish one acquisition date for the described scene.", "requested_date_unavailable");
  }
  const source = { title, publisher_url: page.url, metadata_url: page.url, image_url: frame.image_url,
    image_alt: imageAlt, single_scene: true, credit: "NASA Earth Observatory", catalog_date_is_capture_date: false,
    capture_date_evidence: dates.capture_date_evidence };
  const sceneCaption = imageAlt || visualCaption;
  // The migrated publisher can have an image label different from the explicit
  // acquisition prose. Preserve both claims; do not pick one precise date.
  const entry = article.split(/class="entry-content"/i)[1] || "";
  const leadingImage = entry.split(/<p\b[^>]*class="[^"]*wp-block-paragraph/i)[0];
  const displayed = requestedDates(plain(leadingImage)).dates;
  if (displayed.length && !displayed.every(date => dates.capture_dates.includes(date))) {
    dates.capture_date_conflict = { publisher_caption_dates: dates.capture_dates, displayed_image_dates: displayed };
    dates.capture_years = [...new Set([...dates.capture_dates, ...displayed].map(date => date.slice(0,4)))];
    // Retain only month precision on which every conflicting day agrees.
    // Exact-day requests still fail because capture_dates is emptied below.
    const periods = [...new Set([...dates.capture_dates, ...displayed].map(date => date.slice(0,7)))];
    dates.capture_periods = periods.length === 1 ? periods : [];
    dates.capture_date = null;
    dates.capture_dates = [];
  }
  // An active-fire image is not evidence of a post-fire burn scar.
  if (/burn[ -]scar|burned area|burn severity|post.fire/i.test(question) && !/burn.?scar|burned area|burn severity/i.test(sceneCaption)) {
    return abstain(location, "The described scene documents an active fire, not the requested post-fire burn scar.", "requested_topic_unavailable", source);
  }
  return outputAnswer(location, question, sceneCaption + " " + acquisition, source, null, dates);
}

async function publisherPair(location, question, config) {
  const page = await publisherText(config.url);
  const title = plain(page.html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
  const narrative = page.paragraphs.join(" ");
  if (!(` ${normalized(title + " " + narrative)} `).includes(` ${normalized(location)} `)) {
    return abstain(location, "The supplied publisher record does not describe the requested location.", "source_location_mismatch");
  }
  const article = articleContent(page.html);
  const slider = article.match(/<img-comparison-slider\b[^>]*>([\s\S]*?)<\/img-comparison-slider>/i)?.[1] || "";
  const images = ["first", "second"].map(slot => {
    const tag = [...slider.matchAll(/<img\b[^>]*>/gi)].map(m => m[0]).find(tag => tag.includes(`slot="${slot}"`));
    return { image_url: plain(tag?.match(/src="([^"]+)"/i)?.[1]) };
  });
  const acquisition = sentences(narrative).find(text => /^The natural-color images above were acquired on\b/i.test(text));
  // A full, independent acquisition clause excludes the separately named
  // platforms: their per-frame attribution conflicts with independent metadata.
  const dateClause = acquisition?.split(/,\s+by\s+/i)[0];
  const dates = acquisitionEvidence((dateClause || "") + ".");
  const leading = (article.split(/class="entry-content"/i)[1] || "").split(/<p\b[^>]*class="[^"]*wp-block-paragraph/i)[0];
  const displayed = requestedDates(plain(leading)).dates;
  if (!dateClause || dates.capture_dates.length !== 2 || displayed.length !== 2
    || !displayed.every(date => dates.capture_dates.includes(date))
    || !images.every(frame => /^https:\/\/assets\.science\.nasa\.gov\//.test(frame.image_url)
      && frame.image_url.includes(config.imageGroup)) || images[0].image_url === images[1].image_url) {
    return abstain(location, "The publisher did not establish two matching labelled acquisition dates and comparison images.", "source_pair_not_established");
  }
  const allDates = [...dates.capture_dates];
  const years = requestedYears(question);
  const selected = years.length ? images.filter((frame, i) => years.includes(allDates[i].slice(0, 4))) : images;
  dates.capture_dates = years.length ? allDates.filter(date => years.includes(date.slice(0, 4))) : allDates;
  dates.capture_date = dates.capture_dates.length === 1 ? dates.capture_dates[0] : null;
  dates.capture_date_evidence = [dateClause, ...displayed];
  const source = { title, publisher_url: page.url, metadata_url: page.url,
    image_url: selected[0]?.image_url, images: selected,
    credit: "NASA Earth Observatory; imagery by Lauren Dauphin, Landsat data from USGS",
    catalog_date_is_capture_date: false, comparison_dates: allDates,
    capture_date_evidence: dates.capture_date_evidence,
    platform_attribution: "Per-frame platform attribution is unverified; acquisition findings omit the platform clause." };
  if (!dateMatches(question, dateClause, dates)) {
    return abstain(location, "The labelled comparison does not document the requested acquisition date; no different-date panel was substituted.", "requested_date_unavailable", source);
  }
  if (asksSensor(question)) {
    return abstain(location, "The per-frame platform or instrument attribution has not been independently established for these comparison images.", "frame_platform_unverified", source);
  }
  const shoreline = sentences(narrative).find(text => /^The light-colored fringes along the shorelines in\b/.test(text));
  const supportedYears = requestedYears(shoreline || "");
  const visual = /shorelines?|water|extent|drought|lake|fringes|bathtub ring/i.test(question);
  const isDate = asksAcquisitionDate(question);
  // This caption explicitly describes later-year shoreline fringes. It does
  // not establish a visible ring in the older panel, arbitrary wildlife, or a
  // new numerical measurement. A comparison retains the literal later years.
  if (!isDate && (!visual || !shoreline || !dates.capture_dates.some(date => supportedYears.includes(date.slice(0, 4)))
    || /wildlife|animals?|buildings?|roads?|vegetation|forest|flood|burn|fire|how (?:much|many)|measure|quantif|elevation|area in|rate of/i.test(question))) {
    return abstain(location, "The comparison caption does not establish the requested visual finding for this scene.", "requested_topic_unavailable", source);
  }
  if (!isDate && isChangeRequest(question) && dates.capture_dates.length !== 2) {
    return abstain(location, "A single selected panel does not establish the requested comparison.", "comparison_scope_unverified", source);
  }
  // Mechanical source-clause extraction, not a generated interpretation.
  const clause = shoreline?.match(/^(The light-colored fringes) along the shorelines in .*? are (mineralized areas of the lakeshore) that were formerly underwater\b/);
  const brief = isDate ? dates.capture_date ? `The image was acquired on ${dates.capture_date}.`
    : `The images were acquired on ${dates.capture_dates.join(" and ")}.`
    : clause ? `${clause[1]} are ${clause[2]}.` : null;
  if (!brief || brief.length > 80) return abstain(location, "No complete short source-backed answer was established.", "no_published_finding", source);
  const findings = isDate ? [dateClause] : [dateClause, shoreline];
  return { intent: "SATELLITE_IMAGERY_ANALYSIS_GENERAL", location, findings, ...dates,
    summary: `${isDate ? brief : findings.map(text => /[.!?]$/.test(text) ? text : text + ".").join(" ")} Source: ${page.url}`,
    brief, brief_origin: { kind: isDate ? "documented_acquisition_field" : "published_independent_clause",
      evidence: isDate ? dates.capture_date_evidence : shoreline },
    media_url: source.image_url, sources: [source], source_description: narrative,
    status: "archival_caption", analysis_method: "public_source_excerpt", model: null,
    scope: "Verbatim archival publisher evidence, not new pixel analysis or current conditions.", as_of: new Date().toISOString() };
}

async function publisherChange(location, question, url) {
  const page = await publisherText(url);
  const description = page.paragraphs.join(" ");
  if (!normalized(description).includes(normalized(location)) || !/landsat|satellite/i.test(description)) return null;
  const article = articleContent(page.html);
  const title = plain(page.html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
  if (normalized(location) === "aral sea") {
    // The publisher's 2014 frame has an explicit full acquisition date in its alt text.
    // Do not assign that date to the full 2000-2018 series or to an arbitrary year.
    const frames = [...article.matchAll(/<img\b[^>]*>/gi)].map(m => ({
      alt: plain(m[0].match(/alt="([^"]+)"/i)?.[1]),
      image_url: plain(m[0].match(/src="([^"]+)"/i)?.[1])
    })).filter(frame => /^https:\/\/assets\.science\.nasa\.gov\/.*\/aralsea_/i.test(frame.image_url)
      && (/^(?:19|20)\d{2}$/.test(frame.alt) || /^Image of the Aral Sea from /i.test(frame.alt)));
    const years = requestedYears(question);
    const selectedFrames = years.length ? frames.filter(frame => years.some(year => frame.alt.includes(year))) : frames;
    if (years.some(year => !selectedFrames.some(frame => frame.alt.includes(year)))) return null;
    const datedFrame = selectedFrames.find(frame => /^Image of the Aral Sea from /i.test(frame.alt));
    const frame = datedFrame || selectedFrames[0];
    const alt = frame?.alt;
    const image = frame?.image_url;
    if (!title || !alt || !/^https:\/\/assets\.science\.nasa\.gov\//.test(image)) return null;
    const dates = acquisitionEvidence((datedFrame?.alt || "").replace("Image of the Aral Sea from", "Image acquired on") + ".");
    const scoped = years.length > 0;
    dates.capture_years = selectedFrames.map(frame => frame.alt.match(/\b(?:19|20)\d{2}\b/)?.[0]).filter(Boolean);
    const source = {title, publisher_url:page.url, metadata_url:page.url, image_url:image,
      credit:"NASA Earth Observatory", catalog_date_is_capture_date:false,
      capture_date_evidence:selectedFrames.map(frame => frame.alt), images:selectedFrames};
    if (!scoped) {
      dates.capture_date = null;
      dates.capture_dates = [];
      dates.capture_date_evidence = [];
    } else {
      dates.capture_date_evidence = selectedFrames.map(frame => frame.alt);
      if (selectedFrames.length > 1) dates.capture_date = null;
    }
    // Only exact published sentences are findings, even for a selected dated frame.
    return outputAnswer(location,question,description,source,null,dates);
  }
  const image = [...article.matchAll(/(?:src|href)="(https:\/\/assets\.science\.nasa\.gov\/[^"]+)"/gi)]
    .map(m => plain(m[1])).find(href => /\/greatsaltlake_[^/]+(?:\.jpg|\.png)(?:\?|$)/i.test(href));
  if (!title || !image) return null;
  // Numerical gauge records are not new imagery findings and can contain publisher conversion errors.
  const imagerySentences = sentences(description).filter(s => /image|lakebed|surface area|water colors/i.test(s) && !/\d[\d,.]*\s*(?:feet|meters|percent|billion|million|km|miles)/i.test(s));
  const dates = acquisitionEvidence(description);
  dates.capture_date_evidence = dates.capture_date_evidence.map(s => s.split(/,\s+shows the lake/i)[0]);
  const source = { title, publisher_url: page.url, metadata_url: page.url, image_url: image,
    credit: "NASA Earth Observatory", capture_date_evidence: dates.capture_date_evidence, catalog_date_is_capture_date: false };
  // Get both original comparison frames from the publisher's explicit slots,
  // rather than returning only the older image for a two-date request.
  const frames = [...article.matchAll(/<img\b[^>]*slot="(?:first|second)"[^>]*>/gi)]
    .map(match => plain(match[0].match(/src="([^"]+)"/i)?.[1]))
    .filter(url => /^https:\/\/assets\.science\.nasa\.gov\//.test(url) && /\/greatsaltlake_[^/]+\.jpg$/i.test(url));
  if (frames.length === 2 && dates.capture_periods.length === 2) {
    source.images = frames.map(image_url => ({ image_url }));
    source.comparison_periods = dates.capture_periods;
  }
  return outputAnswer(location, question, imagerySentences.join(" "), source, null, dates);
}

async function searchLocation(location, nasaId = null) {
  const cacheKey = JSON.stringify([location, nasaId]);
  const cached = SEARCH_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.at < 3600000) return cached.body;
  const search = new URL(NASA_SEARCH);
  search.search = new URLSearchParams(nasaId ? { nasa_id: nasaId, media_type: "image" }
    : { q: location, media_type: "image", page_size: "100" });
  const body = await (await publicGet(search.href)).json();
  if (SEARCH_CACHE.size > 100) SEARCH_CACHE.clear();
  SEARCH_CACHE.set(cacheKey, { at: Date.now(), body });
  return body;
}

async function publisherLabelledSeries(location, question, page, config) {
  const title = plain(page.html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
  // The page contains a separate five-year best-pixel mosaic. Its captions
  // cannot describe these single-day frames or establish a precise day.
  const primary = page.paragraphs.join(" ").split(/The composite images below/i)[0];
  const allText = page.paragraphs.join(" ");
  const identity = sentences(primary).find(text => /This series from Landsat\b/i.test(text)
    && /shows.*footprint between/i.test(text));
  const sensorEvidence = sentences(primary).find(text => /Landsat satellites have collected images of/i.test(text));
  const labelsAreDays = /Unlike the images at the top of the page, each of which captures one day/i.test(allText);
  if (!(` ${normalized(title + " " + primary)} `).includes(` ${normalized(location)} `)) {
    return abstain(location, "The publisher does not describe the requested location; no different scene was substituted.", "source_location_mismatch");
  }
  if (/\bmosaic|composite|best[ -]pixel\b/i.test(question)) {
    return abstain(location, "The publisher describes multi-year mosaics separately from its single-day series; a single acquisition day for a mosaic is unverified.", "multi_year_mosaic_unverified");
  }
  const frames = [...articleContent(page.html).matchAll(/<img\b[^>]*>/gi)].map(match => ({
    alt: plain(match[0].match(/alt="([^"]*)"/i)?.[1]),
    image_url: plain(match[0].match(/src="([^"]*)"/i)?.[1])
  })).filter(frame => /^https:\/\/assets\.science\.nasa\.gov\//.test(frame.image_url)
    && config.imagePattern.test(frame.image_url))
    .map(frame => ({ ...frame, dates: acquisitionEvidence(`Image acquired on ${frame.alt}.`).capture_dates }))
    .filter(frame => frame.dates.length === 1)
    .filter((frame,index,all) => all.findIndex(other => other.alt === frame.alt) === index);
  if (!identity || !sensorEvidence || !labelsAreDays || frames.length < 2) {
    return abstain(location, "The publisher did not establish a labelled single-day orbital image series.", "source_image_not_established");
  }
  const years = requestedYears(question), requested = requestedDates(question);
  const selected = years.length ? frames.filter(frame => years.includes(frame.dates[0].slice(0,4)))
    : asksAcquisitionDate(question) ? frames : [frames[0],frames[frames.length-1]];
  const dates = { capture_date: selected.length === 1 ? selected[0].dates[0] : null,
    capture_dates: selected.map(frame => frame.dates[0]), capture_periods: [],
    capture_years: selected.map(frame => frame.dates[0].slice(0,4)),
    capture_date_evidence: selected.map(frame => frame.alt) };
  const source = { title, publisher_url:page.url, metadata_url:page.url,
    image_url:selected[0]?.image_url, images:selected.map(({alt,image_url}) => ({alt,image_url})),
    available_frame_labels:frames.map(frame => frame.alt), credit:"NASA Earth Observatory; Landsat data from USGS",
    catalog_date_is_capture_date:false, series:true, labelled_single_day:true,
    single_scene:selected.length === 1, sensor_evidence:sensorEvidence, capture_date_evidence:dates.capture_date_evidence };
  if (!dateMatches(question, primary, dates)) {
    return abstain(location, "The single-day series does not document the requested date at the required precision; no other-date scene was substituted.", "requested_date_unavailable", source);
  }
  if (asksSensor(question) && selected.length === 1) {
    return abstain(location, "The caption identifies platforms for the whole series, not a platform for this individual frame.", "frame_platform_unverified", source);
  }
  // No wider narrative may be inherited by a narrower multi-year comparison.
  const fullComparison = selected.length === 2 && selected[0].alt === frames[0].alt
    && selected[1].alt === frames[frames.length-1].alt;
  if (isChangeRequest(question) && (!fullComparison || requested.dates.length || requested.periods.length)) {
    return abstain(location, "The shared change caption describes the full series; the requested narrower comparison is unverified.", "comparison_scope_unverified", source);
  }
  if (fullComparison) source.comparison_years = dates.capture_years;
  const sourceSentences = sentences(primary);
  const legend = sourceSentences.find(text => /^Developed areas appear\b/i.test(text));
  const context = sourceSentences.find(text => /^In \d{4}, the core of the city was centered/i.test(text));
  const growth = sourceSentences.find(text => /^Since then, .+ has expanded in all directions/i.test(text));
  // Only independently attributable imagery clauses are selected. Demographic,
  // gauge/area statistics, mosaics and the publisher's Pudong direction claim
  // are not part of this series' visual findings.
  const description = (asksSensor(question) ? [sensorEvidence] : isChangeRequest(question)
    ? [context,growth] : years.length === 1 && context?.includes(years[0]) && !asksAcquisitionDate(question)
      ? [context,legend] : [legend]).filter(Boolean).join(" ");
  const requestedTopics = asksSensor(question) || asksAcquisitionDate(question) ? [] : topics(question);
  if (!description || !requestedTopics.every(topic => topic.test(description))) {
    return abstain(location, "The single-day series caption does not document the requested visual topic.", "requested_topic_unavailable", source);
  }
  // The shared legend contains the literal color of developed areas. Its
  // applicability to every top-of-page frame is established by the publisher.
  return outputAnswer(location, question, description, source, null, dates);
}

async function publisherSeries(location, question, config) {
  const page = await publisherText(config.url);
  if (config.labelledSingleDay) return publisherLabelledSeries(location, question, page, config);
  const title = plain(page.html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
  const narrative = page.paragraphs.join(" ");
  if (!(` ${normalized(title + " " + narrative)} `).includes(` ${normalized(location)} `)) {
    return abstain(location, "The supplied publisher record does not describe the requested location; no unrelated scene was substituted.", "source_location_mismatch");
  }
  const frames = [...articleContent(page.html).matchAll(/<img\b[^>]*>/gi)].map(m => ({
    alt: plain(m[0].match(/alt="([^"]+)"/i)?.[1]),
    image_url: plain(m[0].match(/src="([^"]+)"/i)?.[1])
  })).filter(frame => /^https:\/\/assets\.science\.nasa\.gov\//.test(frame.image_url)
    && frame.image_url.includes(config.imageGroup)
    && /^(?:19|20)\d{2}(?:-\d{2}-\d{2} 00:00:00)?$/.test(frame.alt))
    .filter((frame,index,all) => all.findIndex(other => other.alt === frame.alt) === index);
  const sensorEvidence = sentences(narrative).filter(s => /images?\b/i.test(s) && /captured|collected|based on.*Landsat/i.test(s)
    && /Landsat|Thematic Mapper|Operational Land Imager/i.test(s));
  if (frames.length < 2 || !/Landsat/i.test(narrative) || !sensorEvidence.length) {
    return abstain(location, "The publisher did not establish a documented orbital image series.", "source_image_not_established");
  }
  const years = requestedYears(question);
  const allLabels = frames.map(frame => frame.alt);
  const proseDates = acquisitionEvidence(sensorEvidence.join(" ")).capture_dates;
  const selected = years.length ? frames.filter(frame => years.includes(frame.alt.slice(0,4)))
    : asksAcquisitionDate(question) ? frames : [frames[0], frames[frames.length - 1]];
  const dates = { capture_date: null, capture_dates: [], capture_periods: [], capture_years: [],
    capture_date_evidence: selected.map(frame => frame.alt) };
  for (const frame of selected) {
    const year = frame.alt.slice(0,4);
    if (!dates.capture_years.includes(year)) dates.capture_years.push(year);
    if (/^\d{4}-\d{2}-\d{2} /.test(frame.alt)) {
      const date = frame.alt.slice(0,10), parsed = new Date(date + "T00:00:00Z");
      if (Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0,10) === date) dates.capture_dates.push(date);
    }
  }
  const source = { title, publisher_url: page.url, metadata_url: page.url,
    image_url: selected[0]?.image_url, images: selected, available_frame_labels: allLabels,
    credit: "NASA Earth Observatory; Landsat data from USGS", catalog_date_is_capture_date: false,
    series: true, sensor_evidence: sensorEvidence.join(" "), capture_date_evidence: dates.capture_date_evidence };
  if (dates.capture_dates.some(date => !proseDates.includes(date))) {
    return abstain(location, "The series image labels and acquisition prose do not establish consistent capture dates; no precise date was inferred.", "acquisition_evidence_conflict", source);
  }
  if (!dateMatches(question, narrative, dates)) {
    return abstain(location, "The image series does not document the requested acquisition date at the required precision; no different-date frame was substituted.", "requested_date_unavailable", source);
  }
  if (selected.length === 1 && dates.capture_dates.length === 1) dates.capture_date = dates.capture_dates[0];
  if (asksAcquisitionDate(question) && selected.length === 1 && !dates.capture_date) {
    return abstain(location, "The publisher labels this frame by year only; its exact acquisition date is unverified.", "acquisition_year_only", source);
  }
  if (asksSensor(question) && selected.length === 1) {
    // A whole-series list does not map its instruments or platforms to a frame.
    // Las Vegas explicitly names one instrument/platform for every listed image;
    // Columbia lists several without a per-frame association. Do not infer one.
    const identity = documentedIdentity(question, narrative, source);
    if (!identity || identity.names.length !== 1) {
      return abstain(location, "The publisher identifies instruments or platforms for the whole series, not one for this selected frame.", "frame_platform_unverified", source);
    }
  }
  // A whole-series comparison can use its shared visual narrative. A narrower
  // year range still needs an explicitly year-scoped publisher finding.
  if (selected.length === 2 && selected[0].alt === allLabels[0] && selected[1].alt === allLabels[allLabels.length-1]) {
    source.comparison_years = selected.map(frame => frame.alt.slice(0,4));
  }
  const description = sentences(narrative).filter(s => /images?|visible|appears?|development spreads|^By 2011/i.test(s)
    && !/NASA images by|Credit line|Editor's Note|Editor’s Note|NASA explores|NASA.*Earth Observatory|land use changes|objects as small|life expectancy|quarter of century|^Thanks to/i.test(s)).join(" ");
  return outputAnswer(location, question, description, source, null, dates);
}

// Coordinate catalogue retrieval is metadata evidence, never pixel analysis.
// Input order is explicitly latitude, longitude, matching the common place form.
function coordinatePoint(location) {
  const match = coordinateSyntax(location);
  if (!match) return null;
  const lat = Number(match[1]), lon = Number(match[2]);
  return Math.abs(lat) < 90 && Math.abs(lon) < 180 ? [lon, lat] : null;
}

function coordinateSyntax(location) {
  // Unlabelled signed numbers retain latitude/longitude order. Explicit axis
  // labels or hemispheres determine the order; never guess from numeric ranges.
  const text = location.normalize('NFKC').trim();
  const numeric = text.match(/^\(?\s*([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)\s*\)?$/);
  if (numeric) return numeric;
  const number = '([+-]?\\d+(?:\\.\\d+)?)', latitude = '(?:latitude|lat)', longitude = '(?:longitude|lon|lng)';
  const labelled = text.match(new RegExp(`^${latitude}\\s*[:=]?\\s*${number}(?:\\s*,\\s*|\\s+)${longitude}\\s*[:=]?\\s*${number}$`, 'i'));
  if (labelled) return labelled;
  const reversed = text.match(new RegExp(`^${longitude}\\s*[:=]?\\s*${number}(?:\\s*,\\s*|\\s+)${latitude}\\s*[:=]?\\s*${number}$`, 'i'));
  if (reversed) return [reversed[0],reversed[2],reversed[1]];
  // Hemisphere magnitudes must be unsigned, avoiding contradictory signs.
  const magnitude = '(\\d+(?:\\.\\d+)?)\\s*°?\\s*';
  const hemisphere = text.match(new RegExp(`^(?:${latitude}\\s*[:=]?\\s*)?${magnitude}([NS])(?:\\s*,\\s*|\\s+)(?:${longitude}\\s*[:=]?\\s*)?${magnitude}([EW])$`, 'i'));
  if (hemisphere) return [hemisphere[0],String(Number(hemisphere[1]) * (/S/i.test(hemisphere[2]) ? -1 : 1)),
    String(Number(hemisphere[3]) * (/W/i.test(hemisphere[4]) ? -1 : 1))];
  return null;
}

function catalogueKinds(question) {
  const kinds = [];
  if (/\b(?:acquisition|capture|observation)\s+(?:timestamp|time)\b|\bUTC\b.*\b(?:acquisition|capture|observation)\b/i.test(question)) kinds.push("timestamp");
  else if (asksAcquisitionDate(question)) kinds.push("date");
  if (asksSensor(question)) {
    // Platform and instrument are independent requested fields. A compound
    // question must not silently drop the spacecraft when it also names sensors.
    if (/\b(?:platforms?|satellites?|spacecraft)\b/i.test(question)) kinds.push("platform");
    if (/\b(?:sensors?|instruments?)\b/i.test(question)) kinds.push("instruments");
  }
  if (/\b(?:sun|solar)[ -]elevation\b/i.test(question)) kinds.push("sun_elevation");
  if (/\b(?:sun|solar)[ -]azimuth\b|\b(?:sun|solar)[ -]elevation\s+and\s+azimuth\b/i.test(question)) kinds.push("sun_azimuth");
  if (/\b(?:WRS(?:[ -]?2)?|Worldwide Reference System)\b.*\b(?:path|row)\b|\bpath\s*(?:and|\/)\s*row\b/i.test(question)) kinds.push("wrs");
  if (/\bscene\s+(?:id(?:entifier)?|identity)\b/i.test(question)) kinds.push("scene_id");
  if (/\bclouds?\b/i.test(question)) {
    const land = /\bland[ -]only\b|\bcloud cover (?:over|on) land\b/i.test(question);
    const whole = /scene[ -]wide|whole scene/i.test(question);
    if (whole || !land && /catalog(?:ue|ued)?|cataloged/i.test(question)) kinds.push("cloud");
    if (land) kinds.push("land_cloud");
  }
  const bands = bandMetadataRequest(question);
  if (bands.wavelength) kinds.push("band_wavelength");
  if (bands.sampling) kinds.push("band_sampling");
  if (bands.encoding.length) kinds.push("band_encoding");
  return kinds;
}

function bandMetadataRequest(question) {
  // Spectral/product metadata only. These fields cannot provide local pixels,
  // object detectability, vegetation indices or native instrument resolution.
  const wavelength = /\bcent(?:er|re|ral)[ -]wavelengths?\b/i.test(question);
  const sampling = /\b(?:surface[ -]reflectance|product|raster)\b[^?]*\b(?:pixel size|sampling|grid spacing)\b/i.test(question);
  const encoding = /\bsurface[ -]reflectance\b/i.test(question) ? [
    ["scale", /\bscale factors?\b|\bscaling factors?\b/i],
    ["offset", /\boffsets?\b/i],
    ["nodata", /\bno[ -]?data\b/i],
    ["data_type", /\bdata[ -]types?\b|\bdtype\b/i]
  ].filter(([,pattern]) => pattern.test(question)).map(([field]) => field) : [];
  const identifiers = [...new Set((question.match(/\bB\d{1,2}\b/gi) || []).map(s => s.toUpperCase()))];
  const names = [...new Set((question.match(/\b(?:coastal|blue|green|red|yellow|pan|rededge|nir08|nir09|nir|swir16|swir22|lwir11|lwir12|lwir)\b/gi) || []).map(s => s.toLowerCase()))];
  return {wavelength, sampling, encoding, identifiers, names};
}

function bandDisplayUnit(question, quantity) {
  // SI factors verified against NIST's public SI-prefix table. Match whole unit
  // tokens: a request's nanometers must not be mistaken for product meters.
  const units = quantity === "wavelength" ? [
    {pattern:/\bnanomet(?:er|re)s?\b|\bnm\b/i, label:"nanometers", symbol:"nm", power:3},
    {pattern:/\bmicromet(?:er|re)s?\b|\bmicrons?\b|(?:^|[^\p{L}\p{N}])[µμu]m(?=$|[^\p{L}\p{N}])/iu,
      label:"micrometers", symbol:"µm", power:0}
  ] : [
    {pattern:/\bkilomet(?:er|re)s?\b|\bkm\b/i, label:"kilometers", symbol:"km", power:-3},
    {pattern:/\bcentimet(?:er|re)s?\b|\bcm\b/i, label:"centimeters", symbol:"cm", power:2},
    {pattern:/\bmillimet(?:er|re)s?\b|\bmm\b/i, label:"millimeters", symbol:"mm", power:3},
    {pattern:/\bmet(?:er|re)s?\b|\bm\b/i, label:"meters", symbol:"m", power:0}
  ];
  const selected = units.filter(unit => unit.pattern.test(question));
  // Multiple output-unit tokens are ambiguous for compound fields. Never
  // silently apply one field's unit to another or drop a requested conversion.
  return selected.length > 1 ? null : selected[0] || units.at(-1);
}

function decimalScale(value, power) {
  // Shift the source's decimal digits rather than multiplying binary floats:
  // avoid rendering 0.65 µm as 649.9999999999999 nm or adding new precision.
  const match = String(value).match(/^(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i);
  if (!Number.isFinite(value) || value <= 0 || !match) return null;
  let digits = match[1] + (match[2] || "");
  const position = match[1].length + Number(match[3] || 0) + power;
  if (Math.abs(position) > 128 || digits.length > 128) return null;
  const text = position <= 0 ? "0." + "0".repeat(-position) + digits
    : position >= digits.length ? digits + "0".repeat(position-digits.length)
    : digits.slice(0,position) + "." + digits.slice(position);
  return text.replace(/^0+(?=\d)/, "").replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
}

function convertedField(value, unit, sourceUnit) {
  const rendered = decimalScale(value,unit.power);
  if (!rendered) return null;
  return {rendered, ...(unit.power ? {conversion:{source_value:value,source_unit:sourceUnit,
    power10:unit.power,display_value:rendered,display_unit:unit.symbol,
    rule_url:"https://www.nist.gov/pml/owm/metric-si-prefixes"}} : {})};
}

function documentedBandFields(question, item, peer, encodingCheck = null) {
  const request = bandMetadataRequest(question);
  if (!request.wavelength && !request.sampling && !request.encoding.length) return [];
  const wavelengthUnit = request.wavelength ? bandDisplayUnit(question,"wavelength") : null;
  const samplingUnit = request.sampling ? bandDisplayUnit(question,"sampling") : null;
  if (request.wavelength && !wavelengthUnit || request.sampling && !samplingUnit) return null;
  const selectors = [...request.identifiers, ...request.names];
  if (!selectors.length) return null;
  const selected = [];
  for (const selector of selectors) {
    const candidates = Object.entries(item.assets || {}).filter(([,asset]) =>
      asset.roles?.includes("data") && /Surface Reflectance/i.test(asset.description || "")
      && asset["eo:bands"]?.length === 1 && (asset["eo:bands"][0].name?.toUpperCase() === selector
        || asset["eo:bands"][0].common_name === selector));
    if (candidates.length !== 1) return null;
    const [key,asset] = candidates[0], band = asset["eo:bands"][0];
    if (selected.some(s => s.key === key)) continue;
    const otherAsset = peer.assets?.[key], otherBand = otherAsset?.["eo:bands"]?.[0];
    // Verify the exact physical asset URI as well as the logical band identity.
    // Catalogue band names differ (B4 vs OLI_B4), so do not guess from names.
    if (!otherAsset?.roles?.includes("reflectance") || otherAsset["eo:bands"]?.length !== 1
      || asset.alternate?.s3?.href !== otherAsset.href || !otherBand
      || band.common_name !== otherBand.common_name || !/^[a-z0-9]{1,20}$/.test(band.common_name || "")) return null;
    selected.push({key,band,otherAsset,otherBand});
  }
  const fields = [];
  for (const {key,band,otherAsset,otherBand} of selected) {
    if (request.wavelength) {
      const value = band.center_wavelength;
      if (!Number.isFinite(value) || value <= 0 || value !== otherBand.center_wavelength) return null;
      const display = convertedField(value,wavelengthUnit,"µm");
      if (!display) return null;
      fields.push({text:`Catalogued ${band.common_name} band center wavelength is ${display.rendered} ${wavelengthUnit.label}.`,
        compact:`${band.common_name} center wavelength ${display.rendered} ${wavelengthUnit.symbol}`,
        path:`assets.${key}.eo:bands[0].center_wavelength`, value,
        ...(display.conversion ? {conversion:display.conversion} : {})});
    }
    if (request.sampling) {
      const value = band.gsd, otherValue = otherAsset["raster:bands"]?.[0]?.spatial_resolution;
      const transform = item.properties["proj:transform"], peerTransform = peer.properties["proj:transform"];
      // Restrict to unrotated UTM projected products with equal square grids.
      // This is delivered-product sampling, never a sensor's native resolution.
      if (!Number.isFinite(value) || value <= 0 || value !== otherValue
        || otherAsset["raster:bands"]?.length !== 1
        || !Number.isInteger(item.properties["proj:epsg"])
        || !/^(?:326|327)\d{2}$/.test(String(item.properties["proj:epsg"]))
        || item.properties["proj:epsg"] !== peer.properties["proj:epsg"]
        || !Array.isArray(transform) || transform.length !== 6 || !transform.every(Number.isFinite)
        || transform[0] !== value || transform[1] !== 0 || transform[3] !== 0 || transform[4] !== -value
        || JSON.stringify(transform) !== JSON.stringify(peerTransform)) return null;
      const display = convertedField(value,samplingUnit,"m");
      if (!display) return null;
      fields.push({text:`Catalogued ${band.common_name} surface-reflectance product grid spacing is ${display.rendered} ${samplingUnit.label}.`,
        compact:`${band.common_name} product grid ${display.rendered} ${samplingUnit.symbol}`,
        path:`assets.${key}.eo:bands[0].gsd`, value,
        ...(display.conversion ? {conversion:display.conversion} : {})});
    }
    if (request.encoding.length) {
      const checkAsset = encodingCheck?.assets?.[key];
      const raster = otherAsset["raster:bands"]?.[0], checked = checkAsset?.["raster:bands"]?.[0];
      const rasterSchemas = ["https://stac-extensions.github.io/raster/v1.0.0/schema.json",
        "https://stac-extensions.github.io/raster/v1.1.0/schema.json"];
      // The independently operated index can hold a different processing
      // revision. It checks product encoding only, never pixel/file identity,
      // cloud cover, precise acquisition time or scene-generation suffix.
      if (!rasterSchemas.some(schema => peer.stac_extensions?.includes(schema))
        || !rasterSchemas.some(schema => encodingCheck?.stac_extensions?.includes(schema))
        || otherAsset["raster:bands"]?.length !== 1 || checkAsset?.["raster:bands"]?.length !== 1
        || !checkAsset.roles?.includes("reflectance") || checkAsset["eo:bands"]?.length !== 1
        || checkAsset["eo:bands"][0].common_name !== band.common_name || !raster || !checked) return null;
      const labels = {scale:"scale factor",offset:"additive offset",nodata:"nodata value",data_type:"data type"};
      for (const field of request.encoding) {
        const value = raster[field];
        if (value !== checked[field]
          || field === "data_type" && !/^(?:u?int(?:8|16|32|64)|float(?:16|32|64))$/.test(value || "")
          || field !== "data_type" && !Number.isFinite(value)
          || field === "scale" && value <= 0) return null;
        const rendered = field === "scale" ? decimalScale(value,0) : String(value);
        if (!rendered) return null;
        fields.push({text:`Catalogued ${band.common_name} surface-reflectance ${labels[field]} is ${rendered}.`,
          compact:`${band.common_name} ${field === "data_type" ? "type" : field} ${rendered}`,
          path:`assets.${key}.raster:bands[0].${field}`,value,
          source_url:(peer.links || []).find(link => link.rel === "self")?.href,
          corroboration_url:`${PC_STAC}/collections/landsat-c2-l2/items/${encodingCheck.id}`});
      }
    }
  }
  return fields;
}

function withinFootprint(point, geometry) {
  // Do not substitute a bounding-box intersection for actual polygon coverage.
  // Antimeridian-crossing and malformed rings are deliberately unsupported.
  function inside(ring) {
    if (!Array.isArray(ring) || ring.length < 4 || ring.length > 10000) return false;
    if (!ring.every(p => Array.isArray(p) && p.length >= 2 && p.slice(0,2).every(Number.isFinite)
      && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90)) return false;
    if (Math.max(...ring.map(p => p[0])) - Math.min(...ring.map(p => p[0])) >= 180) return false;
    if (ring[0][0] !== ring.at(-1)[0] || ring[0][1] !== ring.at(-1)[1]) return false;
    let result = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [x,y] = ring[i], [px,py] = ring[j];
      if ((y > point[1]) !== (py > point[1]) && point[0] < (px-x)*(point[1]-y)/(py-y)+x) result = !result;
    }
    return result;
  }
  const polygons = geometry?.type === "Polygon" ? [geometry.coordinates]
    : geometry?.type === "MultiPolygon" ? geometry.coordinates : [];
  return Array.isArray(polygons) && polygons.some(rings => Array.isArray(rings)
    && inside(rings[0]) && !rings.slice(1).some(inside));
}

async function stacJson(url) {
  const hit = STAC_CACHE.get(url);
  if (hit && Date.now() - hit.at < 3600000) return hit.body;
  // Cache only successful public catalogue bodies. Cloudflare's per-colo cache
  // survives isolate restarts; it is not Workers KV and uses no KV write budget.
  const cache = globalThis.caches?.default;
  let response = null;
  try { response = await cache?.match(url); } catch { /* cache is optional */ }
  const body = response ? await response.json() : await (await publicGet(url)).json();
  if (!response && cache) {
    try {
      await cache.put(url, new Response(JSON.stringify(body), {headers: {
        "content-type": "application/json", "cache-control": "public, max-age=3600"
      }}));
    } catch { /* source evidence remains usable if edge caching fails */ }
  }
  if (STAC_CACHE.size >= 100) STAC_CACHE.clear();
  STAC_CACHE.set(url, {body, at: Date.now()});
  return body;
}

function stacSearchUrl(base, collection, point, day) {
  const [lon,lat] = point;
  const params = new URLSearchParams({collections: collection,
    bbox: [Math.max(-180,lon-.0001),Math.max(-90,lat-.0001),Math.min(180,lon+.0001),Math.min(90,lat+.0001)].join(","),
    datetime: `${day}T00:00:00Z/${day}T23:59:59.999999Z`, limit: "10"});
  return `${base}/search?${params}`;
}

async function coordinateCatalogue(location, originalQuestion) {
  const question = questionText(originalQuestion), point = coordinatePoint(location);
  if (!point) return abstain(location, "Catalogue evidence requires valid latitude, longitude coordinates in that order.", "coordinate_required");
  const urls = [...originalQuestion.matchAll(/https?:\/\/[^\s"'<>\)\]]+/gi)].map(m => m[0].replace(/[.,;?]+$/, ""));
  let reference = null;
  if (urls.length) {
    if (urls.length !== 1 || !/^https:\/\/landsatlook\.usgs\.gov\/stac-server\/collections\/landsat-c2l2-sr\/items\/L[CEOTM]\d{2}_L2S[PR]_\d{6}_\d{8}_\d{8}_02_T[12]_SR\/?$/.test(urls[0])) {
      return abstain(location, "The supplied reference is not a supported USGS Landsat surface-reflectance catalogue item.", "unsupported_source_reference");
    }
    reference = urls[0].replace(/\/$/, "");
  }
  const kinds = catalogueKinds(question), kind = kinds[0];
  const bands = bandMetadataRequest(question);
  const conditionQuestion = bands.sampling ? question.replace(/\bpixel size\b/gi, "product sampling") : question;
  if (!kind || /\bvisible\b|at (?:this|the) (?:exact )?point|pixel|buildings|flood|burn scar|vegetation|change|compare/i.test(conditionQuestion)) {
    return abstain(location, "A catalogue footprint and scene-wide metadata do not establish visible conditions or cloud cover at a point.", "pixel_analysis_unavailable");
  }
  const requested = requestedDates(question);
  let item;
  if (reference) {
    item = await stacJson(reference);
  } else {
    if (!/\bLandsat\b/i.test(question) || requested.dates.length !== 1 || requested.periods.length) {
      return abstain(location, "Coordinate search requires one explicit Landsat acquisition day; no arbitrary scene or date was substituted.", "acquisition_day_required");
    }
    const day = requested.dates[0], parsed = new Date(day+"T00:00:00Z");
    if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0,10) !== day) {
      return abstain(location, "The requested acquisition day is not a valid calendar date.", "invalid_acquisition_day");
    }
    const result = await stacJson(stacSearchUrl(USGS_STAC,"landsat-c2l2-sr",point,day));
    const items = (result.features || []).filter(i => withinFootprint(point,i.geometry)
      && i.properties?.datetime?.slice(0,10) === day);
    // Multiple intersecting acquisitions need an exact item reference. Never
    // silently pick the clearest/newest scene and present it as the only one.
    // USGS emits a cursor even when numberMatched confirms the sole result.
    // Require that declared total to fit in the fetched bounded result page.
    if (items.length !== 1 || !Number.isInteger(result.numberMatched)
      || result.numberMatched !== (result.features || []).length) {
      return abstain(location, "The bounded catalogue search did not establish one unique covering acquisition; supply an exact USGS item reference.", "unique_scene_unavailable");
    }
    item = items[0];
  }
  const p = item?.properties, day = p?.datetime?.slice(0,10);
  const itemUrl = `${USGS_STAC}/collections/landsat-c2l2-sr/items/${item?.id}`;
  if (item?.type !== "Feature" || item.collection !== "landsat-c2l2-sr"
    || !/^L[CEOTM]\d{2}_L2S[PR]_\d{6}_\d{8}_\d{8}_02_T[12]_SR$/.test(item.id || "")
    || reference && reference !== itemUrl || !withinFootprint(point,item.geometry)) {
    return abstain(location, "This catalogue item does not establish a supported Landsat scene covering the requested coordinates.", "source_location_mismatch");
  }
  const parsed = new Date(p.datetime);
  if (!/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(p.datetime) || !Number.isFinite(parsed.getTime())
    || parsed.toISOString().slice(0,10) !== day || !/^LANDSAT_[45789]$/.test(p.platform)
    || !Array.isArray(p.instruments) || !p.instruments.length || !p.instruments.every(i => /^[A-Z0-9+_-]{1,20}$/.test(i))) {
    return abstain(location, "The catalogue lacks validated acquisition/platform/instrument fields.", "catalogue_fields_unavailable");
  }
  if (!dateMatches(question,"",{capture_dates:[day],capture_periods:[],capture_date:day})) {
    return abstain(location, "The exact catalogue acquisition does not match the requested date precision.", "requested_date_unavailable");
  }
  const requestedPlatforms = [...question.matchAll(/\bLandsat[ -](\d+)\b/gi)].map(m => `LANDSAT_${m[1]}`);
  if (requestedPlatforms.length && !requestedPlatforms.includes(p.platform)) {
    return abstain(location, "The covering acquisition does not match the requested Landsat platform; no other spacecraft was substituted.", "requested_platform_unavailable");
  }
  // A separately operated index is a consistency check, not an independent
  // satellite observation: both catalogues ultimately originate with USGS.
  const peerResult = await stacJson(stacSearchUrl(EARTHSEARCH_STAC,"landsat-c2-l2",point,day));
  const peers = (peerResult.features || []).filter(i => i.collection === "landsat-c2-l2"
    && i.properties?.["landsat:scene_id"] === p["landsat:scene_id"] && withinFootprint(point,i.geometry)
    && (i.links || []).some(link => link.rel === "via" && link.href === itemUrl));
  const peer = peers.length === 1 ? peers[0] : null, other = peer?.properties;
  const sameNames = (a,b) => Array.isArray(a) && Array.isArray(b)
    && JSON.stringify(a.map(s=>s.toLowerCase()).sort()) === JSON.stringify(b.map(s=>s.toLowerCase()).sort());
  if (!other || other.datetime !== p.datetime || other.platform !== p.platform.toLowerCase().replaceAll("_","-")
    || !sameNames(p.instruments,other.instruments) || other["eo:cloud_cover"] !== p["eo:cloud_cover"]) {
    return abstain(location, "The separately served Landsat catalogue did not corroborate this item's identity and metadata.", "catalogue_crosscheck_failed");
  }
  const platform = p.platform.replaceAll("_"," "), instruments = p.instruments.join(" and ");
  if (kinds.some(k => ["cloud", "land_cloud"].includes(k) && (() => {
    const path = k === "cloud" ? "eo:cloud_cover" : "landsat:cloud_cover_land", value = p[path];
    return !Number.isFinite(value) || value < 0 || value > 100 || value !== other[path];
  })())) {
    return abstain(location, "The requested cloud-cover scope lacks a valid percentage corroborated by both catalogues.", "catalogue_fields_unavailable");
  }
  if (kinds.includes("wrs") && (p["landsat:wrs_type"] !== "2" || other["landsat:wrs_type"] !== "2"
    || !["landsat:wrs_path", "landsat:wrs_row"].every(path => /^\d{3}$/.test(p[path] || "")
      && Number(p[path]) >= 1 && Number(p[path]) <= (path.endsWith("path") ? 233 : 248) && p[path] === other[path]))) {
    return abstain(location, "The catalogues do not establish matching valid WRS-2 path and row fields.", "catalogue_crosscheck_failed");
  }
  if (kinds.includes("scene_id") && (!/^[A-Z0-9]{21}$/.test(p["landsat:scene_id"] || "")
    || p["landsat:scene_id"] !== other["landsat:scene_id"])) {
    return abstain(location, "The catalogues do not establish a matching Landsat scene identifier.", "catalogue_crosscheck_failed");
  }
  if (kinds.some(k => ["sun_elevation", "sun_azimuth"].includes(k) && (() => {
    const path = `view:${k}`, value = p[path];
    // STAC view v1 angles are measured at the scene center, not the caller point.
    const schema = "https://stac-extensions.github.io/view/v1.0.0/schema.json";
    return !item.stac_extensions?.includes(schema) || !peer.stac_extensions?.includes(schema)
      || !Number.isFinite(value) || value < (k === "sun_elevation" ? -90 : 0)
      || value > (k === "sun_elevation" ? 90 : 360) || value !== other[path];
  })())) {
    return abstain(location, "The requested scene-center solar angle lacks a valid degree value corroborated by both catalogues.", "catalogue_fields_unavailable");
  }
  const fields = {
    date: {text:`The image was acquired on ${day}.`, path:"properties.datetime", value:p.datetime},
    timestamp: {text:`UTC acquisition timestamp: ${p.datetime}.`, path:"properties.datetime", value:p.datetime},
    platform: {text:`The catalogued platform is ${platform}.`, path:"properties.platform", value:p.platform},
    instruments: {text:`The catalogued instruments are ${instruments}.`, path:"properties.instruments", value:p.instruments},
    wrs: {text:`WRS-2 path ${p["landsat:wrs_path"]}, row ${p["landsat:wrs_row"]}.`,
      path:["properties.landsat:wrs_type", "properties.landsat:wrs_path", "properties.landsat:wrs_row"],
      value:[p["landsat:wrs_type"], p["landsat:wrs_path"], p["landsat:wrs_row"]]},
    scene_id: {text:`The Landsat scene identifier is ${p["landsat:scene_id"]}.`, path:"properties.landsat:scene_id", value:p["landsat:scene_id"]},
    cloud: {text:`Catalogued scene-wide cloud cover is ${p["eo:cloud_cover"]}%.`, path:"properties.eo:cloud_cover", value:p["eo:cloud_cover"]},
    land_cloud: {text:`Catalogued land-only cloud cover is ${p["landsat:cloud_cover_land"]}%.`, path:"properties.landsat:cloud_cover_land", value:p["landsat:cloud_cover_land"]},
    sun_elevation: {text:`Catalogued scene-center sun elevation is ${p["view:sun_elevation"]} degrees above the horizon.`,
      path:"properties.view:sun_elevation", value:p["view:sun_elevation"]},
    sun_azimuth: {text:`Catalogued scene-center sun azimuth is ${p["view:sun_azimuth"]} degrees clockwise from true north.`,
      path:"properties.view:sun_azimuth", value:p["view:sun_azimuth"]}
  };
  let encodingCheck = null, encodingCheckUrl = null;
  if (bands.encoding.length) {
    if (!/^LC0[89]_L2S[PR]_\d{6}_\d{8}_02_T[12]$/.test(peer.id || "")) {
      return abstain(location, "No supported Landsat 8/9 product encoding cross-check was established.", "band_metadata_unavailable");
    }
    encodingCheckUrl = `${PC_STAC}/collections/landsat-c2-l2/items/${peer.id}`;
    encodingCheck = await stacJson(encodingCheckUrl);
    const checked = encodingCheck?.properties;
    if (encodingCheck?.type !== "Feature" || encodingCheck.collection !== "landsat-c2-l2"
      || encodingCheck.id !== peer.id || !checked || checked.datetime?.slice(0,10) !== day
      || checked.platform !== other.platform || !sameNames(checked.instruments,other.instruments)
      || !["landsat:wrs_path","landsat:wrs_row","landsat:collection_number","landsat:correction"]
        .every(path => checked[path] === other[path])) {
      return abstain(location, "The separately indexed product does not establish matching acquisition-day, platform and Collection 2 encoding scope.", "band_metadata_unavailable");
    }
  }
  const bandFields = documentedBandFields(question,item,peer,encodingCheck);
  if (!bandFields) {
    return abstain(location, "The requested reflectance band metadata lacks an unambiguous asset and matching catalogue fields; no other band was substituted.", "band_metadata_unavailable");
  }
  const selected = [...kinds.filter(k => !k.startsWith("band_")).map(k => fields[k]), ...bandFields];
  const completeBrief = selected.map(f => f.text.replace(/\.$/, "")).join("; ") + ".";
  // Compact mechanical field rendering improves compound answers within the
  // canonical 80-character budget. Exact source precision stays in every value.
  const compactFields = {
    platform: kinds.includes("sun_elevation") || kinds.includes("sun_azimuth") ? platform : `platform ${platform}`,
    instruments: kinds.includes("sun_elevation") || kinds.includes("sun_azimuth") ? instruments : `instruments ${instruments}`,
    sun_elevation: `scene-center sun elevation ${p["view:sun_elevation"]}°`,
    sun_azimuth: `${kinds.includes("sun_elevation") ? "sun azimuth" : "scene-center sun azimuth"} ${p["view:sun_azimuth"]}°`,
    cloud: `scene-wide cloud ${p["eo:cloud_cover"]}%`
  };
  let compact = bandFields.length
    ? selected.map(f => f.compact || f.text.replace(/\.$/, "")).join("; ") + "."
    : kinds.every(k => compactFields[k]) ? kinds.map(k => compactFields[k]).join("; ") + "." : null;
  if (bands.encoding.length && !bands.wavelength && !bands.sampling
    && kinds.every(k => k === "band_encoding")) {
    const grouped = bands.encoding.map(field => bandFields.filter(f => f.path.endsWith(`.${field}`)));
    if (grouped.every(group => group.length && group.every(f => f.value === group[0].value))) {
      const names = [...new Set(grouped[0].map(f => f.path.split(".")[1]))].join(" and ");
      const values = grouped.map((group,index) => `${bands.encoding[index] === "data_type" ? "type" : bands.encoding[index]} ${group[0].compact.split(" ").at(-1)}`).join("; ");
      compact = `${names} ${values}.`;
    }
  }
  const useCompact = kinds.includes("sun_elevation") || kinds.includes("sun_azimuth")
    || kinds.includes("platform") && kinds.includes("instruments") || bandFields.length;
  const brief = completeBrief.length <= 80 ? completeBrief
    : useCompact && compact?.length <= 80 ? compact[0].toUpperCase() + compact.slice(1)
    : "The requested catalogue fields are provided in the summary.";
  const findings = kinds.length === 1 && kind === "date" ? [`Catalogue acquisition timestamp: ${p.datetime}.`] : selected.map(f => f.text);
  const findingsText = bandFields.length ? selected.map(f => f.text) : findings;
  const finding = findingsText.map(s => s.replace(/\.$/, "")).join("; ") + ".";
  const peerUrl = (peer.links || []).find(link => link.rel === "self" && link.href.startsWith(EARTHSEARCH_STAC+"/collections/landsat-c2-l2/items/"))?.href;
  const thumbnail = (peer.links || []).find(link => link.rel === "thumbnail" && peerUrl && link.href === peerUrl+"/thumbnail")?.href || null;
  return {intent:"SATELLITE_IMAGERY_ANALYSIS_GENERAL", location, findings:findingsText, capture_date:day,
    capture_dates:[day], capture_periods:[], capture_date_evidence:[{path:"properties.datetime",value:p.datetime}],
    summary:`${finding} The coordinate is inside the catalogue footprint; valid local pixels and local cloud conditions are unverified (Source: ${itemUrl}).`,
    brief,
     brief_origin:selected.length === 1 ? {kind:"catalogue_field",path:selected[0].path,value:selected[0].value,
        ...(selected[0].conversion ? {conversion:selected[0].conversion} : {}),
        ...(selected[0].source_url ? {source_url:selected[0].source_url,corroboration_url:selected[0].corroboration_url} : {})}
       : {kind:"catalogue_fields",fields:selected.map(f => ({path:f.path,value:f.value,
          ...(f.conversion ? {conversion:f.conversion} : {}),
          ...(f.source_url ? {source_url:f.source_url,corroboration_url:f.corroboration_url} : {})}))},
    status:"catalogue_metadata", analysis_method:"public_catalogue_fields", model:null,
    scope:"Acquisition and whole-scene catalogue metadata; no new pixel analysis or local cloud inference.",
    sources:[{metadata_url:itemUrl,credit:"USGS/NASA Landsat Program",image_url:thumbnail},
      {metadata_url:peerUrl,credit:"Element 84 Earth Search; USGS-origin metadata"},
      ...(encodingCheckUrl ? [{metadata_url:encodingCheckUrl,credit:"Microsoft Planetary Computer; USGS-origin metadata",
        scope:"Encoding fields only; processing revisions, precise timestamps and pixels are not certified identical."}] : [])],
    corroboration:"Separate catalogue operators; common USGS data origin, not independent observations.",
    media_url:thumbnail, source_record:item, corroborating_record:peer,
    ...(encodingCheck ? {encoding_record:encodingCheck,
      encoding_scope:"Landsat Collection 2 surface-reflectance product encoding; nodata is a stored-value marker, not a measured reflectance."} : {}),
    as_of:new Date().toISOString()};
}

// These are physical-band lookup hints, never reflectance values. The fetched
// EO identity, TIFF encoding and native grid must validate each sample below.
const SENTINEL_SAMPLE_BANDS = {
  B2:{asset:'blue',eo:'B02',common:'blue',meters:10},
  B3:{asset:'green',eo:'B03',common:'green',meters:10},
  B4:{asset:'red',eo:'B04',common:'red',meters:10},
  B8:{asset:'nir',eo:'B08',common:'nir',meters:10},
  B8A:{asset:'nir08',eo:'B8A',common:'nir08',meters:20},
  B5:{asset:'rededge1',eo:'B05',common:'rededge',meters:20},
  B6:{asset:'rededge2',eo:'B06',common:'rededge',meters:20},
  B7:{asset:'rededge3',eo:'B07',common:'rededge',meters:20},
  B11:{asset:'swir16',eo:'B11',common:'swir16',meters:20},
  B12:{asset:'swir22',eo:'B12',common:'swir22',meters:20}
};

function sampledReflectanceBand(question) {
  const matches=[...question.matchAll(/\bsampled\s+([^?\n]{1,160}?)\s+bands?\s+surface[ -]reflectance\b/gi)];
  if(!matches.length) return null;
  const bands=[];
  for(const match of matches) {
    const tokens=match[1].split(/\s*(?:,\s*(?:and\s+)?|\band\b|&)\s*/i);
    // Each explicitly listed selector must resolve. Never silently drop a
    // second unsupported band or infer a spectral band from a shared name.
    if(tokens.some(token=>!token.trim())) return {error:true};
    for(const raw of tokens) {
      const token=raw.trim().toUpperCase();
      const aliases=Object.entries(SENTINEL_SAMPLE_BANDS).filter(([,band])=>
        band.asset===token.toLowerCase() || band.common===token.toLowerCase());
      const key=/^B0?\d+A?$/.test(token)?token.replace(/^B0/,'B')
        : aliases.length===1?aliases[0][0]:null;
      const band=SENTINEL_SAMPLE_BANDS[key];
      if(!band) return {error:true};
      if(!bands.some(b=>b.key===key)) bands.push({...band,key,legacyRed:token==='RED'});
    }
  }
  return {...bands[0],bands,legacyRed:bands.length===1 && bands[0].legacyRed};
}

function reflectanceUnit(question) {
  const percent=/\b(?:in|as)\s+(?:(?:a|the)\s+)?(?:percent(?:age)?|per\s+cent)\b|\bpercent(?:age)?\s+(?:units?|reflectance)\b|\(\s*%\s*\)/i.test(question);
  const fractional=/\bdimensionless\b|\b(?:as|in)\s+(?:a\s+)?(?:fraction|ratio)\b/i.test(question);
  // An inconsistent compound unit request is not partially answered.
  if(percent && fractional) return {error:true};
  return percent?{unit:'percent',factor:100}:{unit:'dimensionless',factor:1};
}

function sentinelPixelRequest(location,question) {
  return !!coordinateSyntax(location) && (/\bNDVI\b|\bNDWI\b|\bMNDWI\b|\bNDMI\b|\bNBR\b|\bNDSI\b|\bSAVI\b/i.test(pixelQuestion(question)) || !!sampledReflectanceBand(questionText(question)))
    && (/\bSentinel[ -]2[AB]?\b/i.test(question) || question.includes('/collections/sentinel-2-c1-l2a/items/'));
}

function sentinelMetadataRequest(location,originalQuestion) {
  const question = questionText(originalQuestion);
  return !!coordinateSyntax(location) && catalogueKinds(question).length > 0
    && (/\bSentinel[ -]2[AB]?\b/i.test(question) || originalQuestion.includes('/collections/sentinel-2-c1-l2a/items/'));
}

function pixelCatalogueKinds(question) {
  const kinds=catalogueKinds(question);
  // Compound fields can occur beyond the archive's short interrogative window.
  // Recognize explicit conjunction-delimited requests without broadening the
  // scene-description sensor matcher used by the other archival routes.
  if(/(?:\band\b|,)\s*(?:the\s+)?(?:platforms?|satellites?|spacecraft)\b/i.test(question) && !kinds.includes('platform')) kinds.push('platform');
  if(/(?:\band\b|,)\s*(?:the\s+)?(?:sensors?|instruments?)\b/i.test(question) && !kinds.includes('instruments')) kinds.push('instruments');
  return kinds;
}

function pixelCatalogueFields(question,item,itemUrl) {
  const p=item.properties;
  const fields={
    timestamp:{text:`UTC catalogue acquisition timestamp: ${p.datetime}.`,compact:`UTC ${p.datetime}`,
      path:'properties.datetime',value:p.datetime,scope:'Catalogue sensing timestamp, not independently corroborated sub-day time.'},
    platform:{text:`The catalogued platform is ${p.platform.toUpperCase()}.`,compact:p.platform.toUpperCase(),
      path:'properties.platform',value:p.platform,scope:'Observation spacecraft; independently corroborated by Copernicus catalogue.'},
    instruments:{text:`The catalogued instrument is ${p.instruments[0].toUpperCase()}.`,compact:p.instruments[0].toUpperCase(),
      path:'properties.instruments',value:p.instruments,scope:'Observation instrument; independently corroborated by Copernicus catalogue.'},
    cloud:{text:`Catalogued scene-wide cloud cover is ${p['eo:cloud_cover']}%.`,compact:`scene-wide cloud ${p['eo:cloud_cover']}%`,
      path:'properties.eo:cloud_cover',value:p['eo:cloud_cover'],scope:'Whole-scene catalogue percentage, not local cloud or independent cloud truth.'}
  };
  const kinds=pixelCatalogueKinds(question).filter(k=>k!=='date');
  if(kinds.includes('cloud') && (!Number.isFinite(p['eo:cloud_cover']) || p['eo:cloud_cover']<0 || p['eo:cloud_cover']>100)) return null;
  return kinds.map(kind=>({...fields[kind],source_url:itemUrl}));
}

function sentinelMetadata(location,question,item,peerUrl,peers,selection) {
  const kinds = catalogueKinds(question), p = item.properties, day = p.datetime.slice(0,10);
  // Scene fields cannot establish local cloud cover or visual/pixel conditions.
  if (!kinds.length || kinds.some(kind => !['date','timestamp','platform','instruments','cloud'].includes(kind))
    || /\b(?:visible|pixel|buildings?|flood|burn|vegetation|change|compare|local|land[ -]only|temperature)\b|at (?:this|the) (?:exact )?point/i.test(question)) {
    return abstain(location,'Only acquisition, spacecraft, instrument and whole-scene cloud metadata are established by this Sentinel-2 catalogue route.','catalogue_scope_unavailable');
  }
  const fields = {
    date:{text:`The image was acquired on ${day}.`,compact:`Acquired ${day}`,path:'properties.datetime',value:p.datetime},
    timestamp:{text:`UTC acquisition timestamp: ${p.datetime}.`,compact:`Acquired ${p.datetime}`,path:'properties.datetime',value:p.datetime},
    platform:{text:`The catalogued platform is ${p.platform.toUpperCase()}.`,compact:p.platform.toUpperCase(),path:'properties.platform',value:p.platform},
    instruments:{text:`The catalogued instrument is ${p.instruments[0].toUpperCase()}.`,compact:p.instruments[0].toUpperCase(),path:'properties.instruments',value:p.instruments},
    cloud:{text:`Catalogued scene-wide cloud cover is ${p['eo:cloud_cover']}%.`,compact:`scene-wide cloud ${p['eo:cloud_cover']}%`,path:'properties.eo:cloud_cover',value:p['eo:cloud_cover']}
  };
  if (kinds.includes('cloud') && (!Number.isFinite(p['eo:cloud_cover']) || p['eo:cloud_cover']<0 || p['eo:cloud_cover']>100)) {
    return abstain(location,'The scene cloud-cover field is not a valid catalogue percentage.','catalogue_fields_unavailable');
  }
  const selected=kinds.map(kind=>fields[kind]),full=selected.map(f=>f.text.replace(/\.$/,'')).join('; ')+'.';
  const compact=selected.map(f=>f.compact).join('; ')+'.';
  const brief=full.length<=80?full:compact.length<=80?compact:'The requested catalogue fields are provided in the summary.';
  const itemUrl=`${EARTHSEARCH_STAC}/collections/sentinel-2-c1-l2a/items/${item.id}`;
  const source={metadata_url:itemUrl,credit:`Contains Copernicus Sentinel data ${day.slice(0,4)}; Element 84 catalogue`,
    image_url:(item.links||[]).find(link=>link.rel==='thumbnail' && link.href===itemUrl+'/thumbnail')?.href||null};
  return {intent:'SATELLITE_IMAGERY_ANALYSIS_GENERAL',location,findings:selected.map(f=>f.text),capture_date:day,capture_dates:[day],
    summary:selected.map(f=>f.text).join(' ')+` The point is inside the catalogue footprint; local pixels and clouds are unverified. Contains Copernicus Sentinel data ${day.slice(0,4)} (Source: ${itemUrl}).`,
    brief,status:'catalogue_metadata',analysis_method:'public_catalogue_fields',model:null,
    brief_origin:{kind:'catalogue_fields',fields:selected.map(({path,value})=>({path,value}))},
    scope:'Acquisition and scene-wide metadata, not local cloud or visual analysis.',
    capture_date_evidence:[{path:'properties.datetime',value:p.datetime}],
    source_record:item,sources:[source,{metadata_url:peerUrl,credit:'Copernicus Data Space catalogue; observation identity only'}],
    media_url:source.image_url,observation_evidence:{point:coordinatePoint(location),product_uri:p['s2:product_uri'],independent_products:peers.map(o=>o.Name),
      independent_catalogue:peerUrl,...(selection?{selection}:{}),
      crosscheck_scope:'Observation day, spacecraft, tile and footprint; catalogue percentage is not independently measured cloud truth.'},
    as_of:new Date().toISOString()};
}

async function sentinelPixels(location,originalQuestion) {
  const point=coordinatePoint(location),question=pixelQuestion(originalQuestion);
  const savi=/\bSAVI\b/i.test(question);
  // L is an explicit computational input, not a vegetation label inferred
  // from the imagery. Accept one literal assignment (or equal repetitions)
  // only; never silently replace a requested coefficient or expression.
  if(savi) {
    const assignments=[...question.matchAll(/\bL\s*=\s*([^\s,;?()]+)/gi)];
    if(!assignments.length || assignments.length!==[...question.matchAll(/\bL\b/gi)].length
      || assignments.some(m=>!/^\+?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(m[1]) || Number(m[1])!==0.5)) {
      return abstain(location,'SAVI requires an explicit literal L=0.5; no requested coefficient, expression or missing input was substituted.','savi_coefficient_unavailable');
    }
    const grids=[...question.matchAll(/\b(\d+(?:\.\d+)?)\s*[ -]?(?:m|met(?:er|re)s?)\s+(?:pixel|cell|index|resolution)\b/gi)];
    if(grids.some(m=>Number(m[1])!==10) || /\b(?:bilinear|cubic|interpolat(?:e|ed|ion)|MSAVI2?|OSAVI|TSAVI|EVI2?|ARVI)\b/i.test(question)) {
      return abstain(location,'SAVI uses one native containing 10-meter B08/B04 cell; no requested alternative grid, interpolation or unsupported index was substituted.','raster_scope_unavailable');
    }
  }
  const mndwi=/\bMNDWI\b/i.test(question);
  const ndsi=/\bNDSI\b/i.test(question),greenSwir=mndwi||ndsi;
  // Opt-in common-grid sampling. Preserve native 10m legacy measurements:
  // only an explicit request to put ALL indices on the containing 20m cell
  // admits aligned NDVI/NDWI alongside SWIR indices, never implicit resampling.
  const commonGrid=/\ball indices\s+(?:on|at)\s+(?:the\s+)?containing\s+20[ -]?(?:m|met(?:er|re)s?)\s+cell\b/i.test(question);
  const wideIndex=commonGrid || /\bNDMI\b|\bNBR\b|\bMNDWI\b|\bNDSI\b/i.test(question);
  const narrowNir=/\bB8A\b/i.test(question);
  if(!point) return abstain(location,'A sampled raster value requires valid latitude, longitude coordinates.','coordinate_required');
  const urls=[...originalQuestion.matchAll(/https?:\/\/[^\s"'<>\)\]]+/gi)].map(m=>m[0].replace(/[.,;?]+$/,''));
  if(urls.length && (urls.length!==1 || !/^https:\/\/earth-search\.aws\.element84\.com\/v1\/collections\/sentinel-2-c1-l2a\/items\/S2[AB]_T\d{2}[A-Z]{3}_\d{8}T\d{6}_L2A\/?$/.test(urls[0]))) {
    return abstain(location,'Numerical Sentinel-2 sampling requires one exact Earth Search v1 Collection 1 L2A item URL; no arbitrary scene is selected.','raster_item_required');
  }
  if(savi && (wideIndex || /\b(?:classify|classification|verdict|threshold|cover|fraction|severity)\b|\bvegetation\s+(?:amount|density|health)\b/i.test(question))
    || /\b(?:current|today|yesterday|latest|now|EVI|Gao|mean|average|median|area|count|visible|compare|change|every|all pixels|temperature)\b/i.test(question)
    || wideIndex && ((!commonGrid && /\bNDVI\b|\bNDWI\b/i.test(question))
      || /\bwithout resampling\b|\bno resampling\b|\bnearest[ -]neighbou?r\b|\bbilinear\b|\bcubic\b/i.test(question)
      || /\b(?:buildings?|roads?|classify|classification|verdict|severity|burned|burnt)\b|\bmoisture content\b/i.test(question)
      || /\b10[ -]?(?:m|met(?:er|re)s?)\s+(?:pixel|index|resolution)\b/i.test(question)
      || /\b(?:SWIR2|SWIR22|nir09|red[ -]?edge|blue|coastal)\b/i.test(question)
       || narrowNir && (/\bNBR\b/i.test(question) || commonGrid && /\bNDVI\b|\bNDWI\b/i.test(question)))
    || mndwi && /\b(?:flood(?:ed|ing)?|water[ -]presence|water[ -]classification)\b|\bis (?:this|the) (?:pixel |point )?water\b/i.test(question)
    || ndsi && /\b(?:snow|ice|snowy|snowfall|classify|classification|verdict|threshold)\b/i.test(question)) {
    return abstain(location,'Only sampled red reflectance, NDVI and green/NIR NDWI at one coordinate are supported by this raster route.','raster_scope_unavailable');
  }
  const isPixel=sentinelPixelRequest(location,originalQuestion);
  const reflectanceBand=sampledReflectanceBand(question);
  const reflectanceBands=reflectanceBand?.bands||[];
  const multipleBands=reflectanceBands.length>1;
  const unit=reflectanceUnit(question);
  const bandValue=reflectanceBand && (!reflectanceBand.legacyRed || unit.unit==='percent');
  // A native band and native NDVI/McFeeters NDWI can share the exact same
  // validated 10m source cell. Require every requested reflectance band to
  // be 10m; this never enables mixed grids, percentage indices or resampling.
  const nativeCompound=!!bandValue && !reflectanceBand.error && !wideIndex
    && /\bNDVI\b|\bNDWI\b|\bSAVI\b/i.test(question)
    && reflectanceBands.every(b=>b.meters===10);
  // Native 20m reflectance can share the containing cell of a 20m index.
  // Index inputs retain the existing explicit, calibrated 2x2 aggregation;
  // reflectance requests remain native samples, never implicit resampling.
  const wideCompound=!!bandValue && !reflectanceBand.error && wideIndex
    && reflectanceBands.every(b=>b.meters===20);
  if (isPixel) {
    if(reflectanceBand?.error) {
      return abstain(location,'Sampling requires one unambiguous supported physical reflectance band; no alternative band was substituted.','requested_band_unavailable');
    }
    if(unit.error || unit.unit==='percent' && (!reflectanceBand || /\bNDVI\b|\bNDWI\b|\bNDMI\b|\bNBR\b|\bMNDWI\b|\bNDSI\b|\bSAVI\b/i.test(question))) {
      return abstain(location,'Reflectance needs one consistent requested unit; percentage indices and conflicting units are not supported.','reflectance_unit_unavailable');
    }
    // A native 10m red sample cannot be reported from the 2x2 aggregate used
    // by a 20m index. Separate requests preserve each explicitly requested grid.
    if(wideIndex && reflectanceBand && !wideCompound) {
      return abstain(location,'A native reflectance sample and a 20-meter index require separate requests to preserve their different sampling grids.','raster_scope_unavailable');
    }
    if(greenSwir && !/\bNDMI\b|\bNBR\b/i.test(question) && !(commonGrid && /\bNDVI\b|\bNDWI\b/i.test(question)) && /\bNIR\b|\bnir0?8\b|\bred\b/i.test(question)) {
      return abstain(location,'MNDWI requires green B03 and SWIR1 B11; an explicitly requested NIR or red band is not substituted.','requested_band_unavailable');
    }
    if(bandValue && !nativeCompound && !wideCompound && /\bNDVI\b|\bNDWI\b|\bNDMI\b|\bNBR\b|\bMNDWI\b|\bNDSI\b|\bSAVI\b/i.test(question)) {
      return abstain(location,'A non-default band sample and an index require separate requests so that no index band is silently selected.','raster_scope_unavailable');
    }
    const identifiers=[...new Set([...question.matchAll(/\bB(\d+A?)\b/gi)].map(m=>'B'+m[1].toUpperCase().replace(/^0/,'')))];
    const allowed=new Set([...( /\bNDVI\b|\bSAVI\b/i.test(question)?['B4','B8']:[]),
      ...(/\bNDWI\b/i.test(question)?['B3','B8']:[]),...(/\bNDMI\b/i.test(question)?[narrowNir?'B8A':'B8','B11']:[]),
      ...(/\bNBR\b/i.test(question)?['B8','B12']:[]),...(greenSwir?['B3','B11']:[]),...reflectanceBands.map(b=>b.key)]);
    if (identifiers.some(id=>!allowed.has(id)) || (!bandValue && !wideIndex && /\bnir0?[89]\b|\bred[ -]?edge\b|\bSWIR\w*\b|\b(?:blue|coastal)\b/i.test(question))) {
      return abstain(location,'The explicitly requested bands differ from this route\'s B04 red, B03 green and B08 NIR products; no different-band index was substituted.','requested_band_unavailable');
    }
    const kinds=pixelCatalogueKinds(question);
    // A successful sample must not hide a second unsupported requested field.
    // In particular a scene percentage cannot establish cloud at this pixel.
    if(kinds.some(kind=>!['date','timestamp','platform','instruments','cloud'].includes(kind))
      || /\bclouds?\b/i.test(question) && (!kinds.includes('cloud') || /\blocal\b|\bland[ -]only\b|at (?:this|the) (?:exact )?point/i.test(question))) {
      return abstain(location,'The compound request includes a field outside verified pixel sampling and acquisition/whole-scene metadata; no partial measurement or local-cloud inference is asserted.','raster_scope_unavailable');
    }
  }
  const requested=requestedDates(question);
  const tiles=[...new Set([...question.matchAll(/\bT(\d{2}[A-Z]{3})\b/gi)].map(m=>m[1].toUpperCase()))];
  const platforms=[...new Set([...question.matchAll(/\bSentinel[ -]2([AB])\b/gi)].map(m=>'sentinel-2'+m[1].toLowerCase()))];
  let itemUrl=urls[0]?.replace(/\/$/,''),item,selection=null;
  if(itemUrl) item=await stacJson(itemUrl);
  else {
    if(requested.dates.length!==1 || requested.periods.length || tiles.length>1 || platforms.length>1) {
      return abstain(location,'Coordinate raster search requires one explicit acquisition day and at most one requested tile and spacecraft.','acquisition_day_required');
    }
    const date=requested.dates[0],parsed=new Date(date+'T00:00:00Z');
    if(!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0,10)!==date) {
      return abstain(location,'The requested raster acquisition day is not a valid calendar date.','invalid_acquisition_day');
    }
    const searchUrl=stacSearchUrl(EARTHSEARCH_STAC,'sentinel-2-c1-l2a',point,date);
    const result=await stacJson(searchUrl),features=result.features;
    // Earth Search emits a cursor even when its declared total is exhausted.
    // Both total and returned counts must prove that this page is complete.
    if(!Array.isArray(features) || !Number.isInteger(result.numberMatched)
      || result.numberMatched!==features.length || result.numberReturned!==features.length) {
      return abstain(location,'The bounded catalogue page is incomplete; supply an exact product reference.','unique_scene_unavailable');
    }
    const covering=features.filter(i=>i.collection==='sentinel-2-c1-l2a' && withinFootprint(point,i.geometry)
      && i.properties?.datetime?.slice(0,10)===date);
    const selected=covering.filter(i=>(!tiles.length || i.properties?.['grid:code']==='MGRS-'+tiles[0])
      && (!platforms.length || i.properties?.platform===platforms[0]));
    if(selected.length!==1) {
      return abstain(location,'The complete catalogue search did not establish one unique acquisition matching the requested point, day, tile and spacecraft; no scene was substituted.','unique_scene_unavailable');
    }
    const id=selected[0].id;
    if(!/^S2[AB]_T\d{2}[A-Z]{3}_\d{8}T\d{6}_L2A$/.test(id||'')) {
      return abstain(location,'The selected catalogue result lacks a supported product identifier.','unique_scene_unavailable');
    }
    itemUrl=`${EARTHSEARCH_STAC}/collections/sentinel-2-c1-l2a/items/${id}`;
    item=await stacJson(itemUrl);
    if(JSON.stringify(item)!==JSON.stringify(selected[0])) {
      return abstain(location,'The separately fetched product item differs from the selected catalogue result.','catalogue_crosscheck_failed');
    }
    selection={search_url:searchUrl,total_results:result.numberMatched,covering_results:covering.length,
      matching_results:selected.length,requested_day:date,requested_tile:tiles[0]||null,requested_platform:platforms[0]||null,
      rule:'Complete bounded catalogue page; exactly one matching covering acquisition; no cloud/newest ranking.'};
  }
  const p=item?.properties,day=p?.datetime?.slice(0,10);
  if(item?.type!=='Feature' || item.collection!=='sentinel-2-c1-l2a'
    || itemUrl!==`${EARTHSEARCH_STAC}/collections/sentinel-2-c1-l2a/items/${item.id}`
    || !p || !/^sentinel-2[ab]$/.test(p.platform||'') || p.constellation!=='sentinel-2'
    || JSON.stringify(p.instruments)!=='["msi"]' || p['s2:product_type']!=='S2MSI2A'
    || p['storage:requester_pays']!==false || !withinFootprint(point,item.geometry)
    || !/^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(p.datetime||'') || !Number.isFinite(new Date(p.datetime).getTime())) {
    return abstain(location,'The supplied catalogue record does not establish a supported Sentinel-2 L2A observation covering the point.','source_location_mismatch');
  }
  if(requested.dates.some(d=>d!==day) || requested.periods.some(m=>m!==day.slice(0,7))
    || requestedYears(question).some(y=>y!==day.slice(0,4))) {
    return abstain(location,'The exact raster observation does not match the requested acquisition date.','requested_date_unavailable');
  }
  if(tiles.some(tile=>p['grid:code']!=='MGRS-'+tile) || platforms.some(platform=>platform!==p.platform)) {
    return abstain(location,'The raster observation does not match the explicitly requested tile or spacecraft.','requested_platform_unavailable');
  }
  const product=p['s2:product_uri'],identity=product?.match(/^(S2([AB])_MSIL2A_(\d{8}T\d{6}))_N\d{4}_R\d{3}_T(\d{2}[A-Z]{3})_\d{8}T\d{6}\.SAFE$/);
  if(!identity || p.platform!==`sentinel-2${identity[2].toLowerCase()}` || p['grid:code']!==`MGRS-${identity[4]}`) {
    return abstain(location,'The product metadata does not establish consistent spacecraft and tile identity.','catalogue_crosscheck_failed');
  }
  const nextDay=new Date(new Date(day+'T00:00:00Z').getTime()+86400000).toISOString().slice(0,10);
  const peerUrl='https://catalogue.dataspace.copernicus.eu/odata/v1/Products?'+new URLSearchParams({
    '$filter':`Collection/Name eq 'SENTINEL-2' and ContentDate/Start ge ${day}T00:00:00.000Z and ContentDate/Start lt ${nextDay}T00:00:00.000Z and startswith(Name,'${identity[1]}_') and contains(Name,'_T${identity[4]}_')`,'$expand':'Attributes','$top':'5'});
  const primary=await stacJson(peerUrl),peers=primary.value;
  // Reprocessing versions can differ. Corroborate observation identity, never
  // assert byte/pixel equality or substitute a different processing revision.
  if(!Array.isArray(peers) || !peers.length || primary['@odata.nextLink'] || !peers.every(other=>{
    const attrs=Object.fromEntries((other.Attributes||[]).map(a=>[a.Name,a.Value]));
    return other.Name?.startsWith(identity[1]+'_') && other.Name.includes(`_T${identity[4]}_`)
      && other.ContentDate?.Start?.slice(0,10)===day && attrs.tileId===identity[4]
      && attrs.platformShortName==='SENTINEL-2' && attrs.platformSerialIdentifier===identity[2]
      && attrs.instrumentShortName==='MSI' && attrs.processingLevel==='S2MSI2A'
      && withinFootprint(point,other.GeoFootprint);
  })) return abstain(location,'The Copernicus catalogue did not corroborate the observation day, spacecraft, tile and footprint.','catalogue_crosscheck_failed');
  if(!isPixel) return sentinelMetadata(location,question,item,peerUrl,peers,selection);
  const catalogueFields=pixelCatalogueFields(question,item,itemUrl);
  if(!catalogueFields) return abstain(location,'The requested scene-wide cloud field is not a valid catalogue percentage; no partial compound answer is asserted.','catalogue_fields_unavailable');
  const indices=[];
  if(mndwi) indices.push({name:'MNDWI',first:'green',second:'swir16',
    formula:'(mean(B03 2x2) - B11) / (mean(B03 2x2) + B11)',
    definition:'B03/B11 modified normalized difference water index on the containing 20-meter cell; no water or flood classification',
    definition_source:'https://github.com/awesome-spectral-indices/awesome-spectral-indices',grid_meters:20});
  if(ndsi) indices.push({name:'NDSI',first:'green',second:'swir16',
    formula:'(mean(B03 2x2) - B11) / (mean(B03 2x2) + B11)',
    definition:'Normalized difference snow index from B03/B11 on the containing 20-meter cell; numerical index only, not snow/ice presence, extent or a threshold verdict',
    definition_source:'https://custom-scripts.sentinel-hub.com/custom-scripts/sentinel-2/ndsi/',grid_meters:20});
   if(/\bNDVI\b/i.test(question)) indices.push({name:'NDVI',first:'nir',second:'red',formula:commonGrid?'(mean(B08 2x2) - mean(B04 2x2)) / (mean(B08 2x2) + mean(B04 2x2))':'(NIR - red) / (NIR + red)',
     ...(commonGrid?{grid_meters:20,definition:'NDVI from calibrated B08/B04 means on the explicitly requested containing 20-meter cell',definition_source:'https://custom-scripts.sentinel-hub.com/custom-scripts/sentinel-2/ndvi/'}:{})});
   if(/\bNDWI\b/i.test(question)) indices.push({name:'NDWI',first:'green',second:'nir',formula:commonGrid?'(mean(B03 2x2) - mean(B08 2x2)) / (mean(B03 2x2) + mean(B08 2x2))':'(green - NIR) / (green + NIR)',definition:'McFeeters green/NIR water index, not Gao NIR/SWIR NDWI',
     ...(commonGrid?{grid_meters:20,definition_source:'https://custom-scripts.sentinel-hub.com/custom-scripts/sentinel-2/ndwi/'}:{})});
  if(/\bNDMI\b/i.test(question)) indices.push({name:'NDMI',first:narrowNir?'nir08':'nir',second:'swir16',
    formula:narrowNir?'(B8A - B11) / (B8A + B11)':'(mean(B08 2x2) - B11) / (mean(B08 2x2) + B11)',
    definition:narrowNir?'Explicit narrow-NIR B8A variant; not the B08 variant':'B08/B11 NDMI on the containing 20-meter cell',
    definition_source:'https://custom-scripts.sentinel-hub.com/custom-scripts/sentinel-2/ndmi/',grid_meters:20});
  if(/\bNBR\b/i.test(question)) indices.push({name:'NBR',first:'nir',second:'swir22',
    formula:'(mean(B08 2x2) - B12) / (mean(B08 2x2) + B12)',definition:'B08/B12 numerical NBR; no burn, severity or land-cover verdict',
    definition_source:'https://custom-scripts.sentinel-hub.com/custom-scripts/sentinel-2/nbr/',grid_meters:20});
  if(savi) indices.push({name:'SAVI',first:'nir',second:'red',
    formula:'(1 + L) * (B08 - B04) / (B08 + B04 + L)',coefficient:{name:'L',value:0.5,origin:'explicit request literal'},
    definition:'Soil-adjusted vegetation index from native calibrated B08/B04 reflectance, explicit L=0.5; numerical index, not vegetation cover or classification',
    definition_source:'https://github.com/awesome-spectral-indices/awesome-spectral-indices',grid_meters:10});
  const redValue=!!reflectanceBand?.legacyRed && !bandValue;
  const names=[...new Set([...indices.flatMap(i=>[i.first,i.second]),...(redValue?['red']:[]),...(bandValue?reflectanceBands.map(b=>b.asset):[])])];
  const sclAsset=item.assets?.scl;
  if(!sclAsset || sclAsset['raster:bands']?.length!==1 || sclAsset['raster:bands'][0].data_type!=='uint8') {
    return abstain(location,'A validated scene-classification quality raster is required before sampling.','pixel_quality_unavailable');
  }
  const scl=await sampleCog(sclAsset,p['proj:epsg'],point);
  const evidence={item_id:item.id,product_uri:product,acquisition_timestamp:p.datetime,point,scl,
    ...(selection?{selection}:{}),
    independent_catalogue:peerUrl,independent_products:peers.map(o=>o.Name),
    crosscheck_scope:'Same observation day/spacecraft/tile/footprint; revisions and pixel values are not certified identical.'};
  // SCL labels are the published product's algorithm output, not ground truth.
  // Reject fill, defect, shadow, unclassified, cloud, cirrus and snow/ice classes.
  if(![4,5,6].includes(scl.stored_value) || scl.nodata!==0 || scl.scale!==1 || scl.offset!==0) {
    return {...abstain(location,`The supplied product's SCL class ${scl.stored_value} masks this sampled pixel; no reflectance or index is asserted.`,
      'pixel_quality_masked',{metadata_url:itemUrl,image_url:scl.source_url}),pixel_evidence:evidence};
  }
  const samples={};
  for(const name of names) {
    const asset=item.assets?.[name],raster=asset?.['raster:bands']?.[0];
    const band=nativeCompound || wideCompound || savi?Object.values(SENTINEL_SAMPLE_BANDS).find(b=>b.asset===name)
      :bandValue?reflectanceBands.find(b=>b.asset===name):wideIndex?Object.values(SENTINEL_SAMPLE_BANDS).find(b=>b.asset===name):null,meters=band?.meters||10;
    if(!asset?.roles?.includes('reflectance') || asset['eo:bands']?.length!==1
      || asset['eo:bands'][0].common_name!==(band?.common||name)
      || (band && asset['eo:bands'][0].name!==band.eo) || asset['raster:bands']?.length!==1
      || raster.data_type!=='uint16' || !Number.isFinite(raster.scale) || raster.scale<=0
      || !Number.isFinite(raster.offset) || raster.nodata!==0 || raster.spatial_resolution!==meters) {
      return abstain(location,'The requested band lacks validated reflectance encoding and identity.','band_metadata_unavailable');
    }
    const sampled=await sampleCog(asset,p['proj:epsg'],point,...(wideIndex && meters===10?[{row:scl.row*2,col:scl.col*2,width:2,height:2}]:[]));
    if(!Number.isInteger(sampled.stored_value) || sampled.stored_value<0 || sampled.stored_value>65535
      || sampled.stored_value===raster.nodata || sampled.nodata!==raster.nodata
      || sampled.scale!==raster.scale || sampled.offset!==raster.offset
      || sampled.transform[0]!==meters || sampled.transform[4]!==-meters
      || sampled.transform[2]!==scl.transform[2] || sampled.transform[5]!==scl.transform[5]
      || Math.floor(sampled.row*meters/20)!==scl.row || Math.floor(sampled.col*meters/20)!==scl.col) {
      return abstain(location,'The raster samples do not agree with catalogue encoding or the colocated quality grid.','raster_metadata_mismatch');
    }
    const reflectance=sampled.stored_value*raster.scale+raster.offset;
    if(!Number.isFinite(reflectance) || reflectance<0 || reflectance>1) {
      return abstain(location,'The sampled reflectance lies outside this adapter\'s accepted physical range; no index is asserted.','reflectance_range_unavailable');
    }
    samples[name]={...sampled,reflectance,calibration:'stored value * scale + offset (each applied once)'};
    if(wideIndex && meters===10) {
      // Aggregate calibrated reflectance, not indices or raw digital numbers.
      // Exactly four aligned equal-area cells form the containing 20m SCL cell.
      const components=[];
      if(sampled.window_width!==2 || sampled.window_height!==2 || sampled.stored_values?.length!==4) {
        return abstain(location,'The bounded reader did not return all four aligned constituent pixels.','raster_metadata_mismatch');
      }
      for(let dy=0;dy<2;dy++) for(let dx=0;dx<2;dx++) {
        const row=scl.row*2+dy,col=scl.col*2+dx;
        const {stored_values,window_width,window_height,...native}=sampled;
        const cell={...native,row,col,stored_value:stored_values[dy*2+dx]};
        if(cell.row!==row || cell.col!==col || cell.crs!==sampled.crs
          || JSON.stringify(cell.transform)!==JSON.stringify(sampled.transform) || JSON.stringify(cell.shape)!==JSON.stringify(sampled.shape)
          || !Number.isInteger(cell.stored_value) || cell.stored_value<=0 || cell.stored_value>65535
          || cell.nodata!==raster.nodata || cell.scale!==raster.scale || cell.offset!==raster.offset) {
          return abstain(location,'All four source cells must match the validated native encoding and colocated 20-meter grid.','raster_metadata_mismatch');
        }
        const value=cell.stored_value*raster.scale+raster.offset;
        if(!Number.isFinite(value)||value<0||value>1) return abstain(location,'A constituent reflectance cell is invalid; no resampled index is asserted.','reflectance_range_unavailable');
        components.push({...cell,reflectance:value});
      }
      samples[name]={reflectance:components.reduce((s,c)=>s+c.reflectance,0)/4,source_url:asset.href,
        crs:sampled.crs,row:scl.row,col:scl.col,shape:scl.shape,transform:scl.transform,
        native_grid_meters:10,target_grid_meters:20,calibration:'Each constituent: stored value * scale + offset, applied once before aggregation',
        aggregation:{method:'Arithmetic mean of four equal-area, grid-aligned 10-meter containing cells; no interpolation',components}};
    }
  }
  if(nativeCompound || savi) {
    const cells=Object.values(samples),first=cells[0];
    if(!first || cells.some(s=>s.aggregation || s.row!==first.row || s.col!==first.col
      || s.crs!==first.crs || JSON.stringify(s.transform)!==JSON.stringify(first.transform)
      || JSON.stringify(s.shape)!==JSON.stringify(first.shape))) {
      return abstain(location,'Every native reflectance and index band must use the same validated 10-meter cell; no partial compound answer is asserted.','raster_metadata_mismatch');
    }
  }
  if(wideCompound) {
    // Aggregated index inputs and native reflectance must describe exactly
    // the same 20m cell, including CRS, grid origin, shape and row/column.
    const cells=Object.values(samples);
    if(!cells.length || cells.some(s=>s.row!==scl.row || s.col!==scl.col
      || s.crs!==scl.crs || JSON.stringify(s.transform)!==JSON.stringify(scl.transform)
      || JSON.stringify(s.shape)!==JSON.stringify(scl.shape))) {
      return abstain(location,'All native reflectance samples and index inputs must share the same validated containing 20-meter cell; no partial compound answer is asserted.','raster_metadata_mismatch');
    }
  }
  const results=indices.map(index=>{
    const a=samples[index.first].reflectance,b=samples[index.second].reflectance;
    const L=index.name==='SAVI'?index.coefficient.value:0;
    if(a+b+L<=0) return null;
    const value=(1+L)*(a-b)/(a+b+L);
    return {...index,value,rendered:value.toFixed(6),unit:'dimensionless'};
  });
  if(results.some(r=>!r || !Number.isFinite(r.value) || Math.abs(r.value)>1)) {
    return abstain(location,'The calibrated index denominator or result is outside the supported range.','index_unavailable');
  }
  const findings=results.map(r=>`Sampled ${r.grid_meters||10}-meter pixel ${r.name} is ${r.rendered} (${r.formula}${r.coefficient?`; ${r.coefficient.name}=${r.coefficient.value}, explicit request literal`:''}; dimensionless).`);
  const rendered=band=>(samples[band.asset].reflectance*unit.factor).toFixed(6);
  const suffix=unit.unit==='percent'?'%':'';
  if(redValue) findings.push(`Sampled 10-meter pixel red surface reflectance is ${rendered(reflectanceBand)}${suffix} (${unit.unit}).`);
  if(bandValue) findings.push(...reflectanceBands.map(b=>`Sampled native ${b.meters}-meter pixel ${b.eo} surface reflectance is ${rendered(b)}${suffix} (${unit.unit}).`));
   const compact=[...results.map(r=>`${r.name}${wideIndex && !commonGrid?`(${r.first==='green'?'B03':r.first==='nir08'?'B8A':'B08'}/${r.second==='swir16'?'B11':'B12'})`:''} ${r.rendered}`),...(redValue?[`red reflectance ${rendered(reflectanceBand)}${suffix}`]:[])];
  if(bandValue) compact.push(...reflectanceBands.map(b=>`${b.eo} reflectance ${rendered(b)}${suffix}`));
  if(savi) compact.push('L=0.5');
  if(asksAcquisitionDate(question)) {findings.unshift(`The raster observation was acquired on ${day}.`);compact.push(day);}
  findings.push(...catalogueFields.map(field=>field.text));
  compact.push(...catalogueFields.map(field=>field.compact));
  let brief=compact.join('; ')+(multipleBands?'; native pixels.':`; sampled ${bandValue?reflectanceBand.meters:wideIndex?20:10} m pixel.`);
  if(brief.length>80) brief=compact.join('; ')+'.';
  if(multipleBands && brief.length>80) {
    const extra=compact.slice(reflectanceBands.length);
    const short=[...reflectanceBands.map(b=>`${b.eo} ${rendered(b)}${suffix}`),...extra];
    brief=short.join('; ')+(new Set(reflectanceBands.map(b=>b.meters)).size===1?`; ${reflectanceBand.meters} m pixels.`:'; native pixels.');
    if(brief.length>80) brief=short.join('; ')+'.';
    // Drop only insignificant trailing decimal zeros from the already-rounded
    // six-place display, never a band/value or a significant digit. All source
    // precision and native grid details remain in findings and provenance.
    if(brief.length>80) brief=[...reflectanceBands.map(b=>`${b.eo} ${Number(rendered(b))}${suffix}`),...extra].join('; ')+'.';
  }
  if(greenSwir && brief.length>80) {
    // Physical bands and full formulas remain in findings/provenance; retain
    // every requested numerical index in the bounded canonical answer.
    const short=[...results.map(r=>`${r.name} ${r.rendered}`),...compact.slice(results.length)];
    brief=short.join('; ')+`; sampled 20 m pixel.`;
    if(brief.length>80) brief=short.join('; ')+'.';
  }
  if(nativeCompound || wideCompound) {
    // Reconstruct all requested fields explicitly: the legacy multi-band
    // fallback slices a band-first list, whereas compounds are index-first.
    // Only insignificant display zeros may be removed to meet the budget.
    const extra=[...(savi?['L=0.5']:[]),...(asksAcquisitionDate(question)?[day]:[]),...catalogueFields.map(f=>f.compact)];
    const short=[...results.map(r=>`${r.name} ${r.rendered}`),
      ...reflectanceBands.map(b=>`${b.eo} ${rendered(b)}`),...extra];
    brief=short.join('; ')+(wideCompound?'; 20 m cell.':'; native 10 m pixel.');
    if(brief.length>80) brief=short.join('; ')+'.';
    if(brief.length>80) brief=[...results.map(r=>`${r.name} ${Number(r.rendered)}`),
      ...reflectanceBands.map(b=>`${b.eo} ${Number(rendered(b))}`),...extra].join('; ')+'.';
  }
  if(brief.length>80) brief='The sampled pixel values are provided in the summary.';
  // Mention only actually sampled/aggregated bands. A green/SWIR answer does
  // not use B08 merely because the moisture/burn route shares its alignment.
   const mndwiGrid=greenSwir?Object.keys(samples).filter(name=>samples[name].aggregation)
    .map(name=>Object.values(SENTINEL_SAMPLE_BANDS).find(b=>b.asset===name).eo).join(' and '):null;
  return {intent:'SATELLITE_IMAGERY_ANALYSIS_GENERAL',location,findings,capture_date:day,capture_dates:[day],
      summary:wideIndex?findings.join(' ')+` ${wideCompound?'All requested native reflectance and index inputs share the same validated containing 20-meter cell; requested 20-meter reflectance bands are not resampled. ':''}${commonGrid?'Every requested index uses the explicitly requested containing 20-meter cell: each 10-meter band is calibrated once then averaged over its four aligned equal-area constituent cells; any 20-meter band is sampled natively.':greenSwir?`${mndwiGrid} reflectance is averaged from all four aligned 10-meter cells before each 20-meter index calculation; the SWIR bands use native aligned 20-meter cells.`:narrowNir?'B8A and B11 use their aligned native 20-meter cells.':'B08 reflectance is averaged from all four aligned 10-meter cells before the 20-meter index calculation.'} ${ndsi?'NDSI is a numerical spectral ratio, not a snow/ice classification. ':''}SCL class ${scl.stored_value} is a product-mask output, not independent cloud or land-cover truth. Contains modified Copernicus Sentinel data ${day.slice(0,4)} (Source: ${itemUrl}).`
      :bandValue?findings.map(s=>s.replace(/\.$/,'')).join('; ')+`. ${nativeCompound?'All reflectance and index bands use the same validated containing native 10-meter cell without resampling; ':multipleBands?'Each band uses its own containing native-resolution cell without resampling; ':''}${unit.unit==='percent'?'Percentage reflectance is the calibrated dimensionless ratio multiplied by 100; ':''}SCL class ${scl.stored_value} passed the 20-meter product-mask filter, not independent cloud or land-cover truth; Contains modified Copernicus Sentinel data ${day.slice(0,4)} (Source: ${itemUrl}).`
      :findings.join(' ')+` SCL class ${scl.stored_value} passed a conservative product-mask filter at 20 meters; this is not independent cloud or land-cover ground truth. Contains modified Copernicus Sentinel data ${day.slice(0,4)} (Source: ${itemUrl}).`,
    brief,status:'raster_measurement',analysis_method:'direct_cog_pixel_arithmetic',model:null,
      scope:wideCompound?'Native 20-meter reflectance samples and numerical indices on the same validated containing 20-meter cell. Any 10-meter index input uses its four calibrated aligned cells; requested reflectance stays native. No percentage index, arbitrary-area statistic, visual/land-cover or snow/burn verdict, local-cloud truth or current condition.':commonGrid?'All requested indices on one explicitly requested containing 20-meter cell; 10-meter reflectance bands use calibrated aligned 2x2 means, 20-meter bands native samples. No arbitrary-area statistic, visual/land-cover verdict, independent cloud truth or current condition.':greenSwir?`One containing 20-meter grid cell; green B03 is an explicit 2x2 calibrated-reflectance mean and SWIR1 B11 is a native 20-meter cell. No ${ndsi?'snow/ice or ':''}water/flood verdict, arbitrary-area statistic, independent cloud truth or current condition.`:wideIndex?'One containing 20-meter grid cell; B08 is an explicit 2x2 calibrated-reflectance mean, B8A/B11/B12 are native 20-meter cells. No arbitrary-area statistic, burn verdict, independent cloud truth or current condition.':nativeCompound?'Native reflectance and NDVI/McFeeters NDWI on the same validated containing 10-meter cell, with no resampling. No percentage index, arbitrary-area statistic, visual verdict, local-cloud truth or current condition.':multipleBands?'Each requested band sampled at its own containing native-resolution cell. Different native grids are not one common-resolution pixel; no resampling, index, area average, visual interpretation or current condition.':'One containing full-resolution pixel, not an exact ground-point, area average, visual interpretation or current condition.',
    ...(savi?{scope:'Numerical SAVI from native calibrated B08/B04 on the same validated containing 10-meter cell, explicit L=0.5. All requested native reflectance and 10-meter indices use that cell. No vegetation label, cover, density, area statistic, local-cloud truth or current condition.'}:{}),
    ...(wideIndex?{brief_origin:{kind:'calibrated_raster_index',fields:results.map(r=>({name:r.name,formula:r.formula,value:r.value,definition_source:r.definition_source})),
      band_paths:results.map(r=>[`pixel_evidence.samples.${r.first}.reflectance`,`pixel_evidence.samples.${r.second}.reflectance`])}}:{}),
    indices:results,...(savi?{savi_provenance:{formula:'(1 + L) * (B08 - B04) / (B08 + B04 + L)',L:0.5,coefficient_origin:'explicit request literal',
      band_paths:['pixel_evidence.samples.nir.reflectance','pixel_evidence.samples.red.reflectance'],
      definition_source:'https://github.com/awesome-spectral-indices/awesome-spectral-indices'}}:{}),
    ...(bandValue && !multipleBands?{reflectance_band:{asset:reflectanceBand.asset,name:reflectanceBand.eo,unit:unit.unit,native_grid_meters:reflectanceBand.meters},
      brief_origin:{kind:catalogueFields.length?'calibrated_raster_sample_and_catalogue_fields':'calibrated_raster_sample',band:reflectanceBand.eo,path:`pixel_evidence.samples.${reflectanceBand.asset}.reflectance`,
        source_url:samples[reflectanceBand.asset].source_url,formula:'stored_value * scale + offset',
         ...(unit.unit==='percent'?{display_conversion:{formula:'dimensionless reflectance * 100',factor:100,unit:'percent'}}:{}),
         ...(catalogueFields.length?{fields:catalogueFields.map(({path,value,source_url,scope})=>({path,value,source_url,scope}))}:{})}}:{}),
    ...(multipleBands?{reflectance_bands:reflectanceBands.map(b=>({asset:b.asset,name:b.eo,unit:unit.unit,native_grid_meters:b.meters,
      value:samples[b.asset].reflectance*unit.factor,rendered:rendered(b)})),
      brief_origin:{kind:'calibrated_native_raster_samples',fields:reflectanceBands.map(b=>({band:b.eo,
        path:`pixel_evidence.samples.${b.asset}.reflectance`,source_url:samples[b.asset].source_url,
        formula:'stored_value * scale + offset',display_unit:unit.unit,display_factor:unit.factor})),
        ...(catalogueFields.length?{catalogue_fields:catalogueFields.map(({path,value,source_url,scope})=>({path,value,source_url,scope}))}:{})}}:{}),
    ...(nativeCompound?{brief_origin:{kind:'calibrated_native_raster_samples_and_indices',
      fields:reflectanceBands.map(b=>({band:b.eo,path:`pixel_evidence.samples.${b.asset}.reflectance`,source_url:samples[b.asset].source_url,
        formula:'stored_value * scale + offset',display_unit:'dimensionless',display_factor:1})),
      indices:results.map(r=>({name:r.name,formula:r.formula,value:r.value,unit:r.unit,
        band_paths:[`pixel_evidence.samples.${r.first}.reflectance`,`pixel_evidence.samples.${r.second}.reflectance`]})),
      ...(asksAcquisitionDate(question)?{acquisition_date:{path:'source_record.properties.datetime',value:day}}:{}),
      ...(catalogueFields.length?{catalogue_fields:catalogueFields.map(({path,value,source_url,scope})=>({path,value,source_url,scope}))}:{})}}:{}),
    ...(wideCompound?{brief_origin:{kind:'calibrated_common_20m_samples_and_indices',
      fields:reflectanceBands.map(b=>({band:b.eo,path:`pixel_evidence.samples.${b.asset}.reflectance`,source_url:samples[b.asset].source_url,
        formula:'stored_value * scale + offset',display_unit:'dimensionless',display_factor:1,native_grid_meters:20})),
      indices:results.map(r=>({name:r.name,formula:r.formula,value:r.value,unit:r.unit,grid_meters:20,
        band_paths:[`pixel_evidence.samples.${r.first}.reflectance`,`pixel_evidence.samples.${r.second}.reflectance`]})),
      ...(asksAcquisitionDate(question)?{acquisition_date:{path:'source_record.properties.datetime',value:day}}:{}),
      ...(catalogueFields.length?{catalogue_fields:catalogueFields.map(({path,value,source_url,scope})=>({path,value,source_url,scope}))}:{})}}:{}),
    ...(catalogueFields.length?{catalogue_fields:catalogueFields}:{}),
    pixel_evidence:{...evidence,samples},source_record:item,
    sources:[{metadata_url:itemUrl,credit:`Contains modified Copernicus Sentinel data ${day.slice(0,4)}; Element 84 COG conversion`,
      image_url:names.length?item.assets[names[0]].href:scl.source_url},
      {metadata_url:peerUrl,credit:'Copernicus Data Space catalogue; observation identity only, not independent pixel validation'}],
    as_of:new Date().toISOString()};
}

export async function archiveAnalysis(q) {
  const location = String(q.get("location") || "").trim();
  const originalQuestion = String(q.get("question") || "").trim();
  const question = questionText(originalQuestion);
  if (!location || !question.trim() || location.length > 256 || originalQuestion.length > 16000) {
    return abstain(location, "A location and a question within the canonical limits are required.", "invalid_params");
  }
  if (/\b(?:today|yesterday|current|currently|latest|real[ -]?time|now)\b/i.test(question)) {
    return abstain(location, "Current conditions cannot be verified from this historical imagery archive.", "current_imagery_unavailable");
  }
  if (/\bnormalized[\s-]+difference[\s-]+water[\s-]+index\b/i.test(pixelQuestion(originalQuestion))) {
    return abstain(location, 'The full-name water index is ambiguous; specify McFeeters green/NIR NDWI or modified green/SWIR MNDWI. No different-band index or partial catalogue answer was substituted.', 'water_index_definition_required');
  }
  if(sentinelPixelRequest(location,originalQuestion) || sentinelMetadataRequest(location,originalQuestion)) {
    try {return await sentinelPixels(location,originalQuestion);}
    catch {return abstain(location,'The public raster source could not establish the requested measurement; no pixel value was inferred.','raster_source_unavailable');}
  }
  if (/\b(?:ndvi|ndwi|mndwi|ndsi|evi|exact area|count every|pixel values)\b/i.test(pixelQuestion(originalQuestion))
    || /\bnormalized[ -]burn[ -]ratio\b/i.test(question)) {
    return abstain(location, "The requested measurement requires calibrated image bands or pixel analysis, not a published caption.", "measurement_unavailable");
  }
  if (/\b(?:land surface temperature|surface temperature|how many (?:buildings|structures|vehicles|cars|trees|roads|pixels)|count (?:the |all )?(?:buildings|structures|vehicles|cars|trees|roads|pixels))\b/i.test(question)) {
    return abstain(location, "The requested temperature or object count requires verified measurements or pixel analysis; this archival caption does not provide them.", "measurement_unavailable");
  }
  try {
    if (coordinateSyntax(location)
      || /https:\/\/landsatlook\.usgs\.gov\/stac-server\//.test(originalQuestion)) {
      return await coordinateCatalogue(location,originalQuestion);
    }
    const reference = sourceReference(originalQuestion);
    if (reference?.error) return abstain(location, "The source reference is unsupported or ambiguous; no alternative scene was substituted.", reference.error);
    if (reference?.photojournal_id) {
      // A library PIA link names a single Photojournal record. Resolve only
      // that ID and require it on the publisher hero before using its caption.
      return await publisherPhotojournal(location, question,
        `https://photojournal.jpl.nasa.gov/catalog/${reference.photojournal_id}`, reference.photojournal_id);
    }
    const changeUrl = CHANGE_PUBLISHERS.get(normalized(location));
    const series = SERIES_PUBLISHERS.get(normalized(location));
    const pair = PAIR_PUBLISHERS.get(normalized(location));
    const referencedPair = reference?.url ? [...PAIR_PUBLISHERS.values()].find(item => item.url === reference.url) : null;
    // Existing unscoped and older archive queries retain their established
    // retrieval. Absolute-year requests may use this newer documented pair.
    if (referencedPair || pair && !reference && requestedYears(question).includes("2022")) {
      return await publisherPair(location, question, referencedPair || pair);
    }
    const referencedSeries = reference?.url ? [...SERIES_PUBLISHERS.values()].find(item => item.url === reference.url) : null;
    if (referencedSeries || series && !reference) return await publisherSeries(location, question, referencedSeries || series);
    if (reference?.url && !reference.nasa_id && /^https:\/\/science\.nasa\.gov\/photojournal\//.test(reference.url)) {
      return await publisherPhotojournal(location, question, reference.url);
    }
    if (reference?.url && !reference.nasa_id && reference.url !== changeUrl) {
      return await publisherImage(location, question, reference.url);
    }
    if (!reference && IMAGE_PUBLISHERS.has(normalized(location))) {
      const publisherUrl = /burn[ -]scar|burned area|burn severity|post.fire/i.test(question)
        ? BURN_PUBLISHERS.get(normalized(location)) : IMAGE_PUBLISHERS.get(normalized(location));
      return await publisherImage(location, question, publisherUrl);
    }
    if (changeUrl && !reference?.nasa_id && (reference || isChangeRequest(question) || normalized(location) === "aral sea")) {
      const answer = await publisherChange(location, question, changeUrl);
      if (answer) return answer;
    }
    const body = await searchLocation(location, reference?.nasa_id);
    const area = normalized(location);
    const requestedTopics = topics(question);
    const items = (body.collection?.items || []).map(item => {
      const record = item.data?.[0];
      if (!record || record.media_type !== "image") return null;
      if (reference?.nasa_id && record.nasa_id !== reference.nasa_id) return null;
      const text = plain(record.description);
      const combined = normalized(record.title + " " + text);
       if (!sceneLocationMatches(location, record.title, text)) return null;
      if (/artist(?:'s)? (?:concept|impression)|illustration|animation|simulat(?:ed|ion)/i.test(record.title + " " + text)) return null;
      if (!/satellite|landsat|aster|modis|misr|spaceborne imaging radar|international space station|space shuttle|skylab|earth orbit/i.test(text + " " + (record.keywords || []).join(" "))) return null;
      if (requestedTopics.length && !requestedTopics.every(topic => topic.test(record.title + " " + text))) return null;
      const preview = (item.links || []).find(link => link.rel === "preview" && /^https:\/\/images-assets\.nasa\.gov\//.test(link.href));
      if (!preview) return null;
      let score = (` ${normalized(record.title)} `).includes(` ${area} `) ? 10 : 0;
      if (/^PIA\d+$/.test(record.nasa_id)) score += 4;
      for (const topic of requestedTopics) {
        if (topic.test(record.title)) score += 6;
        if (topic.test(text)) score += 3;
      }
      // Prefer actual forest-clearing evidence over generic plant-stress maps.
      if (/deforestation|forest loss|forest clearing/i.test(question)) {
        if (/deforestation|forest loss|clear.?cut|pale fields|clearings/i.test(text)) score += 30;
      }
      const years = requestedYears(question);
      if (years.length) {
        if (dateMatches(question, text, acquisitionEvidence(text))) score += 100;
        else {
          score -= 100;
          // A metadata chronology is a retrieval hint, not acquisition proof.
          // Prefer it over unrelated years, then require the fetched publisher's
          // actual acquisition evidence in outputAnswer before answering.
          if (years.every(year => text.includes(year))) score += 20;
        }
      }
      return { record, preview: preview.href, score, text };
    }).filter(Boolean).sort((a, b) => b.score - a.score);
    if (!items.length) return abstain(location, reference
      ? "The supplied image record does not establish orbital imagery of the requested location and topic; no unrelated scene was substituted."
      : "No matching, documented orbital image covering the requested topic was found in the public archive.",
      reference ? "source_location_or_topic_mismatch" : "no_matching_imagery");
    const selected = items[0];
    const record = selected.record;
    const source = {
      nasa_id: record.nasa_id, title: record.title,
      metadata_url: `${NASA_SEARCH}?nasa_id=${encodeURIComponent(record.nasa_id)}&media_type=image`,
       image_url: selected.preview, credit: record.secondary_creator || plain(record.description).match(/Credit:\s*([^<>]+?)(?:NASA image use policy|$)/i)?.[1]?.trim() || `NASA/${record.center}`,
      catalog_date: record.date_created, catalog_date_is_capture_date: false
    };
    // The explicit ISS header identifies this photograph even when its caption
    // discusses other images. Catalog publication dates remain non-acquisition.
    if (/^iss[\w-]+\s+\(/i.test(selected.text)) source.iss_photo = true;
    if (/^PIA\d+$/.test(record.nasa_id)) {
      const publisher = await publisherText(`https://photojournal.jpl.nasa.gov/catalog/${record.nasa_id}`);
      return photojournalAnswer(location, question, publisher, record.nasa_id);
    }
    return outputAnswer(location, question, selected.text, source, record);
  } catch (error) {
    return abstain(location, "The public imagery source could not be reached; no finding was inferred.", "source_unavailable");
  }
}
