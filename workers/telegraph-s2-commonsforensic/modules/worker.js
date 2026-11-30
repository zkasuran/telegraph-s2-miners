var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.mjs
var API = "https://commons.wikimedia.org/w/api.php";
var UA = "Telegraph-S2-CommonsForensic/1.0 (https://github.com/zkasuran; source-attributed read-only client)";
var MAX_BYTES = 12 * 1024 * 1024;
var TTL = 3e5;
var memory = /* @__PURE__ */ new Map();
var pending = /* @__PURE__ */ new Map();
var nextApiAt = 0;
var blockedUntil = 0;
var apiQueue = Promise.resolve();
function publicURL(value) {
  if (typeof value !== "string" || value.length > 4e3) return null;
  try {
    const u = new URL(value);
    const host = u.hostname.toLowerCase();
    if (u.protocol !== "https:" || u.username || u.password || u.port || u.hash) return null;
    if (!host.includes(".") || /^[\d.]+$/.test(host) || host.includes(":") || host.startsWith("[") || /(?:^|\.)(?:localhost|local|internal|test|invalid|example)$/.test(host)) return null;
    return u;
  } catch {
    return null;
  }
}
__name(publicURL, "publicURL");
function hex(bytes) {
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
__name(hex, "hex");
function plain(value) {
  return String(value ?? "").replace(/<!--[\s\S]*?-->/g, " ").replace(/<script\b[\s\S]*?<\/script>/gi, " ").replace(/<style\b[\s\S]*?<\/style>/gi, " ").replace(/<[^>]*>/g, " ").replace(/&(?:amp|lt|gt|quot|apos|nbsp);/g, (s) => ({ "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'", "&nbsp;": " " })[s]).replace(/&#(x[0-9a-f]+|\d+);/gi, (s, n) => {
    const code = n[0].toLowerCase() === "x" ? parseInt(n.slice(1), 16) : Number(n);
    return code > 0 && code <= 1114111 && !(code >= 55296 && code <= 57343) ? String.fromCodePoint(code) : s;
  }).replace(/\s+/g, " ").trim();
}
__name(plain, "plain");
function templates(text) {
  const clean = text.replace(/<!--[\s\S]*?-->/g, "").replace(/<(nowiki|pre|syntaxhighlight|code|gallery)\b[^>]*>[\s\S]*?<\/\1>/gi, "");
  const stack = [];
  const result = [];
  for (let i = 0; i < clean.length - 1; i++) {
    if (clean.slice(i, i + 2) === "{{") {
      stack.push(i);
      i++;
    } else if (clean.slice(i, i + 2) === "}}" && stack.length) {
      const start = stack.pop();
      const body = clean.slice(start + 2, i);
      const parts = [];
      let depth = 0, link = 0, from = 0;
      for (let j = 0; j < body.length; j++) {
        const pair = body.slice(j, j + 2);
        if (pair === "{{") {
          depth++;
          j++;
        } else if (pair === "}}") {
          depth--;
          j++;
        } else if (pair === "[[") {
          link++;
          j++;
        } else if (pair === "]]") {
          link--;
          j++;
        } else if (body[j] === "|" && depth === 0 && link === 0) {
          parts.push(body.slice(from, j));
          from = j + 1;
        }
      }
      parts.push(body.slice(from));
      result.push({
        name: parts.shift().trim().replace(/^template:/i, "").replace(/[ _]/g, "").toLowerCase(),
        params: parts,
        raw: clean.slice(start, i + 2)
      });
      i++;
    }
  }
  return result;
}
__name(templates, "templates");
function declarations(page) {
  const text = page.revisions?.[0]?.slots?.main?.content ?? "";
  const result = [];
  for (const t of templates(text)) {
    if (!["retouchedpicture", "retouched", "retouchedimage"].includes(t.name)) continue;
    let detail = "";
    let original = "";
    let editor = "";
    for (const p of t.params) {
      const equals = p.indexOf("=");
      if (equals < 0 && !detail) detail = p.trim();
      else if (equals >= 0) {
        const key = p.slice(0, equals).trim().toLowerCase();
        const value = p.slice(equals + 1).trim();
        if (key === "1") detail = value;
        if (key === "orig") original = value;
        if (key === "editor" || key === "editoff") editor = value;
      }
    }
    if (detail && detail.length <= 1500 && detail !== "-" && !/^(?:none|no(?:ne|t|\s)|unknown|n\/a)\b/i.test(detail) && !detail.includes("{{")) {
      result.push({ kind: "publisher_edit_declaration", evidence: t.raw, modifications: detail, original_file: original || null, editor: editor || null });
    }
  }
  const ext = page.imageinfo?.[0]?.extmetadata ?? {};
  const description = plain(ext.ImageDescription?.value);
  const ownWork = /\{\{\s*own\s*(?:\||\}\})/i.test(text);
  if (ownWork && /^(?:a\s+)?photomontage\b/i.test(description)) {
    result.push({ kind: "publisher_edit_declaration", evidence: description, modifications: description, original_file: null, editor: plain(ext.Artist?.value) });
  }
  const credit = plain(ext.Credit?.value);
  if (/https:\/\/www\.dvidshub\.net\/image\/\d+\//.test(credit) && /\(U\.S\. (?:Air Force|Army|Navy|Marine Corps) photo illustration\//.test(description) && /Original .{0,120} photo by /.test(description)) {
    result.push({ kind: "publisher_edit_declaration", evidence: description, modifications: "photo illustration; credited original photograph", original_file: null, editor: plain(ext.Artist?.value) });
  }
  return result;
}
__name(declarations, "declarations");
async function boundedFetch(url, maxBytes, deadline, redirects = 0) {
  const safe = publicURL(url);
  if (!safe || redirects > 2) throw new Error("Unsupported public HTTPS URL or redirect.");
  const remaining = Math.min(8e3, deadline - Date.now());
  if (remaining <= 0) throw new Error("Source deadline exceeded.");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), remaining);
  try {
    const response = await fetch(safe.href, { headers: { "User-Agent": UA, "Accept": "*/*" }, redirect: "manual", signal: controller.signal });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      await response.body?.cancel();
      if (!location) throw new Error("Redirect has no location.");
      return boundedFetch(new URL(location, safe).href, maxBytes, deadline, redirects + 1);
    }
    if (!response.ok) {
      const retry = response.headers.get("retry-after");
      await response.body?.cancel();
      const error = new Error(`Source HTTP ${response.status}.`);
      error.retryAfterMs = retry && /^\d+$/.test(retry) ? Number(retry) * 1e3 : Math.max(0, Date.parse(retry ?? "") - Date.now()) || 6e4;
      throw error;
    }
    if (Number(response.headers.get("content-length")) > maxBytes) {
      await response.body?.cancel();
      throw new Error(`Source exceeds ${maxBytes} bytes.`);
    }
    const reader = response.body.getReader();
    let size = 0;
    const chunks = [];
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBytes) {
        await reader.cancel();
        throw new Error(`Source exceeds ${maxBytes} bytes.`);
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    return { bytes, url: safe.href, content_type: response.headers.get("content-type"), retrieved_at: (/* @__PURE__ */ new Date()).toISOString() };
  } finally {
    clearTimeout(timer);
  }
}
__name(boundedFetch, "boundedFetch");
async function api(params, deadline) {
  const task = apiQueue.then(async () => {
    if (Date.now() < blockedUntil) throw new Error("Wikimedia requested backoff.");
    const wait = Math.max(0, nextApiAt - Date.now());
    if (Date.now() + wait > deadline) throw new Error("Source deadline exceeded.");
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
    nextApiAt = Date.now() + 1e3;
    const url = API + "?" + new URLSearchParams({ action: "query", format: "json", formatversion: "2", maxlag: "5", ...params });
    let response;
    try {
      response = await boundedFetch(url, 1024 * 1024, deadline);
    } catch (error) {
      if (/HTTP (429|503)/.test(error.message)) blockedUntil = Date.now() + Math.max(6e4, error.retryAfterMs ?? 0);
      throw error;
    }
    const data = JSON.parse(new TextDecoder().decode(response.bytes));
    if (data.error) {
      blockedUntil = Date.now() + 6e4;
      throw new Error(`Wikimedia API ${data.error.code}.`);
    }
    return { data, url, retrieved_at: response.retrieved_at };
  });
  apiQueue = task.catch(() => {
  });
  return task;
}
__name(api, "api");
function commonsTitle(url) {
  const u = publicURL(url);
  if (!u || u.hostname !== "upload.wikimedia.org") return null;
  const match = u.pathname.match(/^\/wikipedia\/commons\/[a-f0-9]\/[a-f0-9]{2}\/([^/]+)$/);
  if (!match) return null;
  try {
    return "File:" + decodeURIComponent(match[1]).replace(/_/g, " ");
  } catch {
    return null;
  }
}
__name(commonsTitle, "commonsTitle");
function blank(url) {
  return {
    verdict: "Inconclusive",
    findings: [],
    confidence: 0,
    confidence_basis: "No empirically calibrated manipulation probability is available; 0 denotes unestimated confidence, not a measured probability.",
    summary: "The supplied media has no verified publisher edit declaration in this analysis.",
    media_url: url,
    source: [],
    source_kind: "api",
    as_of: (/* @__PURE__ */ new Date()).toISOString(),
    method: "Exact-byte SHA-1 and byte-count binding to Wikimedia Commons human-authored edit declarations.",
    provider: "Wikimedia Foundation / Wikimedia Commons",
    text_license: "https://creativecommons.org/licenses/by-sa/4.0/"
  };
}
__name(blank, "blank");
async function analyse(url) {
  const result = blank(url);
  const deadline = Date.now() + 19e3;
  try {
    const media = await boundedFetch(url, MAX_BYTES, deadline);
    result.source.push({ url: media.url, role: "media_bytes", retrieved_at: media.retrieved_at });
    result.as_of = media.retrieved_at;
    if (!media.bytes.length || !/^(?:(?:image|audio|video)\/|application\/ogg(?:;|$))/i.test(media.content_type ?? "")) {
      result.findings.push({ kind: "unsupported_media", content_type: media.content_type, bytes: media.bytes.length });
      result.summary = "The fetched content is empty or is not served as image, audio or video media, so the result is inconclusive.";
      return result;
    }
    const sha1 = hex(await crypto.subtle.digest("SHA-1", media.bytes));
    const sha256 = hex(await crypto.subtle.digest("SHA-256", media.bytes));
    result.findings.push({ kind: "byte_observation", sha1, sha256, bytes: media.bytes.length, content_type: media.content_type });
    let title = commonsTitle(media.url);
    if (!title) {
      const lookup = await api({ list: "allimages", aisha1: sha1, aiprop: "url|sha1|size", ailimit: "5" }, deadline);
      result.source.push({ url: lookup.url, role: "catalogue_checksum_search", retrieved_at: lookup.retrieved_at });
      const found = lookup.data.query?.allimages?.find((i) => String(i.sha1).padStart(40, "0") === sha1 && i.size === media.bytes.length);
      title = found?.title ?? null;
      if (!title) {
        result.findings.push({ kind: "catalogue_no_match", explanation: "No exact byte-count and SHA-1 match was returned by the bounded Commons lookup; this is not evidence of authenticity or manipulation." });
        return result;
      }
    }
    const catalog = await api({ titles: title, prop: "imageinfo|revisions", iiprop: "url|sha1|size|timestamp|extmetadata", rvprop: "ids|timestamp|content", rvslots: "main" }, deadline);
    result.source.push({ url: catalog.url, role: "publisher_catalogue", retrieved_at: catalog.retrieved_at });
    const page = catalog.data.query?.pages?.[0];
    const info = page?.imageinfo?.[0];
    if (!info || String(info.sha1).padStart(40, "0") !== sha1 || info.size !== media.bytes.length) {
      result.findings.push({ kind: "catalogue_binding_failed", explanation: "The current catalogue version does not match the fetched file; its declarations were not applied to these bytes." });
      return result;
    }
    const revision = page.revisions?.[0];
    const permalink = `https://commons.wikimedia.org/w/index.php?oldid=${revision.revid}`;
    const ext = info.extmetadata ?? {};
    result.source.push({
      url: permalink,
      role: "human_authored_record",
      revision_at: revision.timestamp,
      attribution: `Wikimedia Commons contributors to ${page.title}; history: https://commons.wikimedia.org/w/index.php?title=${encodeURIComponent(page.title)}&action=history`,
      license: result.text_license
    });
    result.media_license = {
      name: plain(ext.LicenseShortName?.value),
      url: plain(ext.LicenseUrl?.value) || permalink,
      author: plain(ext.Artist?.value),
      credit: plain(ext.Credit?.value),
      usage_terms: plain(ext.UsageTerms?.value),
      attribution_required: ext.AttributionRequired?.value === "true"
    };
    result.findings.push({
      kind: "catalogue_exact_match",
      title: page.title,
      pageid: page.pageid,
      revid: revision.revid,
      sha1,
      bytes: info.size,
      upload_timestamp: info.timestamp,
      binding_scope: "SHA-1 plus byte count establishes catalogue identity for ordinary untrusted media, not collision-resistant authenticity or physical-scene truth."
    });
    const evidence = declarations(page);
    result.findings.push(...evidence.map((e) => ({ ...e, source_url: permalink, text_license: result.text_license })));
    if (evidence.length) {
      result.verdict = "Likely manipulated";
      result.summary = `The fetched bytes match ${page.title}, whose Commons record explicitly documents an edit: ${plain(evidence[0].modifications).slice(0, 280).replace(/[.\s]+$/, "")} (publisher-declared alteration bound to this file version).`;
    } else {
      result.summary = `The fetched bytes match ${page.title}, but its checked record supplies no qualifying explicit edit declaration, so the forensic verdict is inconclusive.`;
    }
  } catch (error) {
    result.findings.push({ kind: "source_unavailable", detail: error.name === "AbortError" ? "Source fetch timed out." : error.message });
    result.summary = "The forensic result is inconclusive because the required media or publisher record could not be verified.";
  }
  return result;
}
__name(analyse, "analyse");
function json(body, status = 200) {
  return Response.json(body, { status, headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
__name(json, "json");
var worker_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method !== "GET") return json({ error: "Use GET." }, 405);
    if (["/", "/health"].includes(url.pathname)) return json({ name: "telegraph-s2-commonsforensic", status: "ok", intent: "MEDIA_FORENSIC_VERIFY_GENERAL", provider: "Wikimedia Commons", method: "Exact-byte catalogue binding with explicit human edit declarations", max_bytes: MAX_BYTES });
    if (url.pathname !== "/forensic") return json({ error: "Unknown endpoint." }, 404);
    const raw = url.searchParams.get("media_url");
    if (!raw || /^\{[^}]+\}$/.test(raw)) return json({ ...blank(raw), probe: true, summary: "Supply one public HTTPS media_url for an exact-byte Wikimedia Commons edit-declaration check." });
    const mediaURL = publicURL(raw);
    if (!mediaURL) return json({ error: "media_url must be a public HTTPS URL without credentials, a fragment, a custom port or an IP literal." }, 400);
    const key = mediaURL.href;
    const cached = memory.get(key);
    if (cached && cached.expires > Date.now()) return json({ ...cached.result, cache: "isolate" });
    if (cached) memory.delete(key);
    const cacheKey = new Request(`https://${url.hostname}/__cache/commonsforensic-v2?media_url=${encodeURIComponent(key)}`);
    if (typeof caches !== "undefined") {
      const edge = await caches.default.match(cacheKey);
      if (edge) return json({ ...await edge.json(), cache: "edge" });
    }
    if (!pending.has(key)) pending.set(key, analyse(key));
    let result;
    try {
      result = await pending.get(key);
    } finally {
      pending.delete(key);
    }
    if (!result.findings.some((f) => f.kind === "source_unavailable")) {
      if (memory.size >= 64) memory.delete(memory.keys().next().value);
      memory.set(key, { result, expires: Date.now() + TTL });
      if (typeof caches !== "undefined") ctx.waitUntil(caches.default.put(
        cacheKey,
        Response.json(result, { headers: { "Cache-Control": "public, max-age=300" } })
      ));
    }
    return json({ ...result, cache: "miss" });
  }
};
export {
  commonsTitle,
  declarations,
  worker_default as default,
  plain,
  publicURL,
  templates
};
//# sourceMappingURL=worker.js.map
