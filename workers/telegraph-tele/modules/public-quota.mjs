// Original public-quota adapter. Values only come from the fetched publisher.
// GitHub docs CC-BY 4.0: REST resources/reset and GraphQL point semantics.
const INTENT = "CLOUD_RESOURCE_USAGE_GENERAL";
const SOURCE = "https://api.github.com/rate_limit";
const UA = "Telewire-Cloud/7.0 (Telegraph Season II; github.com/zkasuran; bounded public quota)";
const KEYS = ["question", "query", "q", "text", "input", "content"];
const DATA = ["data", "metrics", "readings"];
const BUCKETS = ["core", "search", "code_search", "integration_manifest", "graphql",
  "dependency_snapshots", "code_scanning_upload", "actions_runner_registration"];
const object = x => x !== null && typeof x === "object" && !Array.isArray(x);
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const missing = reason => ({intent: INTENT, ok: false, error: "invalid_or_unavailable_reading",
  verdict: "Insufficient information", summary: `Insufficient information. ${reason}`,
  source: "No verified usage value available", model_used: false, as_of: new Date().toISOString()});

function questionOnly(q) {
  let question = "";
  const set = v => {
    if (typeof v !== "string") throw new Error("The question must be a string.");
    v = v.trim();
    if (question && v && question !== v) throw new Error("Conflicting question aliases.");
    question ||= v;
  };
  for (const key of [...KEYS, ...DATA]) {
    if (new Set(q.getAll(key).map(v => v.trim())).size > 1) throw new Error("Conflicting repeated parameters.");
    const value = q.get(key)?.trim();
    if (!value) continue;
    if (/^[{[]/.test(value)) {
      const parsed = JSON.parse(value), payload = parsed.params ?? parsed;
      if (!object(payload) || Object.keys(payload).some(k => ![...KEYS, "intent"].includes(k))) return null;
      for (const alias of KEYS) if (payload[alias] !== undefined) set(payload[alias]);
    } else {
      if (!KEYS.includes(key)) return null;
      set(value);
    }
  }
  return question;
}

function select(question) {
  const normalized = question.replace(/\bcode[ -]search\b/gi, "code_search");
  const selectors = [...normalized.matchAll(/\b(?:for\s+)?resource\s+"([^"\n]+)"/gi)].map(m => m[1]);
  if (selectors.some(s => !BUCKETS.includes(s))) throw new Error("Unknown GitHub quota resource; no core substitution is made.");
  const names = [...normalized.matchAll(new RegExp(`\\b(${BUCKETS.join("|")})\\b`, "gi"))].map(m => m[1].toLowerCase());
  const unique = [...new Set([...names, ...selectors])];
  if (unique.length > 1) throw new Error("Select exactly one GitHub quota resource.");
  if (/\bresource\b/i.test(normalized) && !selectors.length && !unique.length) throw new Error("Name one known GitHub quota resource.");
  return unique[0] || "core";
}

function operation(question) {
  // Scope text (including 'rate limit') is not itself a requested rate figure.
  const clause = question.split(/\bfor\b/i)[0].toLowerCase();
  const found = [];
  let rest = clause;
  const take = (pattern, name) => {
    if (pattern.test(rest)) { found.push(name); rest = rest.replace(pattern, " "); }
  };
  take(/remaining[ _-]*(?:percent|percentage)|(?:percent|percentage)\s+(?:of\s+)?(?:quota\s+)?remaining/gi, "remaining_percent");
  take(/utili[sz]ation|usage[ _-]*(?:percent|percentage)|(?:percent|percentage)\s+(?:of\s+)?(?:quota\s+)?(?:used|consumed)/gi, "utilization");
  take(/\breset\b/gi, "reset");
  take(/\b(?:remaining|available|headroom|unused|left)\b/gi, "remaining");
  take(/\b(?:capacity|limit)\b/gi, "capacity");
  take(/\b(?:used|consumed)\b/gi, "used");
  const unique = [...new Set(found)];
  if (unique.length > 1) throw new Error("Request exactly one quota figure; multiple operations are ambiguous.");
  if (!unique.length && /\b(?:report|show|calculate|compute|what is|how many|when)\b/i.test(clause)) throw new Error("Name one supported quota figure: used, remaining, capacity, utilization, remaining percent or reset.");
  return unique[0] || "utilization";
}

function valid(row) {
  return object(row) && [row.limit, row.used, row.remaining, row.reset].every(v => Number.isSafeInteger(v) && v >= 0) &&
    row.used + row.remaining === row.limit && row.reset > 0 && Number.isFinite(new Date(row.reset * 1000).getTime());
}

// One queue/cache per explicit fetcher; source replay tests do not affect runtime.
const states = new WeakMap();
function state(fetcher) {
  if (!states.has(fetcher)) states.set(fetcher, {promise: null, at: 0, queue: Promise.resolve(), last: 0, blockedUntil: 0});
  return states.get(fetcher);
}

async function publicJSON(fetcher) {
  const s = state(fetcher);
  if (Date.now() < s.blockedUntil) throw new Error("Publisher rate limit is active; wait until the allowed retry time.");
  if (s.promise && Date.now() - s.at < 30000) return s.promise;
  s.at = Date.now();
  s.promise = s.queue.catch(() => {}).then(async () => {
    await wait(Math.max(0, 600 - (Date.now() - s.last)));
    for (let attempt = 0; attempt < 3; attempt++) {
      s.last = Date.now();
      let response;
      try {
        response = await fetcher(SOURCE, {headers: {"User-Agent": UA, Accept: "application/json"}, signal: AbortSignal.timeout(5000)});
      } catch {
        if (attempt === 2) throw new Error("The public quota source could not be reached.");
        await wait(1000 * 2 ** attempt); continue;
      }
      if ([403, 429].includes(response.status)) {
        const retry = response.headers.get("Retry-After"), reset = response.headers.get("x-ratelimit-reset");
        const seconds = retry !== null && /^\d+$/.test(retry) ? Number(retry) : 0;
        const date = retry !== null && !/^\d+$/.test(retry) ? Date.parse(retry) : 0;
        s.blockedUntil = Math.max(Date.now() + 60000, Date.now() + seconds * 1000,
          Number.isFinite(date) ? date : 0,
          response.headers.get("x-ratelimit-remaining") === "0" && /^\d+$/.test(reset || "") ? Number(reset) * 1000 : 0);
        await response.body?.cancel();
        throw new Error(`Publisher returned HTTP ${response.status}; no immediate retry while rate limited.`);
      }
      if ([500, 502, 503, 504].includes(response.status) && attempt < 2) {
        await response.body?.cancel(); await wait(1000 * 2 ** attempt); continue;
      }
      if (!response.ok) throw new Error(`Publisher returned HTTP ${response.status}.`);
      const text = await response.text();
      if (text.length > 500000) throw new Error("Publisher response exceeds the size limit.");
      const body = JSON.parse(text);
      if (!object(body.resources)) throw new Error("Publisher response lacks resource counters.");
      const headers = Object.fromEntries(["x-ratelimit-resource", "x-ratelimit-limit", "x-ratelimit-used", "x-ratelimit-remaining", "x-ratelimit-reset", "date", "age"].map(k => [k, response.headers.get(k)]).filter(([,v]) => v !== null));
      return {body, headers, retrieved_at: new Date().toISOString()};
    }
  });
  s.queue = s.promise.then(() => {}, () => {});
  try {return await s.promise;} catch (err) {s.promise = null; throw err;}
}

export async function publicQuota(q, fetcher = fetch) {
  if ([...q.values()].some(v => v.length > 8000)) return null;
  let question;
  try { question = questionOnly(q); } catch { return null; } // Existing engine handles envelope errors.
  if (!question || !/\bgithub\b/i.test(question) || !/\b(?:public|unauthenticated)\b/i.test(question) ||
      !/\b(?:quota|rate[ -]limit|api usage)\b/i.test(question)) return null;
  if (/\b(?:my|our|private|authenticated)\b/i.test(question)) return null;
  try {
    if (/\b(?:cpu|memory|storage|billing|cost|instance)\b/i.test(question)) throw new Error("Public API quota is not private cloud consumption telemetry.");
    const bucket = select(question), op = operation(question);
    const source = await publicJSON(fetcher);
    const reported = source.body.resources[bucket];
    if (!reported) throw new Error("The publisher did not supply the selected quota resource; no core substitution is made.");
    if (!valid(reported)) throw new Error("Publisher quota counters or reset are inconsistent.");
    let row = {...reported};
    const headerResource = source.headers["x-ratelimit-resource"];
    let authority = "response_body", agree = null;
    if (headerResource === bucket) {
      const fields = ["limit", "used", "remaining", "reset"];
      if (!fields.every(k => /^\d+$/.test(source.headers["x-ratelimit-" + k] || ""))) throw new Error("Publisher enforcement headers are incomplete.");
      const counters = Object.fromEntries(fields.map(k => [k, Number(source.headers["x-ratelimit-" + k])]));
      if (!valid(counters)) throw new Error("Publisher enforcement headers are inconsistent.");
      agree = fields.every(k => row[k] === counters[k]);
      row = counters; authority = "response_headers";
    }
    if (["utilization", "remaining_percent"].includes(op) && row.limit === 0) throw new Error("Zero quota capacity does not define a percentage; counters and reset can still be reported.");
    const value = op === "reset" ? row.reset : op === "used" ? row.used : op === "remaining" ? row.remaining :
      op === "capacity" ? row.limit : (op === "utilization" ? row.used : row.remaining) / row.limit * 100;
    const unit = op === "reset" ? "Unix seconds" : ["utilization", "remaining_percent"].includes(op) ? "%" : bucket === "graphql" ? "points" : "requests";
    const reset_at = new Date(row.reset * 1000).toISOString();
    return {intent: INTENT, ok: true, value, unit, operation: op, resource: `GitHub unauthenticated ${bucket} API quota`,
      formula: op === "utilization" ? "used / limit × 100" : op === "remaining_percent" ? "remaining / limit × 100" : `reported ${op === "capacity" ? "limit" : op}`,
      raw_counters: row, reported_body_counters: reported, counter_authority: authority, body_header_agreement: agree,
      source_response: source.body, source_headers: source.headers, reset_at,
      source: "GitHub public REST API", source_url: SOURCE, retrieved_at: source.retrieved_at,
      verification: "publisher_reported_origin_ip_scoped", model_used: false, as_of: new Date().toISOString(),
      summary: `${value} ${unit}. ${op === "reset" ? `Quota window resets at ${reset_at}. ` : ""}GitHub unauthenticated ${bucket} quota snapshot for this worker's outbound origin, fetched at ${source.retrieved_at}; not your private account usage.`,
      attribution: "GitHub REST/GraphQL documentation, CC-BY 4.0 (https://creativecommons.org/licenses/by/4.0/); counters selected under GitHub API Terms §H."};
  } catch (err) {return missing(err.message);}
}
