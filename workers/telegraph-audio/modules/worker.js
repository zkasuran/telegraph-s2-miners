// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var ASR_URL = "https://api.minimax.io/v1/speech_to_text";
var TTS_URL = "https://api.minimax.io/v1/t2a_v2";
var ASR_MODEL = "asr-1.0";
var TTS_MODEL = "speech-02-hd";
var DEFAULT_VOICE = "English_Trustworth_Man";
var ASR_CREDIT = "Transcription produced with MiniMax ASR (asr-1.0) under a commercial MiniMax plan held by zkasuran.";
var TTS_CREDIT = "Speech synthesized with MiniMax (speech-02-hd) under a commercial MiniMax plan held by zkasuran.";
var UPSTREAM_TIMEOUT_MS = 45e3;
var FETCH_TIMEOUT_MS = 2e4;
var MAX_AUDIO_BYTES = 25 * 1024 * 1024;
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
function memoResponse(entry) {
  if (!entry) return null;
  const remaining = MEMO_TTL_MS - Math.max(0, Date.now() - entry.at);
  // HTTP max-age is an integer. Do not round up at the expiry boundary.
  return remaining > 0 ? jsonResponse(entry.body, 200, Math.floor(remaining / 1000)) : null;
}
function audioUrl(q) {
  const mediaFields = ["audio_url", "url", "audio", "media", "file", "uri"];
  // An explicit URL is data: preserve its punctuation and signed query string.
  for (const k of mediaFields) {
    const value = (q.get(k) || "").trim();
    if (/^https?:\/\/\S+$/i.test(value)) return value;
  }
  // Questions may arrive in any of the registered/legacy string fields.
  const delimiters = new Map([["\"", "\""], ["'", "'"], ["“", "”"], ["‘", "’"],
    ["«", "»"], ["‹", "›"], ["「", "」"], ["『", "』"], ["<", ">"], ["`", "`"]]);
  for (const k of [...mediaFields, "question", "query", "q", "text"]) {
    const text = q.get(k) || "";
    // Typographic quotation marks delimit prose, not the signed media URL.
    const matches = [...text.matchAll(/https?:\/\/[^\s"'<>`“”‘’«»‹›「」『』]+/gi)];
    if (!matches.length) continue;
    const candidates = matches.map((match) => {
      const [candidate] = match;
      // HTML-escaped query separators occur in copied prose/links. Decode only
      // ampersand entities before a query key, once; preserve percent encoding,
      // path entities and authoritative explicit URL fields above verbatim.
      const queryAt = candidate.indexOf("?");
      let value = queryAt < 0 ? candidate : candidate.slice(0, queryAt + 1) +
        candidate.slice(queryAt + 1).replace(/&(amp|#0*38|#x0*26);(?=[A-Za-z0-9_.~%\-]+=)/gi, "&");
      // Matching delimiters define the boundary for query-bearing links, where
      // terminal punctuation can be part of a signed value.
      const offset = match.index;
      const closing = delimiters.get(text[offset - 1]);
      if (queryAt >= 0 && closing && text[offset + candidate.length] === closing) return value;
      // Strip prose punctuation and unmatched closing wrappers, retaining balanced
      // parentheses inside URLs and the complete signed query string.
      let previous;
      do {
        previous = value;
        // Sentence punctuation terminates prose; explicit URL fields remain data.
        value = value.replace(/[.,!?;:\u0589\u060c\u061b\u061f\u06d4\u0964\u0965\u2026\u3001\u3002\uff0c\uff0e\uff01\uff1a\uff1f\uff1b]+$/, "");
        for (const [open, close] of [["(", ")"], ["[", "]"], ["{", "}"], ["（", "）"], ["［", "］"]]) {
          while (value.endsWith(close) && value.split(close).length > value.split(open).length) {
            value = value.slice(0, -1);
          }
        }
      } while (value !== previous);
      return value;
    });
    // A question may cite documentation before the recording. Prefer a media
    // pathname to an unrelated page, without changing explicit audio_url inputs.
    // Extensionless public audio endpoints keep the original first-URL fallback.
    const media = candidates.find((candidate) => {
      try {
        return /\.(?:flac|wav|mp3|m4a|aac|ogg|opus|aiff?|wma|amr|mp4|webm)$/i.test(new URL(candidate).pathname);
      } catch (_) {
        return false;
      }
    });
    return media || candidates[0];
  }
  return null;
}
__name(audioUrl, "audioUrl");
// Only explicit speech instructions in question-like fields are unwrapped.
// Literal text fields keep their existing semantics; no model rewrites content.
function speechPayload(payload) {
  let value = payload.trim();
  if (!value) return null;
  const pairs = new Map([["\"", "\""], ["'", "'"], ["“", "”"], ["‘", "’"],
    ["«", "»"], ["「", "」"], ["『", "』"], ["„", "“"], ["‚", "‘"]]);
  const close = pairs.get(value[0]);
  if (!close) return value;
  // A single sentence terminator after the closing quote belongs to the
  // instruction. Preserve punctuation inside the quotes and all literal text
  // fields; ambiguous quotes and trailing words keep the original fallback.
  if (/[.!?。！？]$/.test(value)) {
    const quoted = value.slice(0, -1).trimEnd();
    if (quoted.endsWith(close)) value = quoted;
  }
  if (value.length < 3 || !value.endsWith(close)) return null;
  const inner = value.slice(1, -1);
  // Apostrophes inside words (aren't, shouldn't) are content, not quotations.
  // Other internal matching delimiters are ambiguous: leave untouched.
  const chars = Array.from(inner);
  const ambiguous = chars.some((char, index) => {
    if (char !== value[0] && char !== close) return false;
    return !((char === "'" || char === "’") &&
      /[\p{L}\p{N}]/u.test(chars[index - 1] || "") &&
      /[\p{L}\p{N}]/u.test(chars[index + 1] || ""));
  });
  if (ambiguous || !inner.trim()) return null;
  return inner;
}
__name(speechPayload, "speechPayload");
function speechQuestion(value) {
  // Accept a polite question lead-in only for complete supported wrappers.
  // Fallbacks retain the original full string, including the lead-in.
  const request = value.replace(/^(?:can|could|would)\s+you\s+/i, "");
  const colon = request.match(/^(?:please\s+)?(?:(?:read|say|speak)(?:\s+(?:aloud|out\s+loud))?(?:\s+(?:(?:the\s+)?following\s+)?(?:text|sentence|passage))?|convert\s+(?:(?:the\s+)?(?:following\s+)?(?:text|sentence|passage)\s+)?(?:to|into)\s+speech|synthesi[sz]e\s+speech\s+for\s+(?:the\s+)?following\s+(?:text|sentence|passage))\s*:\s*([\s\S]+)$/i);
  if (colon) return speechPayload(colon[1]) ?? value;
  // Whole-question inputs also use explicit synthesis labels or demonstratives.
  // Require a complete colon-delimited instruction; literal text fields never
  // call this parser, and ambiguous quotes/trailing tasks retain the fallback.
  const synthesis = request.match(/^(?:please\s+)?(?:(?:synthesi[sz]e|generate|produce)\s+speech(?:\s+(?:for|from)(?:\s+(?:the\s+)?following)?\s+(?:text|sentence|passage))?|(?:read|say|speak)\s+(?:this|the\s+following)(?:\s+(?:text|sentence|passage))?(?:\s+(?:aloud|out\s+loud))?|(?:convert|turn|transform)\s+(?:this|(?:the\s+)?following)(?:\s+(?:text|sentence|passage))?\s+(?:to|into)\s+speech|text(?:-|\s+)to(?:-|\s+)speech)\s*:\s*([\s\S]+)$/i);
  if (synthesis) return speechPayload(synthesis[1]) ?? value;
  // Conversion/read-aloud instructions may place the operation after a quoted
  // passage. Require the complete, supported instruction and matching quotes;
  // extra tasks, unquoted content and ambiguous delimiters remain literal.
  const conversion = request.match(/^(?:please\s+)?(?:convert|turn|transform)\s+(?:(?:the\s+)?(?:following\s+)?(?:text|sentence|passage)\s*:?\s*)?(["'“‘«「『„‚][\s\S]+)\s+(?:to|into)\s+speech[.!?。！？]?$/i);
  if (conversion) return speechPayload(conversion[1]) ?? value;
  const aloud = request.match(/^(?:please\s+)?read\s+(?:(?:the\s+)?(?:following\s+)?(?:text|sentence|passage)\s*:?\s*)?(["'“‘«「『„‚][\s\S]+)\s+(?:aloud|out\s+loud)[.!?。！？]?$/i);
  if (aloud) return speechPayload(aloud[1]) ?? value;
  const quoted = request.match(/^(?:please\s+)?(?:read|say|speak)(?:\s+(?:aloud|out\s+loud))?\s+(["'“‘«「『„‚][\s\S]+)$/i);
  if (quoted) return speechPayload(quoted[1]) ?? value;
  return value;
}
__name(speechQuestion, "speechQuestion");
function speakText(q) {
  for (const k of ["text", "prompt", "input", "content", "question", "query", "q", "message"]) {
    const v = q.get(k);
    if (v && v.trim()) {
      // The registered text parameter is verbatim. Trim only to detect absence.
      if (k === "text") return v;
      const value = v.trim();
      return ["question", "query", "q"].includes(k) ? speechQuestion(value) : value;
    }
  }
  return "";
}
__name(speakText, "speakText");
function hexToBase64(hex, reportedBytes) {
  // The provider returns a hex string. Never turn a number or array into audio.
  if (typeof hex !== "string") throw new Error("minimax tts returned a non-string audio payload");
  const clean = hex.trim();
  if (!clean || clean.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(clean)) {
    throw new Error("minimax tts returned invalid hexadecimal audio");
  }
  const len = clean.length / 2;
  // A valid hex string can still omit bytes. Use a positive byte count when
  // the provider supplies one; keep the existing path for absent metadata.
  if (Number.isSafeInteger(reportedBytes) && reportedBytes > 0 && len !== reportedBytes) {
    throw new Error("minimax tts audio does not match reported byte count");
  }
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) bytes[i] = parseInt(clean.substr(i * 2, 2), 16);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(bin);
}
__name(hexToBase64, "hexToBase64");
// Retry one transient ASR HTTP response, within the original total deadline.
// Reuse the actual recording/model request; never synthesize a fallback transcript.
async function fetchAsr(url, options) {
  const deadline = Date.now() + UPSTREAM_TIMEOUT_MS;
  for (let attempt = 0; attempt < 2; attempt++) {
    const remaining = Math.max(1, deadline - Date.now());
    const response = await fetch(url, { ...options, signal: AbortSignal.timeout(remaining) });
    if (attempt || ![429, 500, 502, 503, 504].includes(response.status)) return response;
    const retryAfter = response.headers.get("retry-after");
    let delay = 1000;
    if (retryAfter !== null) {
      const seconds = Number(retryAfter);
      const at = Date.parse(retryAfter);
      delay = Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 :
        Number.isFinite(at) ? Math.max(0, at - Date.now()) : delay;
      delay = Math.max(1000, delay);
    }
    // Do not retry a long rate-limit cooldown or extend the existing 45s budget.
    if (delay > 2000 || deadline - Date.now() <= delay + 1000) return response;
    if (response.body) await response.body.cancel().catch(() => {});
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
}
__name(fetchAsr, "fetchAsr");
// Some real recordings arrive below the recognizer's usable level. Apply a
// bounded, signal-only gain to PCM16/float32 WAV below 5% peak (-26 dBFS), with no clipping,
// resampling, filtering, speech synthesis, or source-text lookup. Other encodings
// and normal-level recordings pass through byte-for-byte.
function normalizeQuietWav(buffer) {
  const view = new DataView(buffer);
  const unchanged = { buffer, preprocessing: null };
  const fourcc = (at) => String.fromCharCode(...new Uint8Array(buffer, at, 4));
  if (view.byteLength < 44 || fourcc(0) !== "RIFF" || fourcc(8) !== "WAVE") return unchanged;
  // Only preprocess a complete, unambiguous RIFF container. Other files still
  // reach the provider untouched so its decoder can make its own decision.
  const end = 8 + view.getUint32(4, true);
  if (end !== view.byteLength) return unchanged;
  let format = null;
  let data = null;
  for (let at = 12; at < end;) {
    if (end - at < 8) return unchanged;
    const size = view.getUint32(at + 4, true);
    const start = at + 8;
    const next = start + size + (size & 1);
    if (next > end) return unchanged;
    const tag = fourcc(at);
    if (tag === "fmt ") {
      if (format || size < 16) return unchanged;
      format = {
        encoding: view.getUint16(start, true),
        channels: view.getUint16(start + 2, true),
        blockAlign: view.getUint16(start + 12, true),
        bits: view.getUint16(start + 14, true)
      };
    }
    if (tag === "data") {
      if (data) return unchanged;
      data = { start, size };
    }
    at = next;
  }
  if (!format || !data) return unchanged;
  const float32 = format.encoding === 3 && format.bits === 32;
  const pcm16 = format.encoding === 1 && format.bits === 16;
  const bytesPerSample = float32 ? 4 : 2;
  if ((!float32 && !pcm16) ||
      ![1, 2].includes(format.channels) || format.blockAlign !== format.channels * bytesPerSample ||
      !data.size || data.size % format.blockAlign) return unchanged;
  if (float32) {
    let peak = 0;
    for (let at = data.start; at < data.start + data.size; at += 4) {
      const sample = view.getFloat32(at, true);
      if (!Number.isFinite(sample)) return unchanged;
      peak = Math.max(peak, Math.abs(sample));
    }
    if (!peak || peak >= 0.05) return unchanged;
    const gain = Math.min(64, 0.25 / peak);
    const output = buffer.slice(0);
    const adjusted = new DataView(output);
    let outputPeak = 0;
    for (let at = data.start; at < data.start + data.size; at += 4) {
      adjusted.setFloat32(at, view.getFloat32(at, true) * gain, true);
      outputPeak = Math.max(outputPeak, Math.abs(adjusted.getFloat32(at, true)));
    }
    return { buffer: output, preprocessing: {
      method: "bounded_linear_gain_float32_wav",
      gain,
      input_peak: peak,
      output_peak: outputPeak
    } };
  }
  let peak = 0;
  for (let at = data.start; at < data.start + data.size; at += 2) {
    peak = Math.max(peak, Math.abs(view.getInt16(at, true)));
  }
  // Exact silence remains silence; do not amplify ordinary-level recordings.
  if (!peak || peak / 32768 >= 0.05) return unchanged;
  const gain = Math.min(64, 8192 / peak);
  const output = buffer.slice(0);
  const adjusted = new DataView(output);
  let outputPeak = 0;
  for (let at = data.start; at < data.start + data.size; at += 2) {
    const sample = Math.round(view.getInt16(at, true) * gain);
    adjusted.setInt16(at, sample, true);
    outputPeak = Math.max(outputPeak, Math.abs(sample));
  }
  return { buffer: output, preprocessing: {
    method: "bounded_linear_gain_pcm16_wav",
    gain,
    input_peak: peak / 32768,
    output_peak: outputPeak / 32768
  } };
}
__name(normalizeQuietWav, "normalizeQuietWav");
const ASR_TYPE_BY_EXTENSION = new Map([
  ["wav", "audio/wav"], ["aif", "audio/aiff"], ["aiff", "audio/aiff"],
  ["flac", "audio/flac"], ["m4a", "audio/mp4"], ["mp3", "audio/mpeg"],
  ["aac", "audio/aac"], ["opus", "audio/ogg"], ["ogg", "audio/ogg"]
]);
function attachmentFilename(header) {
  if (!header || header.length > 1024) return "";
  const disposition = /^attachment\s*(?=;|$)/i.exec(header);
  if (!disposition) return "";
  // Parse the full bounded parameter sequence so semicolons inside quotes
  // cannot be mistaken for a filename. Duplicate names are ambiguous.
  const parameter = /;\s*([!#$%&'*+.\^_`|~\w-]+)\s*=\s*(?:"((?:[^"\\]|\\.)*)"|([!#$%&'*+.\^_`|~\w-]+))\s*/y;
  const values = new Map();
  parameter.lastIndex = disposition[0].length;
  while (parameter.lastIndex < header.length) {
    const part = parameter.exec(header);
    if (!part) return "";
    const key = part[1].toLowerCase();
    if (key !== "filename" && key !== "filename*") continue;
    if (values.has(key)) return "";
    values.set(key, part[2] === undefined ? part[3] :
      key === "filename" ? part[2].replace(/\\(["\\])/g, "$1") : "");
  }
  let name = values.get("filename") || "";
  const extended = /^utf-8'[a-z0-9-]*'((?:[a-z0-9!#$&+.^_`|~-]|%[0-9a-f]{2})+)$/i.exec(values.get("filename*") || "");
  if (extended) {
    try { name = decodeURIComponent(extended[1]); } catch (_) { /* keep plain fallback */ }
  }
  // Only use a safe basename. This is an upload hint, never a local path.
  if (/[\u0000-\u001f\u007f-\u009f]/.test(name)) return "";
  name = name.split(/[\\/]/).pop().trim();
  return name.length <= 160 ? name : "";
}
// Use the first complete BOS packet as a format hint, not decoder validation.
// RFC 3533 defines the lacing table. RFC 7845 and Vorbis I define the IDs.
function hasOggAudioHeader(buffer) {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 28 || bytes[0] !== 79 || bytes[1] !== 103 ||
      bytes[2] !== 103 || bytes[3] !== 83 || bytes[4] !== 0 || bytes[5] !== 2) return false;
  const start = 27 + bytes[26];
  if (start >= bytes.length) return false;
  let size = 0;
  for (let at = 27; at < start; at++) {
    const length = bytes[at];
    size += length;
    if (start + size > bytes.length) return false;
    if (length === 255) continue;
    const id = String.fromCharCode(...bytes.subarray(start, start + Math.min(size, 8)));
    return (size >= 19 && id === "OpusHead") || (size >= 30 && id.startsWith("\u0001vorbis"));
  }
  return false;
}
function asrUploadMetadata(inputUrl, response, buffer) {
  const basename = (value) => {
    try {
      return new URL(value).pathname.split("/").pop();
    } catch (_) {
      return "";
    }
  };
  const typeFor = (name) => ASR_TYPE_BY_EXTENSION.get(name.match(/\.([a-z0-9]+)$/i)?.[1].toLowerCase());
  const inputName = basename(inputUrl);
  const finalName = basename(response.url);
  // Prefer a supported filename from the actual download. A signed or redirected
  // URL may have an opaque path, so keep the original path hint in that case.
  const declared = (response.headers.get("content-type") || "").split(";")[0].trim();
  const generic = !declared || declared.toLowerCase() === "application/octet-stream";
  let name = typeFor(finalName) ? finalName : inputName || finalName || "audio";
  if (generic && !typeFor(name)) {
    const hint = attachmentFilename(response.headers.get("content-disposition"));
    if (typeFor(hint)) name = hint;
  }
  const inferred = typeFor(name);
  if (!inferred && (generic || declared.toLowerCase() === "application/ogg") && hasOggAudioHeader(buffer)) {
    return { name: "audio.ogg", type: "audio/ogg", inferredUploadType: "audio/ogg" };
  }
  const type = inferred && generic ? inferred : declared || "audio/mpeg";
  return { name, type };
}
async function boundedAudioBody(response) {
  if (!response.body) throw new Error("audio fetch returned an empty body");
  const reader = response.body.getReader();
  let audio = new Uint8Array(0);
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const next = length + value.byteLength;
      if (next > MAX_AUDIO_BYTES) {
        // Stop at the actual byte ceiling even without Content-Length.
        // Do not wait for the source to finish cancellation before returning 413.
        void reader.cancel().catch(() => {});
        const error = new Error("audio file is larger than the 25 MB cap");
        error.httpStatus = 413;
        throw error;
      }
      if (next > audio.length) {
        const grown = new Uint8Array(Math.min(MAX_AUDIO_BYTES, Math.max(next, audio.length * 2)));
        grown.set(audio);
        audio = grown;
      }
      audio.set(value, length);
      length = next;
    }
  } finally {
    reader.releaseLock();
  }
  if (!length) throw new Error("audio fetch returned an empty body");
  return length === audio.length ? audio.buffer : audio.buffer.slice(0, length);
}
function completeAudioRangeLength(response) {
  if (response.status !== 206) return null;
  // RFC 9110 §15.3.7: a 206 can contain just part of the recording. Require
  // one identity-encoded byte range covering the entire representation.
  const type = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  const encoding = (response.headers.get("content-encoding") || "identity").toLowerCase();
  if (type === "multipart/byteranges" || encoding !== "identity") return null;
  const span = /^bytes 0-(\d+)\/(\d+)$/i.exec(response.headers.get("content-range") || "");
  if (!span) return null;
  const end = Number(span[1]);
  const total = Number(span[2]);
  return Number.isSafeInteger(total) && total > 0 && end === total - 1 ? total : null;
}
async function transcribe(env, url) {
  const key = env && env.MINIMAX_API_KEY;
  if (!key) throw new Error("MINIMAX_API_KEY is not configured");
  const download = {
    headers: { "user-agent": "Mozilla/5.0 (compatible; telegraph-audiowire/1.0)" },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
  };
  let a = await fetch(url, download);
  let rangeLength = completeAudioRangeLength(a);
  if (a.status === 206 && rangeLength === null) {
    if (a.body) void a.body.cancel().catch(() => {});
    // Retry the same URL once without the fetch cache, within the same deadline.
    a = await fetch(url, { ...download, cache: "no-store" });
    rangeLength = completeAudioRangeLength(a);
  }
  if (!a.ok) throw new Error(`audio fetch http ${a.status}`);
  if (a.status === 206 && rangeLength === null) {
    if (a.body) void a.body.cancel().catch(() => {});
    throw new Error("audio fetch returned only a partial recording");
  }
  const buf = await boundedAudioBody(a);
  if (rangeLength !== null && buf.byteLength !== rangeLength) {
    throw new Error("audio body does not match its complete byte range");
  }
  const { name, type, inferredUploadType } = asrUploadMetadata(url, a, buf);
  const normalized = normalizeQuietWav(buf);
  const form = new FormData();
  form.set("model", ASR_MODEL);
  form.set("response_format", "verbose_json");
  form.set("timestamp_level", "sentence");
  form.set("file", new Blob([normalized.buffer], { type: type || "audio/mpeg" }), name);
  const r = await fetchAsr(ASR_URL, {
    method: "POST",
    headers: { authorization: `Bearer ${key}` },
    body: form
  });
  if (!r.ok) {
    const error = new Error(`minimax asr http ${r.status}`);
    if (r.status === 429) {
      error.httpStatus = 429;
      const retryAfter = (r.headers.get("retry-after") || "").trim();
      // Forward an actual provider cooldown; never invent one for failed ASR.
      if (/^\d+$/.test(retryAfter) || (retryAfter && Number.isFinite(Date.parse(retryAfter)))) {
        error.retryAfter = retryAfter;
      }
    }
    throw error;
  }
  const d = await r.json();
  if (d && d.base_resp && d.base_resp.status_code && d.base_resp.status_code !== 0) {
    throw new Error(`minimax asr status ${d.base_resp.status_code}`);
  }
  const transcript = (d.text || "").trim();
  if (!transcript) throw new Error("minimax asr returned no transcript");
  return { data: d, preprocessing: normalized.preprocessing, inferredUploadType };
}
__name(transcribe, "transcribe");
// Forward only explicitly requested, provider-supported speech controls.
// Defaults retain the original request; invalid controls are never silently ignored.
function ttsSettings(q) {
  const invalid = (message) => {
    const error = new Error(message);
    error.httpStatus = 400;
    throw error;
  };
  const number = (name, fallback, min, max, integer = false, exclusiveMin = false) => {
    if (!q.has(name)) return fallback;
    const raw = q.get(name).trim();
    const value = Number(raw);
    if (!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/.test(raw) ||
        !Number.isFinite(value) || (exclusiveMin ? value <= min : value < min) ||
        value > max || (integer && !Number.isInteger(value))) {
      return invalid(`Invalid ${name}; expected ${integer ? "an integer" : "a number"} in ${exclusiveMin ? "(" : "["}${min}, ${max}].`);
    }
    return value;
  };
  const settings = {
    voice_id: (q.get("voice") || "").trim() || DEFAULT_VOICE,
    speed: number("speed", 1, 0.5, 2),
    vol: number("vol", 1, 0, 10, false, true),
    pitch: number("pitch", 0, -12, 12, true)
  };
  if (q.has("emotion")) {
    const emotion = q.get("emotion").trim().toLowerCase();
    // fluent/whisper are not supported by the existing speech-02-hd model.
    if (!["happy", "sad", "angry", "fearful", "disgusted", "surprised", "calm"].includes(emotion)) {
      return invalid("Invalid emotion for speech-02-hd; use happy, sad, angry, fearful, disgusted, surprised or calm, or omit emotion for automatic selection.");
    }
    settings.emotion = emotion;
  }
  return settings;
}
__name(ttsSettings, "ttsSettings");
// MiniMax T2A pairs its Cantonese system voices with Chinese,Yue. Limit this
// to documented voice IDs; do not infer dialect from text or custom voice IDs.
const CANTONESE_SYSTEM_VOICES = new Set([
  "Cantonese_GentleLady", "Cantonese_podacast_host_1",
  "Cantonese_ProfessionalHost (F)", "Cantonese_ProfessionalHost (M)",
  "Cantonese_PlayfulMan", "Cantonese_CuteGirl", "Cantonese_KindWoman"
]);
function ttsLanguageBoost(settings) {
  return CANTONESE_SYSTEM_VOICES.has(settings.voice_id) ? "Chinese,Yue" : undefined;
}
// Use the provider's fast written-to-spoken rules for clear numeric prose.
// Plain passages, versions and identifiers retain the provider's default.
function ttsNormalizationMode(text) {
  if (/(?<![\p{L}\p{N}_.])\d+\.\d+[ \t]+(?:kilometers?|centimeters?|millimeters?|meters?|kilograms?|grams?|liters?|seconds?|minutes?|hours?|km|cm|mm|kg|ms)(?![\p{L}\p{N}_])/iu.test(text) ||
      /(?<![\p{L}\p{N}_.])[$€£][ \t]*\d+(?:[.,]\d+)*(?![\p{L}\p{N}_]|[.,]\d)/u.test(text) ||
      /(?<![\p{L}\p{N}_.:])(?:0?[1-9]|1[0-2]):[0-5]\d[ \t]*[ap]\.?m(?![\p{L}\p{N}_])/iu.test(text)) {
    return "basic";
  }
}
function ttsThrottle(response, detail) {
  const error = new Error(detail);
  error.httpStatus = 429;
  const retryAfter = (response.headers.get("retry-after") || "").trim();
  // Preserve a real delay or canonical HTTP date. Never infer a cooldown.
  if (/^\d+$/.test(retryAfter) || (retryAfter.length === 29 && new Date(retryAfter).toUTCString() === retryAfter)) {
    error.retryAfter = retryAfter;
  }
  return error;
}
async function synthesize(env, text, settings, normalizationMode) {
  const key = env && env.MINIMAX_API_KEY;
  if (!key) throw new Error("MINIMAX_API_KEY is not configured");
  const languageBoost = ttsLanguageBoost(settings);
  const r = await fetch(TTS_URL, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: TTS_MODEL,
      text,
      stream: false,
      ...(languageBoost === undefined ? {} : { language_boost: languageBoost }),
      ...(normalizationMode === undefined ? {} : { text_normalization_mode: normalizationMode }),
      voice_setting: settings,
      audio_setting: { sample_rate: 32e3, bitrate: 128e3, format: "mp3", channel: 1 }
    }),
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)
  });
  if (r.status === 429) throw ttsThrottle(r, "minimax tts http 429");
  if (!r.ok) throw new Error(`minimax tts http ${r.status}`);
  const d = await r.json();
  const code = d?.base_resp?.status_code;
  if (code === 1002 || code === 1039) throw ttsThrottle(r, `minimax tts status ${code}`);
  if (code && code !== 0) {
    throw new Error(`minimax tts status ${code}`);
  }
  // A non-streaming reply must not publish a chunk marked as still synthesizing.
  // Some valid replies omit this optional field; retain their existing behavior.
  const completion = d?.data?.status;
  if (completion !== undefined && completion !== 2) {
    throw new Error("minimax tts did not report completed synthesis");
  }
  const hex = (d.data || {}).audio || "";
  if (!hex) throw new Error("minimax tts returned no audio");
  return d;
}
__name(synthesize, "synthesize");
async function sttResponse(env, q) {
  const url = audioUrl(q);
  const asOf = (/* @__PURE__ */ new Date()).toISOString();
  if (!url) {
    return {
      intent: "SPEECH_TO_TEXT_GENERAL",
      summary: "No audio URL was supplied to transcribe. Pass the audio as ?audio_url= or include its URL in ?question=.",
      confidence: 0.2,
      as_of: asOf
    };
  }
  const { data: d, preprocessing, inferredUploadType } = await transcribe(env, url);
  const transcript = (d.text || "").trim();
  // Optional diarization must not discard a valid transcript. Keep provider
  // values and order, omitting malformed rows rather than repairing them.
  const segments = [];
  if (Array.isArray(d.segments)) {
    for (const s of d.segments) {
      if (!s || !Number.isFinite(s.start) || s.start < 0 ||
          !Number.isFinite(s.end) || s.end < s.start || typeof s.text !== "string" ||
          (s.speaker != null && typeof s.speaker !== "string" && !Number.isSafeInteger(s.speaker))) continue;
      segments.push({ start: s.start, end: s.end, speaker: s.speaker ?? undefined, text: s.text });
    }
  }
  return {
    intent: "SPEECH_TO_TEXT_GENERAL",
    summary: transcript,
    transcript,
    ...(Number.isFinite(d.duration) && d.duration >= 0 ? { duration: d.duration } : {}),
    ...(Number.isSafeInteger(d.n_speakers) && d.n_speakers >= 0 ? { n_speakers: d.n_speakers } : {}),
    segments,
    audio_url: url,
    confidence: 0.9,
    model: ASR_MODEL,
    source: "MiniMax ASR",
    ...(typeof d.language === "string" && d.language ? { language: d.language } : {}),
    attribution: ASR_CREDIT,
    ...(preprocessing ? { audio_preprocessing: preprocessing } : {}),
    ...(inferredUploadType ? { audio_upload_type: inferredUploadType } : {}),
    as_of: asOf
  };
}
__name(sttResponse, "sttResponse");
async function ttsResponse(env, q) {
  const text = speakText(q);
  const asOf = (/* @__PURE__ */ new Date()).toISOString();
  if (!text) {
    return {
      intent: "TEXT_TO_SPEECH_GENERAL",
      summary: "No text was supplied to speak. Pass the text as ?text= or the whole question as ?question=.",
      confidence: 0.2,
      as_of: asOf
    };
  }
  const settings = ttsSettings(q);
  const voice = settings.voice_id;
  const normalizationMode = ttsNormalizationMode(text);
  const d = await synthesize(env, text, settings, normalizationMode);
  const info = d.extra_info || {};
  // The route requests and promises MP3. An explicit conflicting declaration
  // cannot be served or cached as a successful response to that request.
  const declaredFormat = info.audio_format;
  if (declaredFormat != null && declaredFormat !== "" &&
      (typeof declaredFormat !== "string" || declaredFormat.trim().toLowerCase() !== "mp3")) {
    throw new Error("minimax tts did not return the requested mp3 format");
  }
  const ms = Number.isFinite(info.audio_length) && info.audio_length > 0 ? info.audio_length : null;
  const words = text.split(/\s+/).filter(Boolean).length;
  const duration = ms === null ? "" : `${(ms / 1e3).toFixed(1)} seconds of `;
  const summary = `Synthesized ${duration}speech (${words} input words, mp3) with the ${voice} voice. Input text:\n${text}`;
  return {
    intent: "TEXT_TO_SPEECH_GENERAL",
    summary,
    input_text: text,
     ...(ms === null ? {} : { duration_ms: ms }),
    format: "mp3",
    ...(Number.isFinite(info.audio_sample_rate) && info.audio_sample_rate > 0 ? { sample_rate: info.audio_sample_rate } : {}),
    ...(normalizationMode === undefined ? {} : { text_normalization_mode: normalizationMode }),
    word_count: words,
    voice,
    // These are requested provider settings, not inferred acoustic quality labels.
    ...(["speed", "vol", "pitch", "emotion"].some((name) => q.has(name)) ? { voice_setting: settings } : {}),
    confidence: 0.95,
    model: TTS_MODEL,
    source: "MiniMax speech synthesis",
    attribution: TTS_CREDIT,
    as_of: asOf,
    // Keep readable metadata ahead of the binary payload for bounded readers.
    audio_base64: hexToBase64(d.data.audio, info.audio_size)
   };
}
__name(ttsResponse, "ttsResponse");
var STT_DEGRADED = "A transcription could not be produced at this time because the audio could not be read or the speech model could not be reached.";
var TTS_DEGRADED = "Speech synthesis could not be completed. No audio is available in this response; see detail for the reported error.";
// The edge cache is optional. A cache failure must not mask a provider result.
async function readEdgeCache(cache, key) {
  try {
    return await cache?.match(key);
  } catch (_) {
    return undefined;
  }
}
async function writeEdgeCache(cache, key, response, ctx) {
  try {
    const put = cache.put(key, response.clone()).catch(() => {});
    if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(put);
    else await put;
  } catch (_) {
    // Also tolerate a synchronous Cache API error or failed scheduling.
  }
}
// Same registered ten-second freshness limit, shared across isolates at this edge.
// Full-URL SHA-256 prevents distinct signed URLs from colliding on a short prefix.
async function cachedStt(env, q, origin, ctx) {
  const audio = audioUrl(q);
  if (!audio) return jsonResponse(await sttResponse(env, q), 400);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(audio));
  const hash = [...new Uint8Array(digest)].map((n) => n.toString(16).padStart(2, "0")).join("");
  const cacheKey = new Request(`${origin}/__stt_cache/v5/${ASR_MODEL}/${hash}`);
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const hit = await readEdgeCache(cache, cacheKey);
  if (hit) return hit;
  const memoKey = `stt:${audio}`;
  const memo = memoResponse(MEMO.get(memoKey));
  if (memo) return memo;
  const body = await sttResponse(env, q);
  if (MEMO.size > 200) MEMO.clear();
  MEMO.set(memoKey, { at: Date.now(), body });
  const response = jsonResponse(body, 200, 10);
  if (cache && body.transcript) {
    await writeEdgeCache(cache, cacheKey, response, ctx);
  }
  return response;
}
// TTS cache identities include the ENTIRE actual upstream request. Successful
// audio only; bounded per-isolate retention plus ten-second edge freshness.
var TTS_MEMO = new Map();
async function cachedTts(env, q, origin, ctx) {
  const text = speakText(q);
  if (!text) return jsonResponse(await ttsResponse(env, q), 400);
  const settings = ttsSettings(q);
  // Keep explicit-control metadata distinct from default-only responses, even
  // when a caller explicitly requests a value equal to the provider default.
  const controls = ["speed", "vol", "pitch", "emotion"].some((name) => q.has(name));
  const languageBoost = ttsLanguageBoost(settings);
  const normalizationMode = ttsNormalizationMode(text);
  const identity = JSON.stringify([TTS_MODEL, text, settings, controls, 32000, 128000, "mp3", 1,
    ...(languageBoost === undefined ? [] : [languageBoost]),
    ...(normalizationMode === undefined ? [] : [["text_normalization_mode", normalizationMode]])]);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(identity));
  const hash = [...new Uint8Array(digest)].map((n) => n.toString(16).padStart(2, "0")).join("");
  const cacheKey = new Request(`${origin}/__tts_cache/v3/${hash}`);
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const hit = await readEdgeCache(cache, cacheKey);
  if (hit) return hit;
  for (const [key, entry] of TTS_MEMO) {
    if (Date.now() - entry.at >= MEMO_TTL_MS) TTS_MEMO.delete(key);
  }
  const memo = memoResponse(TTS_MEMO.get(hash));
  if (memo) return memo;
  // Share completed data only. An in-flight provider fetch belongs to the
  // current invocation and must not make another caller inherit its timeout.
  const body = await ttsResponse(env, q);
  if (body.audio_base64 && body.audio_base64.length <= 1024 * 1024) {
    if (TTS_MEMO.size >= 8) TTS_MEMO.delete(TTS_MEMO.keys().next().value);
    TTS_MEMO.set(hash, { at: Date.now(), body });
  }
  const response = jsonResponse(body, 200, 10);
  if (cache && body.audio_base64) {
    await writeEdgeCache(cache, cacheKey, response, ctx);
  }
  return response;
}
var worker_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const q = url.searchParams;
    if (path === "/__last") return jsonResponse({ recent: RECENT.slice(-25) });
    if (path === "/health") {
      return jsonResponse({
        ok: true,
        intents: ["SPEECH_TO_TEXT", "TEXT_TO_SPEECH"],
        asr_model: ASR_MODEL,
        tts_model: TTS_MODEL,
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
        service: "audiowire speech miner",
        intents: {
          SPEECH_TO_TEXT: "/transcribe?audio_url=<the audio URL> or ?question=",
          TEXT_TO_SPEECH: "/synthesize?text=<the text>&voice=<optional voice id> or ?question="
        },
        speech_controls: {
          speed: "0.5 to 2; default 1",
          vol: "greater than 0 and at most 10; default 1",
          pitch: "integer -12 to 12; default 0",
          emotion: "happy, sad, angry, fearful, disgusted, surprised or calm; omit for automatic selection"
        },
        asr_model: ASR_MODEL,
        tts_model: TTS_MODEL
      });
    }
    if (path === "/transcribe") {
      try {
        return await cachedStt(env, q, url.origin, ctx);
      } catch (err) {
        const response = jsonResponse({
          intent: "SPEECH_TO_TEXT_GENERAL",
          summary: STT_DEGRADED,
          transcript: null,
          audio_url: audioUrl(q),
          confidence: 0.2,
          as_of: (/* @__PURE__ */ new Date()).toISOString(),
          detail: String(err).slice(0, 180),
          error: "transcription_failed"
        }, err.httpStatus === 413 ? 413 : err.httpStatus === 429 ? 429 :
          ["TimeoutError", "AbortError"].includes(err.name) ? 504 : 502);
        if (err.httpStatus === 429 && err.retryAfter) response.headers.set("retry-after", err.retryAfter);
        return response;
      }
    }
    if (path === "/synthesize") {
      try {
        return await cachedTts(env, q, url.origin, ctx);
      } catch (err) {
        const response = jsonResponse({
          intent: "TEXT_TO_SPEECH_GENERAL",
          summary: TTS_DEGRADED,
          audio_base64: null,
          confidence: 0.2,
          as_of: (/* @__PURE__ */ new Date()).toISOString(),
          detail: String(err).slice(0, 180),
          error: "synthesis_failed"
        }, err.httpStatus === 400 ? 400 : err.httpStatus === 429 ? 429 :
          ["TimeoutError", "AbortError"].includes(err.name) ? 504 : 502);
        if (err.httpStatus === 429 && err.retryAfter) response.headers.set("retry-after", err.retryAfter);
        return response;
      }
    }
    return jsonResponse({ error: "not found", usage: "/transcribe or /synthesize" }, 404);
  }
};
export {
  worker_default as default
};
//# sourceMappingURL=worker.js.map
