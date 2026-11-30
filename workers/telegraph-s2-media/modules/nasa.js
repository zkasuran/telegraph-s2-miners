// NASA's published production descriptions are evidence, not scene-truth verification.
// Image verification and authenticity use the same source checks; cached image answers are not mutated.
const UA = "Telegraph-S2-MediaEvidence/2.0 (NASA production disclosure; read-only)";
const MAX_RECORD_BYTES = 1024 * 1024;
const RECORD_TTL_MS = 60 * 1000;
const recordMemo = new Map();

function remember(url, value) {
  if (recordMemo.size >= 32) recordMemo.delete(recordMemo.keys().next().value);
  recordMemo.set(url, value);
}

async function cachedRecord(url) {
  const fresh = value => value && Number.isFinite(Date.parse(value.fetched_at)) &&
    Date.now() >= Date.parse(value.fetched_at) && Date.now() - Date.parse(value.fetched_at) < RECORD_TTL_MS;
  const local = recordMemo.get(url);
  if (fresh(local)) return local;
  recordMemo.delete(url);
  try {
    const response = await globalThis.caches?.default?.match(new Request(url));
    if (!response) return null;
    const fetched_at = response.headers.get("x-telegraph-fetched-at");
    if (!fresh({ fetched_at }) || Number(response.headers.get("content-length")) > MAX_RECORD_BYTES) return null;
    const text = await response.text();
    const byte_length = new TextEncoder().encode(text).length;
    if (byte_length > MAX_RECORD_BYTES) return null;
    const value = { source: response.headers.get("x-telegraph-source-url") || url, text, fetched_at, byte_length };
    remember(url, value);
    return value;
  } catch { return null; }
}

async function cacheRecord(url, value) {
  remember(url, value);
  try {
    await globalThis.caches?.default?.put(new Request(url), new Response(value.text, { headers: {
      "cache-control": "public, max-age=60", "content-type": "text/plain; charset=utf-8",
      "x-telegraph-fetched-at": value.fetched_at, "x-telegraph-source-url": value.source
    } }));
  } catch { /* Optional metadata caching cannot change a successful source answer. */ }
}
const plain = (value, limit = 1800) => typeof value === "string"
  ? value.replace(/<[^>]*>/g, " ").replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ").trim().slice(0, limit) : "";

function artistConcept(text) {
  return /^(?:this |an? )?artist(?:['’]s)? (?:concept|rendering|illustration)\b/i.test(plain(text));
}

// A declarative publisher caption is stronger than a title or an incidental
// reference to some other illustration. Require the same leading sentence in
// the asset catalogue and the separately retrieved Photojournal caption.
function illustrationDisclosure(text) {
  const first = /^[^.!?]+[.!?](?=\s|$)/.exec(plain(text))?.[0];
  return first && (/^(?:This illustration|(?:This|An?) artist(?:['’]s)? impression) (?:shows|depicts|represents|portrays)\s+\S/i.test(first) || simulationDisclosure(first) || renderingDisclosure(first)) ? first : null;
}

function simulationDisclosure(sentence) {
  if (!sentence) return false;
  if (/^This image is a simulation of how\s+\S/i.test(sentence)) return true;
  // Distinguish a declared simulated view from imagery combining simulated
  // elements with camera or radar data. Both captions must still agree.
  return /^(?:This is an illustration showing a simulated view of|This computer[- ]simulated image shows|This frame from a simulation shows)\s+\S/i.test(sentence) &&
    !/\b(?:photo(?:s|graph(?:s|ic)?)?|camera|radar|composite|mosaic|montage|combines?|combining|overla(?:y|id))\b/i.test(sentence);
}

function simulatedSnapshot(text) {
  // The shorter Photojournal caption can omit a catalogue's model details.
  // Compare the entire stated subject and date, not an arbitrary common prefix.
  const sentence = /^.{1,700}?[.!?](?=\s|$)/.exec(plain(text))?.[0];
  if (!sentence || /\b(?:photo(?:s|graph(?:s|ic)?)?|camera|radar|composit(?:e|ed|ing)|mosaic|montage|combines?|combining|overla(?:y|id))\b/i.test(sentence)) return null;
  return /^(This image shows a simulated snapshot of [^,.!?]{12,200})(?:, from (?:an?|the) .{1,350}\bsimulation\b.{0,300})?\.$/i.exec(sentence)?.[1] ?? null;
}

function renderingDisclosure(sentence) {
  return /^This computer-generated image depicts\s+\S/i.test(sentence || "") &&
    !/\b(?:photograph|photographic|composite|mosaic|montage|combines?|combining)\b/i.test(sentence);
}

function productionKind(text) {
  if (artistConcept(text)) return "artist_concept";
  if (/^(?:this|these) composite images?\b/i.test(plain(text))) return "composite";
  return null;
}

// Actual radar observations on a simulated surface are a composite, not a
// fully synthetic scene. Compare the complete projection statement, ignoring
// only the two publisher styles for the leading NASA attribution.
function radarProjection(text) {
  return /(?:^|[.!?]\s+)(?:NASA(?:['’]s)?\s+)?([A-Za-z][A-Za-z0-9 -]{0,100} (?:synthetic aperture radar|SAR) mosaics?(?: from [^.!?]{1,180}?)? (?:was|were|is|are) mapped onto a computer[- ]simulated globe to create this image\.)(?=\s|$)/i.exec(plain(text))?.[1] ?? null;
}

function sameMedia(left, right) {
  try {
    const a = new URL(left), b = new URL(right);
    return a.origin === b.origin && a.pathname === b.pathname && a.search === b.search;
  } catch {
    return false;
  }
}

async function readRecord(url, deadline, redirects = 0, trace = {}) {
  trace.source = url;
  trace.http_status = null;
  const cached = await cachedRecord(url);
  if (cached) { trace.http_status = 200; return cached; }
  const budget = Math.min(4000, deadline - Date.now());
  if (budget <= 0) throw new Error("NASA record deadline exceeded.");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), budget);
  let reader;
  try {
    const response = await fetch(url, { redirect: "manual", signal: controller.signal,
      headers: { "User-Agent": UA, Accept: "application/json,text/html" } });
    trace.http_status = response.status;
    if ([301, 302, 303, 307, 308].includes(response.status) && redirects > 0) {
      await response.body?.cancel();
      const location = response.headers.get("location");
      if (!location) throw new Error("NASA redirect has no location.");
      const initial = new URL(url), next = new URL(location, initial);
      const migration = initial.hostname === "photojournal.jpl.nasa.gov" &&
        next.hostname === "science.nasa.gov" && next.pathname.startsWith("/photojournal/");
      const slash = initial.hostname === "science.nasa.gov" && next.hostname === initial.hostname &&
        next.pathname === initial.pathname + "/" && next.search === initial.search;
      if ((!migration && !slash) || next.protocol !== "https:" || next.username || next.password || next.port)
        throw new Error("Unsupported NASA metadata redirect.");
      const value = await readRecord(next.href, deadline, redirects - 1, trace);
      await cacheRecord(url, value);
      return value;
    }
    if (response.status !== 200 || !response.body) {
      await response.body?.cancel();
      throw new Error(`NASA record HTTP ${response.status}.`);
    }
    if (Number(response.headers.get("content-length")) > MAX_RECORD_BYTES) {
      await response.body.cancel();
      throw new Error("NASA record exceeds the byte limit.");
    }
    reader = response.body.getReader();
    const chunks = [];
    let length = 0;
    for (;;) {
      if (controller.signal.aborted) throw new Error("NASA record read timed out.");
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > MAX_RECORD_BYTES) throw new Error("NASA record exceeds the byte limit.");
      chunks.push(value);
    }
    const bytes = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    const value = { source: url, text: new TextDecoder().decode(bytes),
      fetched_at: new Date().toISOString(), byte_length: length };
    await cacheRecord(url, value);
    return value;
  } finally {
    clearTimeout(timer);
    await reader?.cancel().catch(() => {});
  }
}

async function record(url, deadline, redirects = 0, trace = {}) {
  try { return await readRecord(url, deadline, redirects, trace); }
  catch (error) {
    const transient = trace.http_status === null || trace.http_status === 429 ||
      [500, 502, 503, 504].includes(trace.http_status);
    if (!transient || deadline - Date.now() < 4500) throw error;
    await new Promise(resolve => setTimeout(resolve, 500));
    return await readRecord(url, deadline, redirects, trace);
  }
}

function matchingCaption(html, id) {
  for (const match of html.matchAll(/<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    let data;
    try { data = JSON.parse(match[1]); } catch { continue; }
    if (!data || typeof data !== "object") continue;
    const nodes = Array.isArray(data) ? data : Array.isArray(data["@graph"]) ? data["@graph"] : [data];
    for (const node of nodes) {
      if (!node || typeof node !== "object") continue;
      const types = Array.isArray(node["@type"]) ? node["@type"] : [node["@type"]];
      const uri = node.url ?? node.contentUrl ?? node["@id"];
      if (!types.includes("ImageObject") || typeof uri !== "string") continue;
      let image;
      try { image = new URL(uri.replaceAll("&amp;", "&")); } catch { continue; }
      if (image.protocol !== "https:" || image.hostname !== "assets.science.nasa.gov" ||
          image.username || image.password || image.port ||
          !image.pathname.toUpperCase().endsWith("/" + id + ".JPG")) continue;
      const caption = plain(node.caption);
      if (caption) return { caption, image: image.href };
    }
  }
  return null;
}

export async function augmentNASA(answer, media) {
  if (media.hostname !== "images-assets.nasa.gov" || answer.verdict !== "Inconclusive" ||
      !answer.items?.some(item => item.type === "asset" && item.source_url === media.href)) return answer;
  const match = /^\/image\/(PIA\d{5})\//.exec(media.pathname);
  if (!match) return answer;
  const id = match[1], deadline = Date.now() + 12000;
  const catalogURL = "https://images-api.nasa.gov/search?" +
    new URLSearchParams({ nasa_id: id, media_type: "image", page_size: "5" });
  const trace = {stage: "catalog"};
  try {
    const catalog = await record(catalogURL, deadline, 0, trace);
    const data = JSON.parse(catalog.text);
    const item = data.collection?.items?.find(item => item.data?.[0]?.nasa_id === id);
    const declaration = item?.data?.[0];
    const disclosure = illustrationDisclosure(declaration?.description);
    const snapshot = simulatedSnapshot(declaration?.description);
    const existingKind = productionKind(declaration?.description) || (disclosure && (simulationDisclosure(disclosure) ? "simulation" : renderingDisclosure(disclosure) ? "rendering" : "artist_concept")) || (snapshot && "simulation");
    const projection = existingKind ? null : radarProjection(declaration?.description);
    const kind = existingKind || (projection && "composite");
    if (!declaration || !item.links?.some(link => sameMedia(link.href, media.href)) || !kind) return answer;
    trace.stage = "photojournal";
    const page = await record(`https://photojournal.jpl.nasa.gov/catalog/${id}`, deadline, 2, trace);
    const parsed = matchingCaption(page.text, id);
    if (!parsed || (projection ? radarProjection(parsed.caption) !== projection : disclosure ? illustrationDisclosure(parsed.caption) !== disclosure : snapshot ? simulatedSnapshot(parsed.caption) !== snapshot : productionKind(parsed.caption) !== kind)) return answer;
    const evidence = {
      type: "publisher_production", provider: "NASA Image and Video Library",
      state: "CORROBORATED_PUBLISHER_DECLARATION", nasa_id: id,
      source: catalog.source, source_url_matches: true, fetched_at: catalog.fetched_at,
      title: plain(declaration.title), description: plain(declaration.description),
      credit: plain(declaration.secondary_creator ?? declaration.photographer ?? declaration.center),
      publisher_disclosure: kind,
      corroboration: { source: page.source, fetched_at: page.fetched_at, ...parsed, status: "agrees",
        independence: "Separate NASA Science/Photojournal publication; same institution, not independent forensic verification." },
      usage_policy: "https://www.nasa.gov/nasa-brand-center/images-and-media/",
      scope: kind === "composite"
        ? "Publisher-disclosed composite production; catalog URL match has no independent byte digest and does not establish scene truth, deceptive manipulation or AI generation."
        : `Publisher-disclosed ${kind === "simulation" ? "simulation" : kind === "rendering" ? "rendering" : "illustration"}; catalog URL match has no independent byte digest and does not establish deception or AI generation.`
    };
    if (kind === "composite") return { ...answer,
      summary: `Inconclusive about scene authenticity: NASA's catalog and the matching Photojournal caption identify this asset as a composite image${projection ? " made by mapping radar imagery onto a computer-simulated globe" : ""}. This disclosed production step does not establish deceptive manipulation or AI generation; embedded provenance findings are reported separately.`,
      items: [...answer.items, evidence] };
    return { ...answer, verdict: "Synthetic", confidence: 0,
      verdict_scope: "publisher_disclosed_illustration",
      summary: kind === "simulation"
        ? "Synthetic within a publisher-disclosed illustration scope: NASA's catalog and matching Photojournal caption identify this asset as a simulation. This production disclosure does not establish AI generation or deception; embedded provenance findings are reported separately."
        : kind === "rendering"
          ? "Synthetic within a publisher-disclosed illustration scope: NASA's catalog and matching Photojournal caption identify this asset as a computer-generated rendering. That does not establish AI generation or deception; embedded provenance findings are reported separately."
          : "Synthetic within a publisher-disclosed illustration scope: NASA's catalog and the matching Photojournal caption identify this asset as an illustration rather than a camera photograph. This production disclosure does not establish AI generation or deception; embedded provenance findings are reported separately.",
      items: [...answer.items, evidence] };
  } catch (error) {
    const diagnostic = {
      type: "publisher_lookup", provider: "NASA", state: "UNAVAILABLE", nasa_id: id,
      source: trace.source ?? catalogURL, stage: trace.stage, http_status: trace.http_status ?? null,
      reason: plain(String(error?.message ?? error), 240), fetched_at: new Date().toISOString(),
      scope: "Publisher production could not be cross-checked; this is not evidence of scene authenticity or fabrication."
    };
    return { ...answer,
      summary: `${answer.summary} NASA publisher-production cross-check unavailable (${diagnostic.stage}): ${diagnostic.reason}`,
      items: [...answer.items, diagnostic] };
  }
}
