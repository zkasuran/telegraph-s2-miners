// Dated FOMC decision sentences retrieved from the cited official Board release.
// Board prose is public domain; cite the Board (federalreserve.gov/disclaimer.htm).
const UA = 'TelegraphS2-zkasuran-QA-g28/1.0 (dated FOMC source QA; cached retrieval)';
const TTL = 1800000;
const MAX_BYTES = 600000;
const questionKeys = ['question', 'text', 'query', 'q', 'input', 'content', 'body', 'message', 'prompt'];
const normalize = s => s.normalize('NFC').replace(/\s+/gu, ' ').trim().toLowerCase();
const error = (status, code) => ({status, body: {intent: 'QUESTION_ANSWERING_GENERAL',
  error: code, detail: 'The cited dated FOMC decision could not be established from its official release.',
  answer: null, generated: false, verdict: 'not_established'}});

export function parseFomcQuestion(params) {
  // Caller context remains the only source when supplied, via the existing route.
  if (['context', 'passage', 'document'].some(k => params.getAll(k).some(v => v.trim()))) return null;
  const values = questionKeys.flatMap(k => params.getAll(k)).filter(v => v.trim());
  const pattern = /^according to (https:\/\/www\.federalreserve\.gov\/newsevents\/pressreleases\/monetary(\d{8})a\.htm),?\s+what (?:was the target range for the federal funds rate|target range for the federal funds rate did the committee decide on)\??$/iu;
  const matches = values.map(v => pattern.exec(v.trim()));
  if (!matches.some(Boolean)) return null;
  if (values.some(v => v.length > 8000 || normalize(v) !== normalize(values[0]))) return {invalid: true};
  const match = matches[0];
  if (!match) return {invalid: true};
  const date = match[2].slice(0, 4) + '-' + match[2].slice(4, 6) + '-' + match[2].slice(6);
  const stamp = Date.parse(date + 'T00:00:00Z');
  if (!Number.isFinite(stamp) || new Date(stamp).toISOString().slice(0, 10) !== date) return {invalid: true};
  // Reconstruct canonical host/path from digits; user bytes never control host.
  return {date, url: 'https://www.federalreserve.gov/newsevents/pressreleases/monetary' + match[2] + 'a.htm'};
}

function visible(html) {
  const entities = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
    ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”',
    frac14: '¼', frac12: '½', frac34: '¾'};
  const text = html.replace(/<[^>]*>/gu, '').replace(/&(#x[\da-f]+|#\d+|[a-z]+);/giu, (all, name) => {
    if (name[0] !== '#') {
      if (!(name.toLowerCase() in entities)) throw new Error('unsupported_html_entity');
      return entities[name.toLowerCase()];
    }
    const cp = name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : Number(name.slice(1));
    if (!Number.isInteger(cp) || cp <= 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff))
      throw new Error('invalid_html_entity');
    return String.fromCodePoint(cp);
  });
  return text.replace(/\s+/gu, ' ').trim();
}

export function extractFomcDecision(html, parsed) {
  // Require a published article, its date, and exactly one adopted decision.
  const start = /<div\b[^>]*\bid=["']article["'][^>]*>/iu.exec(html);
  if (!start) throw new Error('missing_release_article');
  const article = html.slice(start.index).split(/<footer\b/iu)[0];
  const dated = /<p\b[^>]*class=["'][^"']*\barticle__time\b[^"']*["'][^>]*>([\s\S]*?)<\/p>/iu.exec(article);
  if (!dated || new Date(visible(dated[1]) + ' UTC').toISOString().slice(0, 10) !== parsed.date)
    throw new Error('release_date_mismatch');
  if (!/<h3\b[^>]*>[\s\S]*?Federal Reserve issues FOMC statement[\s\S]*?<\/h3>/iu.test(article))
    throw new Error('wrong_release_type');
  const found = [...article.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/giu)]
    .map(m => ({paragraph: visible(m[1]), htmlStart: start.index + m.index,
      htmlEnd: start.index + m.index + m[0].length}))
    .filter(p => /\bthe Committee decided to (?:lower|raise|maintain) the target range for the federal funds rate\b/u.test(p.paragraph));
  if (found.length !== 1) throw new Error('ambiguous_or_missing_adopted_decision');
  const p = found[0];
  const first = /(?:^|[.?!]\s+)([^.?!]*\bthe Committee decided to (?:lower|raise|maintain) the target range for the federal funds rate[^.?!]*\bpercent\.)/u.exec(p.paragraph);
  if (!first) throw new Error('unsupported_decision_sentence');
  return {answer: first[1], paragraph: p.paragraph,
    source_span: {start_utf16: p.htmlStart, end_utf16: p.htmlEnd, scope: 'HTML paragraph containing the quoted sentence'}};
}

const digest = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
  b => b.toString(16).padStart(2, '0')).join('');
export function createFomcSource({fetcher = fetch, clock = Date.now, edgeCache = globalThis.caches?.default,
  sleep = ms => new Promise(resolve => setTimeout(resolve, ms))} = {}) {
  const memory = new Map(), pending = new Map();
  let queue = Promise.resolve(), nextStart = 0, cooldown = 0;
  const fresh = item => item && clock() >= item.at && clock() - item.at < TTL;
  async function decode(bytes, parsed, at, mode) {
    if (bytes.byteLength > MAX_BYTES) throw new Error('source_too_large');
    const html = new TextDecoder('utf-8', {fatal: true}).decode(bytes);
    const decision = extractFomcDecision(html, parsed);
    return {...decision, at, mode, receipt: {url: parsed.url, fetched_at: new Date(at).toISOString(),
      sha256: await digest(bytes), release_date: parsed.date}};
  }
  return {clock, async get(parsed) {
    const cached = memory.get(parsed.url);
    if (fresh(cached)) return {...cached, mode: 'isolate_cache'};
    if (pending.has(parsed.url)) return pending.get(parsed.url);
    const task = (async () => {
      if (edgeCache) {
        try {
          const hit = await edgeCache.match(parsed.url);
          const at = Number(hit?.headers.get('x-qa-source-fetched-ms'));
          if (hit?.ok && fresh({at})) {
            const item = await decode(await hit.arrayBuffer(), parsed, at, 'edge_cache');
            memory.set(parsed.url, item); return item;
          }
        } catch (_) { /* Cache failure cannot supply an invented answer. */ }
      }
      if (clock() < cooldown) throw new Error('source_cooldown');
      // Serialize cold requests within an isolate; no burst/retry to the source.
      const job = queue.then(async () => {
        if (clock() < cooldown) throw new Error('source_cooldown');
        const wait = nextStart - clock();
        if (wait > 0) await sleep(wait);
        nextStart = clock() + 1000;
        // Workers implements manual/follow, not the browser's redirect:error.
        // Manual plus the non-2xx gate below forbids following a redirect.
        const response = await fetcher(parsed.url, {redirect: 'manual',
          headers: {'User-Agent': UA, Accept: 'text/html'}, signal: AbortSignal.timeout(8000)});
        if (response.status === 429 || response.status === 503) {
          const header = response.headers.get('retry-after') || '';
          const delay = /^\d+$/.test(header) ? Number(header) * 1000 : Date.parse(header) - clock();
          cooldown = clock() + Math.max(60000, Number.isFinite(delay) ? delay : 0);
        }
        if (!response.ok) throw new Error('source_http_' + response.status);
        if (!/text\/html/iu.test(response.headers.get('content-type') || '') ||
            Number(response.headers.get('content-length')) > MAX_BYTES) throw new Error('invalid_source_type_or_size');
        // Bound streamed bodies as well as a declared Content-Length.
        const reader = response.body.getReader(), chunks = [];
        let size = 0;
        while (true) {
          const {done, value} = await reader.read();
          if (done) break;
          size += value.length;
          if (size > MAX_BYTES) { await reader.cancel(); throw new Error('source_too_large'); }
          chunks.push(value);
        }
        const bytes = new Uint8Array(size); let offset = 0;
        for (const part of chunks) { bytes.set(part, offset); offset += part.length; }
        const item = await decode(bytes, parsed, clock(), 'network');
        memory.set(parsed.url, item);
        while (memory.size > 64) memory.delete(memory.keys().next().value);
        if (edgeCache) {
          try {
            // Cloudflare Cache API only. This is not Workers KV.
            await edgeCache.put(parsed.url, new Response(bytes, {headers: {'content-type': 'text/html; charset=utf-8',
              'cache-control': 'public, max-age=1800', 'x-qa-source-fetched-ms': String(item.at)}}));
          } catch (_) { /* Validated live answers do not require a cache write. */ }
        }
        return item;
      });
      queue = job.catch(() => {});
      return job;
    })();
    pending.set(parsed.url, task);
    try { return await task; } finally { pending.delete(parsed.url); }
  }};
}

const client = createFomcSource();
export async function fomcQaRequest(params, api = client) {
  const parsed = parseFomcQuestion(params);
  if (!parsed) return null;
  if (parsed.invalid) return error(400, 'invalid_dated_source_question');
  if (Date.parse(parsed.date + 'T00:00:00Z') > api.clock()) return error(422, 'future_release_not_established');
  try {
    const source = await api.get(parsed);
    return {status: 200, body: {intent: 'QUESTION_ANSWERING_GENERAL', answer: source.answer,
      summary: source.answer + '\n\nSource: ' + parsed.url + '\nRelease date: ' + parsed.date +
        '\nAttribution: Board of Governors of the Federal Reserve System (public-domain release).',
      method: 'dated_primary_release_decision_sentence', generated: false,
      model: 'none (official FOMC source retrieval)', source: parsed.url, source_receipt: source.receipt,
      release_date: parsed.date, source_mode: source.mode, source_cache_max_age_seconds: TTL / 1000,
      source_live_at_request: source.mode === 'network', independently_verified: false,
      attribution: 'Board of Governors of the Federal Reserve System', license_url: 'https://www.federalreserve.gov/disclaimer.htm',
      text_transform: 'Decode UTF-8 and HTML entities, remove inline tags, collapse whitespace, quote the complete adopted-decision sentence without factual rewriting.',
      citations: [{url: parsed.url, release_date: parsed.date, quote: source.answer, sha256: source.receipt.sha256}],
      evidence: [{paragraph: source.paragraph, source_span: source.source_span}],
      source_scope: 'The decision stated in the dated cited release; not the current rate or later implementation.',
      as_of: new Date(api.clock()).toISOString()}};
  } catch (failure) { return error(503, String(failure.message || failure)); }
}
