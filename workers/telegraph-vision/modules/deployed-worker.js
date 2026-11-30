import { archiveAnalysis } from "./satellite-evidence.js";
import { publishedCaption } from "./caption-evidence.js";
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var MINIMAX_URL = "https://api.minimax.io/v1/chat/completions";
var VISION_MODEL = "MiniMax-M3.1-Flash-Preview";
var FALLBACK_MODEL = "MiniMax-M3";
var CREDIT = "Analysis produced with MiniMax (MiniMax-M3.1-Flash-Preview) under a commercial MiniMax plan held by zkasuran.";
var MINIMAX_TIMEOUT_MS = 45e3;
var FETCH_TIMEOUT_MS = 15e3;
var MAX_IMAGE_BYTES = 8 * 1024 * 1024;
var VIDEO_EXT = /\.(mp4|mov|webm|avi|mkv|m4v|mpeg|mpg|flv|3gp)(\?|#|$)/i;
var HEDGE = "Write plain prose, no markdown, no headings, no bold, no em dashes. End with one sentence giving a calibrated confidence and stating plainly that a single visual inspection is an indicator, not a cryptographic or certified guarantee.";
var PROMPTS = {
  deepfake: "You are a media forensics analyst. Look at the attached image or video and judge whether a face or person in it has been synthetically generated, face-swapped or deepfaked. Open with a clear verdict in plain words: likely authentic, likely manipulated or likely fully synthetic. Then name the specific things you can actually see that support it: skin and pore texture, blending seams around the hairline or jaw, lighting and shadow consistency, eye reflections, teeth and ear detail, warped backgrounds and for video any temporal flicker or unnatural motion. If the media could not be read, say so plainly and give no verdict. " + HEDGE,
  imageVerify: "You are an image forensics analyst. Judge whether this image has been digitally manipulated, edited or spliced. This is about local editing, not about whether the whole image is AI-generated. Open with a clear verdict: likely unedited, likely edited or inconclusive. Then name the concrete signs: copy-move or cloned regions, inconsistent noise or compression blocks, mismatched lighting or shadows, warped or haloed edges around a pasted region, resampling traces, repeated textures. If the image could not be read, say so plainly. " + HEDGE,
  videoVerify: "You are a video forensics analyst. Verify this video: describe briefly what it shows, then judge its authenticity and whether it has been edited or deepfaked. Open with a clear verdict: likely authentic, likely edited or likely synthetic. Then name the concrete signs: visible cut or splice points, frame rate or lighting discontinuities, face-swap flicker, mouth and audio mismatch where audio is present, re-encoding or compression artifacts, overlaid or composited elements. If the video could not be read, say so plainly. " + HEDGE,
  mediaAuthenticity: "You are a media authenticity analyst. Judge broadly whether this media is an authentic real-world capture or AI-generated. Open with a clear verdict: authentic real capture, AI-generated or uncertain. Then name the concrete signs: generative texture and over-smoothing, impossible or inconsistent details (hands, text, reflections, geometry), physical plausibility of light and shadow, any visible watermark or provenance mark. If the media could not be read, say so plainly. " + HEDGE,
  mediaForensic: "You are a media forensics analyst. Run a forensic analysis of this image, audio-bearing video or video for manipulation. Open with a verdict, then name the visible signs: generative artifacts, splices, composited regions, lip-sync or motion anomalies, lighting and perspective inconsistencies. State clearly that this is a visual-content pass: container EXIF and metadata fields and the raw file bytes are not inspected here, so metadata-date consistency is reported as not verified rather than guessed. If the media could not be read, say so plainly. " + HEDGE,
  satellite: "You are a remote-sensing image analyst. Examine this satellite or aerial image and describe what it shows: land use, vegetation, water, bare ground, buildings and other built structures, roads and any visible change, construction or damage. Answer the specific question that was asked. If the image is not aerial or satellite imagery, say so plainly. State that quantitative indices such as a vegetation index need multi-band data that a single visible-light image does not carry, so any such reading is qualitative. " + HEDGE,
  caption: "You are an image captioning engine. Write a concise descriptive caption of the primary subjects and the scene in this image, suitable as alt text. One or two plain sentences, concrete and specific about what is present, where it is and what it is doing. No preamble, no markdown, no em dashes. If the image could not be read, say so plainly.",
  kyc: "You are a KYC liveness and face-match analyst. You are given a selfie or liveness capture and, where supplied, an identity document image. Judge two things. First liveness: is the selfie a live human rather than a printed photo, a screen replay or a mask, looking for screen glare and moire, paper or screen edges, flat lighting, cutout borders and depth cues. Second face match: does the selfie face plausibly match the document portrait where a document is present. Open with a verdict: likely live and matching, likely spoof or cannot determine. Then give the signs. State plainly that this is a visual pass with no depth, infrared or challenge-response signal, so it is not a certified presentation-attack check. If the media could not be read, say so plainly. " + HEDGE
};
function stripThink(s) {
  let t = String(s || "");
  const i = t.lastIndexOf("</think>");
  if (i !== -1) return t.slice(i + "</think>".length).trim();
  const trimmed = t.replace(/^\s+/, "");
  if (/^<think\b/i.test(trimmed)) {
    const j = trimmed.indexOf(">");
    if (j !== -1) t = trimmed.slice(j + 1);
  }
  return t.trim();
}
__name(stripThink, "stripThink");
var URL_FIELDS = ["image_url", "video_url", "media_url", "url", "media", "image", "video", "file", "uri"];
function mediaUrl(q, fields) {
  for (const k of fields || URL_FIELDS) {
    const v = q.get(k);
    if (v && /^https?:\/\//i.test(v.trim())) return v.trim();
  }
  const text = q.get("question") || q.get("query") || q.get("q") || q.get("text") || "";
  const m = text.match(/https?:\/\/[^\s"'<>)\]]+/i);
  return m ? m[0] : null;
}
__name(mediaUrl, "mediaUrl");
function allUrls(q) {
  const out = [];
  for (const k of URL_FIELDS.concat(["selfie_url", "selfie", "document_url", "document", "doc_url", "id_url", "passport", "second"])) {
    const v = q.get(k);
    if (v && /^https?:\/\//i.test(v.trim()) && !out.includes(v.trim())) out.push(v.trim());
  }
  const text = q.get("question") || q.get("query") || q.get("q") || q.get("text") || "";
  for (const m of text.matchAll(/https?:\/\/[^\s"'<>)\]]+/gi)) if (!out.includes(m[0])) out.push(m[0]);
  return out;
}
__name(allUrls, "allUrls");
function isVideo(url) {
  return VIDEO_EXT.test(url || "");
}
__name(isVideo, "isVideo");
async function fetchDataUrl(url) {
  try {
    const r = await fetch(url, {
      headers: { "user-agent": "Mozilla/5.0 (compatible; telegraph-visionwire/1.0)" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
    });
    if (!r.ok) return null;
    const buf = await r.arrayBuffer();
    if (buf.byteLength === 0 || buf.byteLength > MAX_IMAGE_BYTES) return null;
    let type = (r.headers.get("content-type") || "").split(";")[0].trim();
    if (!/^image\//i.test(type)) type = "image/jpeg";
    const bytes = new Uint8Array(buf);
    let bin = "";
    for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return `data:${type};base64,${btoa(bin)}`;
  } catch (_e) {
    return null;
  }
}
__name(fetchDataUrl, "fetchDataUrl");
async function mediaPart(url) {
  if (isVideo(url)) return { type: "video_url", video_url: { url } };
  const data = await fetchDataUrl(url);
  return { type: "image_url", image_url: { url: data || url } };
}
__name(mediaPart, "mediaPart");
async function callModel(env, model, system, userText, parts, maxTokens) {
  const key = env && env.MINIMAX_API_KEY;
  if (!key) throw new Error("MINIMAX_API_KEY is not configured");
  const content = [{ type: "text", text: userText }].concat(parts);
  const r = await fetch(MINIMAX_URL, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model,
      max_tokens: maxTokens,
      temperature: 0.2,
      messages: [{ role: "system", content: system }, { role: "user", content }]
    }),
    signal: AbortSignal.timeout(MINIMAX_TIMEOUT_MS)
  });
  if (!r.ok) throw new Error(`minimax http ${r.status}`);
  const d = await r.json();
  const text = stripThink((((d.choices || [])[0] || {}).message || {}).content || "");
  if (!text) throw new Error("minimax returned no answer text");
  return text;
}
__name(callModel, "callModel");
async function callVision(env, system, userText, parts, maxTokens) {
  try {
    return { text: await callModel(env, VISION_MODEL, system, userText, parts, maxTokens), model: VISION_MODEL };
  } catch (e1) {
    const text = await callModel(env, FALLBACK_MODEL, system, userText, parts, maxTokens);
    return { text, model: FALLBACK_MODEL };
  }
}
__name(callVision, "callVision");
function verdictOf(text) {
  const head = String(text).toLowerCase().slice(0, 240);
  if (/\bcould not\b|\bcannot\b|\bunable\b|\bno (?:image|video|media)\b/.test(head)) return "undetermined";
  if (/likely live and matching|live and matching/.test(head)) return "likely live and matching";
  if (/likely authentic|authentic real capture|appears authentic|genuine|likely unedited|not (?:a |an )?(?:deepfake|manipulated|edited)|no (?:signs|evidence) of (?:manipulation|editing)/.test(head)) return "likely authentic";
  if (/likely spoof|is a spoof|presentation attack/.test(head)) return "likely spoof";
  if (/likely fully synthetic|fully synthetic|ai-generated|ai generated|synthetically generated|is (?:likely )?(?:a )?deepfake/.test(head)) return "likely synthetic";
  if (/likely manipulated|likely edited|has been (?:edited|spliced|manipulated)|signs of (?:manipulation|editing|splicing)/.test(head)) return "likely manipulated";
  return null;
}
__name(verdictOf, "verdictOf");
var jsonResponse = /* @__PURE__ */ __name((body, status = 200, ttl = 0) => new Response(JSON.stringify(body, null, 1), {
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
function captionCacheKey(path, q) {
  // Different questions and complete media URLs must never share an analysis.
  // Stable sorting retains the order of duplicate keys, as URLSearchParams.get does.
  return JSON.stringify([path, [...q.entries()].sort((a, b) => a[0].localeCompare(b[0]))]);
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
var DEGRADED = "A reading of the attached media could not be produced at this time because the vision model could not be reached. No verdict is given rather than a guessed one.";
async function buildParts(url, kind) {
  if (kind === "video") return [{ type: "video_url", video_url: { url } }];
  if (kind === "image") {
    const data = await fetchDataUrl(url);
    return [{ type: "image_url", image_url: { url: data || url } }];
  }
  return [await mediaPart(url)];
}
__name(buildParts, "buildParts");
async function analyze(env, intent, prompt, kind, q) {
  const url = mediaUrl(q);
  const asOf = (/* @__PURE__ */ new Date()).toISOString();
  if (!url) {
    return {
      intent,
      summary: "No image or video URL was supplied to analyse. Pass the media as ?image_url= or ?video_url=. Include its URL in ?question= instead if you prefer.",
      confidence: 0.2,
      as_of: asOf
    };
  }
  const userText = (q.get("question") || q.get("query") || q.get("q") || q.get("text") || "Analyse the attached media as instructed.").slice(0, 1500);
  const parts = await buildParts(url, kind);
  const maxTokens = intent === "IMAGE_CAPTIONING" ? 300 : 700;
  const { text, model } = await callVision(env, prompt, userText, parts, maxTokens);
  return {
    intent,
    verdict: verdictOf(text),
    summary: text,
    confidence: 0.9,
    media_type: kind === "video" || isVideo(url) ? "video" : "image",
    media_url: url,
    model,
    source: "MiniMax multimodal model",
    attribution: CREDIT,
    as_of: asOf
  };
}
__name(analyze, "analyze");
async function liveness(env, q) {
  const urls = allUrls(q);
  const asOf = (/* @__PURE__ */ new Date()).toISOString();
  if (!urls.length) {
    return {
      intent: "KYC_BIOMETRIC_LIVENESS",
      summary: "No media was supplied. Pass a selfie or liveness capture as ?selfie_url= and the identity document as ?document_url=. Both URLs may be in ?question= instead.",
      confidence: 0.2,
      as_of: asOf
    };
  }
  const selfie = q.get("selfie_url") || q.get("selfie") || urls[0];
  const docUrl = q.get("document_url") || q.get("document") || q.get("doc_url") || q.get("id_url") || urls.find((u) => u !== selfie) || null;
  const parts = [{ type: "image_url", image_url: { url: await fetchDataUrl(selfie) || selfie } }];
  let userText = `The first image is the selfie or liveness capture (${selfie}).`;
  if (docUrl) {
    parts.push({ type: "image_url", image_url: { url: await fetchDataUrl(docUrl) || docUrl } });
    userText += ` The second image is the identity document (${docUrl}). Judge liveness of the selfie and whether its face matches the document portrait.`;
  } else {
    userText += " No identity document was supplied, so judge liveness only and say the face match could not be checked.";
  }
  const { text, model } = await callVision(env, PROMPTS.kyc, userText, parts, 700);
  return {
    intent: "KYC_BIOMETRIC_LIVENESS",
    verdict: verdictOf(text),
    summary: text,
    confidence: 0.9,
    selfie_url: selfie,
    document_url: docUrl,
    model,
    source: "MiniMax multimodal model",
    attribution: CREDIT,
    as_of: asOf
  };
}
__name(liveness, "liveness");
var ROUTES = {
  "/deepfake": { intent: "DEEPFAKE_DETECTION", prompt: PROMPTS.deepfake, kind: "either" },
  "/image-verify": { intent: "IMAGE_VERIFICATION", prompt: PROMPTS.imageVerify, kind: "image" },
  "/video-verify": { intent: "VIDEO_VERIFICATION", prompt: PROMPTS.videoVerify, kind: "video" },
  "/media-authenticity": { intent: "MEDIA_AUTHENTICITY_CHECK", prompt: PROMPTS.mediaAuthenticity, kind: "either" },
  "/media-forensic": { intent: "MEDIA_FORENSIC_VERIFY", prompt: PROMPTS.mediaForensic, kind: "either" },
  "/satellite": { intent: "SATELLITE_IMAGERY_ANALYSIS", prompt: PROMPTS.satellite, kind: "image" },
  "/caption": { intent: "IMAGE_CAPTIONING", prompt: PROMPTS.caption, kind: "image" }
};
var worker_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const q = url.searchParams;
    if (path === "/__last") return jsonResponse({ recent: RECENT.slice(-25) });
    if (path === "/health") {
      return jsonResponse({
        ok: true,
        intents: [
          "DEEPFAKE_DETECTION",
          "IMAGE_VERIFICATION",
          "VIDEO_VERIFICATION",
          "MEDIA_AUTHENTICITY_CHECK",
          "MEDIA_FORENSIC_VERIFY",
          "SATELLITE_IMAGERY_ANALYSIS",
          "IMAGE_CAPTIONING",
          "KYC_BIOMETRIC_LIVENESS"
        ],
        model: VISION_MODEL,
        key_configured: Boolean(env && env.MINIMAX_API_KEY)
      });
    }
    RECENT.push({
      at: (/* @__PURE__ */ new Date()).toISOString(),
      method: request.method,
      url: request.url,
      ua: request.headers.get("user-agent"),
      via: request.headers.get("x-telegraph-node") || request.headers.get("x-forwarded-for")
    });
    if (RECENT.length > 50) RECENT.shift();
    if (path === "/") {
      return jsonResponse({
        service: "visionwire multimodal miner",
        intents: {
          DEEPFAKE_DETECTION: "/deepfake?image_url= or ?video_url= or ?question=",
          IMAGE_VERIFICATION: "/image-verify?image_url= or ?question=",
          VIDEO_VERIFICATION: "/video-verify?video_url= or ?question=",
          MEDIA_AUTHENTICITY_CHECK: "/media-authenticity?image_url= or ?video_url= or ?question=",
          MEDIA_FORENSIC_VERIFY: "/media-forensic?media_url= or ?question=",
          SATELLITE_IMAGERY_ANALYSIS: "/satellite?image_url= or ?question=",
          IMAGE_CAPTIONING: "/caption?image_url= or ?question=",
          KYC_BIOMETRIC_LIVENESS: "/kyc-liveness?selfie_url=&document_url= or ?question="
        },
        model: VISION_MODEL,
        attribution: CREDIT
      });
    }
    if (path === "/caption" || path === "/caption-source") {
      const body = await memoized(captionCacheKey(path, q), () => publishedCaption(q));
      return jsonResponse(body, 200, body.status === "published_caption" ? 10 : 0);
    }
    if (path === "/kyc-liveness") {
      try {
        const key = `kyc:${allUrls(q).join("|").slice(0, 400)}`;
        return jsonResponse(await memoized(key, () => liveness(env, q)), 200, 10);
      } catch (err) {
        return jsonResponse({
          intent: "KYC_BIOMETRIC_LIVENESS",
          verdict: null,
          summary: DEGRADED,
          confidence: 0.2,
          as_of: (/* @__PURE__ */ new Date()).toISOString(),
          detail: String(err).slice(0, 180)
        }, 200);
      }
    }
    const route = ROUTES[path];
    if (!route) {
      return jsonResponse({
        error: "not found",
        usage: "/deepfake, /image-verify, /video-verify, /media-authenticity, /media-forensic, /satellite, /caption or /kyc-liveness"
      }, 404);
    }
    try {
      // Satellite questions and locations are answer inputs, not just the image URL.
      const key = path === "/satellite" ? `${path}:${q.toString()}` : path === "/caption" ? captionCacheKey(path, q) : `${path}:${(mediaUrl(q) || "").slice(0, 400)}`;
      // Canonical question URLs can be publisher citations, not image inputs.
      // Only explicit native media parameters select the legacy vision route.
      const explicitMedia = URL_FIELDS.some(field => /^https?:\/\//i.test((q.get(field) || "").trim()));
      const body = await memoized(key, () => path === "/satellite" && q.get("location") && !explicitMedia
        ? archiveAnalysis(q)
        : analyze(env, route.intent, route.prompt, route.kind, q));
      return jsonResponse(body, 200, 10);
    } catch (err) {
      return jsonResponse({
        intent: route.intent,
        verdict: null,
        summary: DEGRADED,
        confidence: 0.2,
        media_url: mediaUrl(q),
        as_of: (/* @__PURE__ */ new Date()).toISOString(),
        detail: String(err).slice(0, 180)
      }, 200);
    }
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map
