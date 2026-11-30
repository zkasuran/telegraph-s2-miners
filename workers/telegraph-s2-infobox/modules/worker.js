var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// aliases.json
var aliases_default = {
  "apple inc.": "Apple Inc.",
  apple: "Apple Inc.",
  "apple.com": "Apple Inc.",
  microsoft: "Microsoft",
  "microsoft.com": "Microsoft",
  nvidia: "Nvidia",
  "nvidia.com": "Nvidia",
  ibm: "IBM",
  "ibm.com": "IBM",
  "adobe inc.": "Adobe Inc.",
  adobe: "Adobe Inc.",
  "adobe.com": "Adobe Inc.",
  salesforce: "Salesforce",
  "salesforce.com": "Salesforce",
  spotify: "Spotify",
  "spotify.com": "Spotify",
  toyota: "Toyota",
  "global.toyota": "Toyota",
  sap: "SAP",
  "sap.com": "SAP",
  nintendo: "Nintendo",
  "nintendo.com": "Nintendo",
  "mercedes-benz group": "Mercedes-Benz Group",
  "group.mercedes-benz.com": "Mercedes-Benz Group"
};

// worker.mjs
var INTENT = "B2B_IDENTITY_ENRICHMENT_GENERAL";
var API = "https://en.wikipedia.org/w/api.php";
var LICENSE = "https://creativecommons.org/licenses/by-sa/4.0/";
var UA = "TelegraphS2-InfoboxIdentity/1.0 (https://github.com/zkasuran; Wikipedia infobox extraction)";
var TTL = 900;
var memory = /* @__PURE__ */ new Map();
var pending = /* @__PURE__ */ new Map();
var queue = Promise.resolve();
var nextFetch = 0;
var cooldown = 0;
var normalize = /* @__PURE__ */ __name((s) => String(s).normalize("NFKC").toLowerCase().replace(/[_\s]+/g, " ").trim(), "normalize");
var shortName = /* @__PURE__ */ __name((s) => normalize(s).replace(/[.,]/g, "").replace(/\s+(?:inc|incorporated|corporation|corp|ltd|limited|plc|se|ag)$/, ""), "shortName");
var sleep = /* @__PURE__ */ __name((ms) => new Promise((resolve2) => setTimeout(resolve2, ms)), "sleep");
function decode(s) {
  const named = {
    amp: "&",
    quot: '"',
    apos: "'",
    lt: "<",
    gt: ">",
    nbsp: " ",
    ndash: "\u2013",
    mdash: "\u2014",
    thinsp: " ",
    minus: "\u2212"
  };
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, entity) => {
    if (!entity.startsWith("#")) return named[entity] ?? all;
    const n = entity[1].toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    return n > 0 && n <= 1114111 ? String.fromCodePoint(n) : "";
  });
}
__name(decode, "decode");
function plain(s) {
  return decode(s.replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi, "").replace(/<(?:script|style)\b[^>]*>[\s\S]*?<\/(?:script|style)>/gi, "").replace(/<(?:br|li|p)\b[^>]*>/gi, " | ").replace(/<[^>]*>/g, " ")).replace(/\[[^\]]*\]/g, "").replace(/[\s\u200b]+/g, " ").replace(/^(?:\s*\|)+|(?:\|\s*)+$/g, "").trim();
}
__name(plain, "plain");
function attributes(tag) {
  const out = {};
  for (const m of tag.matchAll(/([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
    out[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4]);
  }
  return out;
}
__name(attributes, "attributes");
function infoboxRows(html) {
  let depth = 0, box = 0, row = null, cell = null, skip = 0;
  const rows = [];
  for (const m of html.matchAll(/<!--[\s\S]*?-->|<[^>]*>|[^<]+/g)) {
    const token = m[0];
    if (!token.startsWith("<")) {
      if (cell && !skip) cell.text.push(token);
      continue;
    }
    const t = token.match(/^<(\/)?([a-z0-9]+)/i);
    if (!t) continue;
    const end = Boolean(t[1]), tag = t[2].toLowerCase();
    if (tag === "table") {
      if (!end) {
        depth++;
        if (!box && /(?:^|\s)infobox(?:\s|$)/.test(attributes(token).class || "")) box = depth;
      } else {
        if (box === depth) {
          box = 0;
          cell = null;
          row = null;
        }
        depth--;
      }
      continue;
    }
    if (!box) continue;
    if (["sup", "script", "style"].includes(tag)) {
      skip += end ? -1 : 1;
      skip = Math.max(0, skip);
    }
    if (depth !== box) continue;
    if (tag === "tr") {
      if (!end) row = { cells: [], links: [] };
      else if (row) {
        rows.push(row);
        row = null;
      }
    }
    if (tag === "td" || tag === "th") {
      if (!end) cell = { tag, text: [] };
      else if (cell?.tag === tag && row) {
        row.cells.push(plain(cell.text.join("")));
        cell = null;
      }
    }
    if (cell && !end && !skip) {
      if (["li", "br", "p"].includes(tag)) cell.text.push(" | ");
      if (tag === "a" && attributes(token).href) row.links.push(attributes(token).href);
    }
  }
  return rows;
}
__name(infoboxRows, "infoboxRows");
function employeeValue(text) {
  const match = text.match(/^(?:(approximately|approx\.?|about|circa|~)\s*)?(\d{1,3}(?:,\d{3})+|\d+)(?:\s*(employees|people))?\s*(?:\(([^()]*)\))?\s*$/i);
  if (!match) return null;
  const count = Number(match[2].replaceAll(",", ""));
  if (!Number.isSafeInteger(count) || count < 0 || count > 1e8) return null;
  const period = match[4]?.trim() || null;
  if (period && !/\b(?:19|20)\d{2}\b|\bFY\s*\d{2}\b/i.test(period)) return null;
  return { count, period, approximate: Boolean(match[1]), text };
}
__name(employeeValue, "employeeValue");
function hostOf(value) {
  try {
    const u = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    if (!["http:", "https:"].includes(u.protocol) || u.username || u.password || u.port) return null;
    const host = u.hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
    return /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/.test(host) ? host : null;
  } catch {
    return null;
  }
}
__name(hostOf, "hostOf");
function profileFromParse(data, fetchedAt, apiUrl) {
  const p = data.parse;
  if (!p || typeof p.text !== "string" || !Number.isInteger(p.revid)) return null;
  if (/<(?:table|div)\b[^>]*class="[^"]*\b(?:disambigbox|dmbox)\b/.test(p.text)) return null;
  const rows = infoboxRows(p.text);
  const get = /* @__PURE__ */ __name((pattern) => rows.find((r) => r.cells.length === 2 && pattern.test(r.cells[0])), "get");
  const industry = get(/^Industry$/i), hq = get(/^Headquarters$/i);
  const employees = get(/^(?:Number of )?Employees$/i), website = get(/^Website$/i);
  const ev = employees && employeeValue(employees.cells[1]);
  const domain = website?.links.map(hostOf).find(Boolean);
  if (!domain || !industry?.cells[1] || !hq?.cells[1] || !ev) return null;
  const source = `https://en.wikipedia.org/w/index.php?title=${encodeURIComponent(p.title.replaceAll(" ", "_"))}&oldid=${p.revid}`;
  return {
    intent: INTENT,
    company: p.title,
    domain,
    employee_count: ev.count,
    industry: industry.cells[1],
    headquarters: hq.cells[1],
    employee_count_as_of: ev.period,
    employee_count_approximate: ev.approximate ? true : null,
    employee_count_scope: "As stated in the Wikipedia infobox; not independently checked at request time",
    source,
    source_api: apiUrl,
    as_of: fetchedAt,
    source_revision: p.revid,
    field_provenance: {
      company: { source, field: "parse.title" },
      domain: { source, field: "Website", text: website.cells[1] },
      employee_count: { source, field: employees.cells[0], text: ev.text, unit: "employees" },
      industry: { source, field: "Industry", text: industry.cells[1] },
      headquarters: { source, field: "Headquarters", text: hq.cells[1] }
    },
    attribution: `Wikipedia contributors; ${source}; fields selected and reformatted, references removed; CC BY-SA 4.0.`,
    license: LICENSE,
    found: true,
    summary: `${p.title} (${domain}) is listed in ${industry.cells[1]} with headquarters at ${hq.cells[1]} and ${ev.approximate ? "approximately " : ""}${ev.count.toLocaleString("en-US")} employees${ev.period ? ` (${ev.period})` : " (reporting date not stated)"}, according to Wikipedia.`
  };
}
__name(profileFromParse, "profileFromParse");
function error(message, code, status) {
  return Response.json(
    { found: false, employee_count: null, error: message, code },
    { status, headers: { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" } }
  );
}
__name(error, "error");
async function getJSON(params) {
  const url = `${API}?${new URLSearchParams({ ...params, format: "json", formatversion: "2", maxlag: "5" })}`;
  const operation = queue.then(async () => {
    if (Date.now() < cooldown) throw new Error("Wikimedia requested a cooldown");
    await sleep(Math.max(0, nextFetch - Date.now()));
    nextFetch = Date.now() + 800;
    const response = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      redirect: "manual",
      signal: AbortSignal.timeout(5e3)
    });
    if (response.status === 429 || response.status === 503) {
      const requested = Number(response.headers.get("Retry-After"));
      cooldown = Date.now() + 1e3 * (Number.isFinite(requested) && requested > 0 ? Math.min(requested, 3600) : 60);
    }
    if (!response.ok) throw new Error(`Wikimedia HTTP ${response.status}`);
    const body = await response.text();
    if (body.length > 1e6) throw new Error("Wikimedia response exceeded 1 MB");
    const data = JSON.parse(body);
    if (data.error && !["missingtitle", "invalidtitle"].includes(data.error.code)) {
      if (data.error.code === "maxlag" || data.error.code === "ratelimited") cooldown = Date.now() + 6e4;
      throw new Error(`Wikimedia ${data.error.code}`);
    }
    return { data, url, at: (/* @__PURE__ */ new Date()).toISOString() };
  });
  queue = operation.catch(() => {
  });
  return operation;
}
__name(getJSON, "getJSON");
async function article(title) {
  const r = await getJSON({ action: "parse", page: title, prop: "text|revid|displaytitle", section: "0", redirects: "1", disableeditsection: "1" });
  return profileFromParse(r.data, r.at, r.url);
}
__name(article, "article");
async function resolve(company) {
  const host = hostOf(company), key = normalize(company);
  const hint = aliases_default[key] || aliases_default[shortName(company)] || host && aliases_default[host];
  if (hint || !host) {
    const p = await article(hint || company);
    if (p && (!host || p.domain === host)) return p;
  }
  const search = host ? `"${host}"` : company;
  const r = await getJSON({ action: "query", list: "search", srsearch: search, srnamespace: "0", srlimit: "3", srprop: "" });
  const candidates = (r.data.query?.search || []).filter((p) => host || shortName(p.title) === shortName(company));
  for (const c of candidates) {
    const p = await article(c.title);
    if (p && (!host || p.domain === host)) return p;
  }
  return null;
}
__name(resolve, "resolve");
var service = {
  name: "Telegraph S2 Infobox Identity",
  intent: INTENT,
  endpoint: "/enrich?company=<company name or web domain>",
  source: "https://en.wikipedia.org",
  license: LICENSE,
  method: "Rendered Wikipedia infobox extraction, not Wikidata or another miner",
  limits: "Only unambiguously identified company pages with a parseable headcount and all five fields; periods are preserved and may lag issuer disclosures."
};
var worker_default = {
  async fetch(request, env, ctx) {
    const u = new URL(request.url);
    if (request.method !== "GET") return error("Use GET with company", "method_not_allowed", 405);
    let pathname;
    try {
      pathname = decodeURIComponent(u.pathname);
    } catch {
      return error("Invalid URL path encoding", "invalid_path", 400);
    }
    const literal = /^\/enrich\/\{company\}$/.test(pathname) || /^\{company\}$/.test(u.searchParams.get("company") || "");
    if (["/", "/health", "/enrich/{company}"].includes(u.pathname) || literal || u.pathname === "/enrich" && !u.search) {
      return Response.json(service, { headers: { "Cache-Control": "public, max-age=60" } });
    }
    if (u.pathname !== "/enrich") return error("Unknown path", "not_found", 404);
    const company = (u.searchParams.get("company") || "").trim();
    if (!company || new TextEncoder().encode(company).length > 256 || /[\x00-\x1f{}]/.test(company)) {
      return error("company must be a name or web domain, 1\u2013256 UTF-8 bytes", "invalid_company", 400);
    }
    const inputHost = hostOf(company);
    const key = normalize(aliases_default[normalize(company)] || aliases_default[shortName(company)] || inputHost && aliases_default[inputHost] || company);
    const cacheKey = new Request(`${u.origin}/__profile/v2?company=${encodeURIComponent(key)}`);
    try {
      let result = memory.get(key);
      if (result && Date.now() - Date.parse(result.as_of) >= TTL * 1e3) {
        memory.delete(key);
        result = null;
      }
      if (!result && globalThis.caches?.default) {
        const hit = await caches.default.match(cacheKey);
        if (hit) {
          const p = await hit.json();
          if (Date.now() - Date.parse(p.as_of) < TTL * 1e3) result = p;
        }
      }
      const cached = Boolean(result);
      if (result && inputHost && result.domain !== inputHost) {
        return error("The current infobox website does not match the requested domain", "domain_mismatch", 404);
      }
      if (!result) {
        if (!pending.has(key)) pending.set(key, resolve(company).finally(() => pending.delete(key)));
        result = await pending.get(key);
        if (!result) return error("No unambiguous company infobox with a dated or undated single headcount and all identity fields was found", "profile_unavailable", 404);
        if (memory.size >= 256) memory.delete(memory.keys().next().value);
        memory.set(key, result);
        if (globalThis.caches?.default && ctx?.waitUntil) {
          ctx.waitUntil(caches.default.put(cacheKey, Response.json(
            result,
            { headers: { "Cache-Control": `public, max-age=${TTL}` } }
          )).catch(() => {
          }));
        }
      }
      return Response.json(
        {
          ...result,
          cache_status: cached ? "hit" : "fresh",
          fetched_at: result.as_of,
          served_at: (/* @__PURE__ */ new Date()).toISOString()
        },
        { headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=60" } }
      );
    } catch (e) {
      return error(`Independent source unavailable: ${e.message}`, "upstream_unavailable", 503);
    }
  }
};
export {
  worker_default as default,
  employeeValue,
  hostOf,
  infoboxRows,
  profileFromParse
};
//# sourceMappingURL=worker.js.map
