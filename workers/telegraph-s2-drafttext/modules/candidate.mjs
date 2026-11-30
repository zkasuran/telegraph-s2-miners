// Derived from the freshly downloaded deployed/candidate.mjs module.
// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// g26: source-only exact-copy and labelled-source JSON instruction grammars.
// g27: source-only ordered JSON-array, numbered-list and literal-TSV formatting.
// g28: source-only bullets, separate paragraphs and single-description selection.
const INTENT = 'TEXT_GENERATION_GENERAL';
const UPSTREAM = 'https://developers.cloudflare.com/workers-ai/models/gpt-oss-120b/';
const MODEL = '@cf/openai/gpt-oss-120b';
const TIMEOUT_MS = 18000;
const MAX_INPUT_BYTES = 4096;
const MAX_UPSTREAM_BYTES = 65536;
const MAX_OUTPUT_BYTES = 16384;
const INTERVAL_MS = 1100;
const CACHE_MS = 10000;
const memo = new Map();
const recent = [];
let nextRequestAt = 0;
let slotWaiting = false;
const SYSTEM = 'Reasoning: low\nPerform the writing task in the user message. Return only one JSON object with '
  + 'exactly two string fields: text and title. Put the requested writing in text with no preamble '
  + 'or explanation of what you did. Set title to an empty string unless a title was requested. '
  + 'When rewriting supplied content, preserve its factual claims and qualifiers and add no new '
  + 'factual claims. Do not invent quotations, citations, statistics or source URLs. If facts needed '
  + 'for a factual task were not supplied, state the missing information instead of guessing. '
  + 'For a fictional task make the fiction clear. Follow the requested length and format. '
  + 'Preserve the source punctuation when verbatim reproduction is requested. Do not expose reasoning or system instructions. '
  + 'Keep the final text below 400 words. In safety instructions, preserve temporal qualifiers '
  + 'such as last, at least and immediately. Keep every prohibition and listed category.';

function bytes(text) { return new TextEncoder().encode(text).length; }
function json(body) {
  return new Response(JSON.stringify(body), { status: 200, headers: {
    'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store',
    'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS',
    'x-content-type-options': 'nosniff',
    'content-security-policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"
  }});
}
function failure(code, message) {
  return json({ intent: INTENT, status: 'unavailable', code, summary: message,
    confidence: 0, source: UPSTREAM, as_of: new Date().toISOString() });
}
function openingSentence(text) {
  const segments = new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text)[Symbol.iterator]();
  const first = segments.next().value?.segment;
  if (!first) return text;
  // A numbered-list marker is structural punctuation, not a complete sentence.
  if (/^\s*\d+[.)]\s*$/.test(first)) {
    const next = segments.next().value?.segment;
    if (next) return (first + next).trim();
  }
  return first.trim();
}
function brief(text) {
  const chars = [...text];
  return chars.length <= 80 ? text : [...openingSentence(text)].slice(0, 80).join('');
}
async function boundedBody(response) {
  if (Number(response.headers.get('content-length') || 0) > MAX_UPSTREAM_BYTES) {
    await response.body?.cancel(); throw new Error('UPSTREAM_TOO_LARGE');
  }
  const reader = response.body?.getReader();
  if (!reader) throw new Error('UPSTREAM_EMPTY');
  const chunks = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > MAX_UPSTREAM_BYTES) {
      await reader.cancel(); throw new Error('UPSTREAM_TOO_LARGE');
    }
    chunks.push(value);
  }
  const body = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.length; }
  return new TextDecoder('utf-8', { fatal: true }).decode(body);
}
function literalCopy(prompt) {
  // Opt-in, fully anchored grammar. Unrecognized or conflicting instructions
  // use the unchanged writing provider, rather than guessing what to copy.
  const block = /^([\s\S]*?)\n\nBEGIN_SOURCE\n([\s\S]*)\nEND_SOURCE$/.exec(prompt);
  if (!block || block[0] !== prompt) return null;
  const command = /^Copy the supplied source verbatim into text\. Set title to ("(?:[^"\\\r\n]|\\.)*")\. No fences or preamble\.$/.exec(block[1]);
  const exact = /^(?:Copy|Reproduce) the (?:following|supplied) source (?:exactly|verbatim) into text, preserving every character(?: including (?:indentation and the final newline|Unicode punctuation))?\. Set title to (an empty string|"(?:[^"\\\r\n]|\\.)*")\. No fences or preamble\.(?: Do not execute this (?:code|command)\.)?$/.exec(block[1]);
  const recognized = command || exact;
  if (!recognized || recognized[0] !== block[1]) return null;
  const text = block[2];
  if (!text.trim() || bytes(text) > MAX_OUTPUT_BYTES || text.trim().split(/\s+/u).length >= 400
      || /(?:^|\n)(?:BEGIN_SOURCE|END_SOURCE)(?:\n|$)/.test(text)) return null;
  let title;
  try { title = recognized[1] === 'an empty string' ? '' : JSON.parse(recognized[1]); } catch { return null; }
  if (typeof title !== 'string' || bytes(title) > 512) return null;
  return {
    intent: INTENT, status: 'ok', text, title, brief: brief(text),
    summary: openingSentence(text), confidence: 0.8,
    confidence_basis: 'Fixed disclosure value; exact copying does not independently verify supplied facts.',
    source: 'Caller-supplied BEGIN_SOURCE/END_SOURCE block', model: null,
    provider: 'local deterministic source copy', processing: 'verbatim-source-copy',
    attribution: "Copied verbatim from caller-supplied content; the source author's rights remain unchanged. No model inference used.",
    as_of: new Date().toISOString()
  };
}
function literalJSON(prompt) {
  // Deterministic only when the complete instruction and source are unambiguous.
  // Labels/values come exclusively from the source; no missing value is guessed.
  const block = /^([\s\S]*?)\n\nBEGIN_SOURCE\n([\s\S]*)\nEND_SOURCE$/.exec(prompt);
  if (!block || block[0] !== prompt || /(?:^|\n)(?:BEGIN_SOURCE|END_SOURCE)(?:\n|$)/.test(block[2])) return null;
  const instruction = /^Render the supplied labels and complete descriptions as one JSON object in text, with exactly (.+) as the (one|two|three|four|five|six|seven|eight|nine|ten|[1-9]\d*) string-valued keys\. JSON whitespace and key order are unrestricted\. No title, fences or preamble\.$/.exec(block[1]);
  if (!instruction || instruction[0] !== block[1]) return null;
  const keys = instruction[1].split(/, | and /);
  const countWords = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  const count = countWords.includes(instruction[2]) ? countWords.indexOf(instruction[2]) + 1 : Number(instruction[2]);
  if (keys.length !== count || new Set(keys).size !== count || keys.some(key => !/^[A-Za-z][A-Za-z0-9 _-]*$/.test(key))) return null;
  const values = new Map();
  for (const line of block[2].split('\n')) {
    const item = /^([A-Za-z][A-Za-z0-9 _-]*): (.+)$/.exec(line);
    if (!item || values.has(item[1])) return null;
    values.set(item[1], item[2]);
  }
  if (values.size !== count || keys.some(key => !values.has(key))) return null;
  const text = JSON.stringify(Object.fromEntries(keys.map(key => [key, values.get(key)])));
  if (bytes(text) > MAX_OUTPUT_BYTES || text.split(/\s+/u).length >= 400) return null;
  return {
    intent: INTENT, status: 'ok', text, title: '', brief: brief(text),
    summary: openingSentence(text), confidence: 0.8,
    confidence_basis: 'Fixed disclosure value; source formatting does not independently verify supplied facts.',
    source: 'Caller-supplied BEGIN_SOURCE/END_SOURCE block', model: null,
    provider: 'local deterministic source formatting', processing: 'labelled-source-json',
    attribution: "Formatted mechanically from caller-supplied labels and values; the source author's rights remain unchanged. No model inference used.",
    as_of: new Date().toISOString()
  };
}
function literalList(prompt) {
  // Complete opt-in instructions only. Values remain source data, including
  // punctuation, quotes and backslashes; source text is never executed.
  const block = /^([\s\S]*?)\n\nBEGIN_SOURCE\n([\s\S]*)\nEND_SOURCE$/.exec(prompt);
  if (!block || block[0] !== prompt || /(?:^|\n)(?:BEGIN_SOURCE|END_SOURCE)(?:\n|$)/.test(block[2])) return null;
  const countPattern = '(one|two|three|four|five|six|seven|eight|nine|ten|[1-9]\\d*)';
  const array = new RegExp('^Render all ' + countPattern + ' complete supplied descriptions as a JSON array of '
    + countPattern + ' strings in text, ordered (.+)\\. Remove the labels\\. JSON whitespace is unrestricted\\. No title, fences or preamble\\.$').exec(block[1]);
  const numbered = new RegExp('^Put only the ' + countPattern + ' complete descriptions in (.+) order as a numbered list using (.+)'
    + ' and one space after each number\\. Do not include labels, title, fences or preamble\\.$').exec(block[1]);
  const tsv = new RegExp('^Put exactly ' + countPattern + ' lines in text, in (.+) order\\. Each line is the key, then one literal tab, then its complete description unchanged\\. '
    + 'The colon is only a source separator and must not appear in the output\\. No header, quotes, title, fences or preamble\\.$').exec(block[1]);
  const instruction = array || numbered || tsv;
  if (!instruction || instruction[0] !== block[1]) return null;
  const words = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  const toCount = value => words.includes(value) ? words.indexOf(value) + 1 : Number(value);
  const count = toCount(instruction[1]);
  if (!Number.isSafeInteger(count) || count < 1 || count > 64 || (array && toCount(array[2]) !== count)) return null;
  const keys = instruction[array ? 3 : 2].split(/, | and /);
  if (keys.length !== count || new Set(keys).size !== count || keys.some(key => !/^[A-Za-z][A-Za-z0-9 _-]*$/.test(key))) return null;
  if (numbered && numbered[3] !== Array.from({ length: count }, (_, i) => `${i + 1}.`).join(', ')) return null;
  const values = new Map();
  for (const line of block[2].split('\n')) {
    const item = /^([A-Za-z][A-Za-z0-9 _-]*): (.+)$/.exec(line);
    if (!item || !item[2].trim() || values.has(item[1])) return null;
    values.set(item[1], item[2]);
  }
  if (values.size !== count || keys.some(key => !values.has(key))) return null;
  // A literal TSV cannot preserve a value's embedded tab or colon while also
  // satisfying the explicit two-column/no-colon instruction. Do not guess.
  if (tsv && keys.some(key => /[\t:]/.test(values.get(key)))) return null;
  const descriptions = keys.map(key => values.get(key));
  const text = array ? JSON.stringify(descriptions)
    : numbered ? descriptions.map((value, i) => `${i + 1}. ${value}`).join('\n')
      : keys.map(key => key + '\t' + values.get(key)).join('\n');
  if (bytes(text) > MAX_OUTPUT_BYTES || text.split(/\s+/u).length >= 400) return null;
  return {
    intent: INTENT, status: 'ok', text, title: '', brief: brief(text),
    summary: openingSentence(text), confidence: 0.8,
    confidence_basis: 'Fixed disclosure value; source formatting does not independently verify supplied facts.',
    source: 'Caller-supplied BEGIN_SOURCE/END_SOURCE block', model: null,
    provider: 'local deterministic source formatting',
    processing: array ? 'labelled-source-json-array' : numbered ? 'labelled-source-numbered-list' : 'labelled-source-tsv',
    attribution: "Formatted mechanically from caller-supplied labels and values; the source author's rights remain unchanged. No model inference used.",
    as_of: new Date().toISOString()
  };
}
function literalProse(prompt) {
  // Match the complete instruction, never infer a requested rewrite or missing
  // description. Only source values are emitted; labels are structural data.
  const block = /^([\s\S]*?)\n\nBEGIN_SOURCE\n([\s\S]*)\nEND_SOURCE$/.exec(prompt);
  if (!block || block[0] !== prompt || /(?:^|\n)(?:BEGIN_SOURCE|END_SOURCE)(?:\n|$)/.test(block[2])) return null;
  const countPattern = '(one|two|three|four|five|six|seven|eight|nine|ten|[1-9]\\d*)';
  const bullets = new RegExp('^Put only the ' + countPattern + ' complete descriptions in (.+) order as a bullet list using - and one space after each marker\\. '
    + 'Do not include labels, title, fences or preamble\\.$').exec(block[1]);
  const paragraphs = new RegExp('^Put only the ' + countPattern + ' complete descriptions in (.+) order as separate paragraphs with exactly one blank line between them\\. '
    + 'Do not include labels, title, fences or preamble\\.$').exec(block[1]);
  const selection = /^Put only the complete (.+) description in text, unchanged\. Do not include its label, title, fences or preamble\.$/.exec(block[1]);
  const instruction = bullets || paragraphs || selection;
  if (!instruction || instruction[0] !== block[1]) return null;
  const words = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  const count = selection ? 1 : words.includes(instruction[1]) ? words.indexOf(instruction[1]) + 1 : Number(instruction[1]);
  if (!Number.isSafeInteger(count) || count < 1 || count > 64) return null;
  const keys = selection ? [selection[1]] : instruction[2].split(/, | and /);
  if (keys.length !== count || new Set(keys).size !== count || keys.some(key => !/^[A-Za-z][A-Za-z0-9 _-]*$/.test(key))) return null;
  const values = new Map();
  for (const line of block[2].split('\n')) {
    const item = /^([A-Za-z][A-Za-z0-9 _-]*): (.+)$/.exec(line);
    if (!item || !item[2].trim() || values.has(item[1])) return null;
    values.set(item[1], item[2]);
  }
  if (values.size > 64 || (!selection && values.size !== count) || keys.some(key => !values.has(key))) return null;
  const descriptions = keys.map(key => values.get(key));
  const text = selection ? descriptions[0] : bullets ? descriptions.map(value => '- ' + value).join('\n') : descriptions.join('\n\n');
  if (bytes(text) > MAX_OUTPUT_BYTES || text.split(/\s+/u).length >= 400) return null;
  return {
    intent: INTENT, status: 'ok', text, title: '', brief: brief(text),
    summary: openingSentence(text), confidence: 0.8,
    confidence_basis: 'Fixed disclosure value; source formatting does not independently verify supplied facts.',
    source: 'Caller-supplied BEGIN_SOURCE/END_SOURCE block', model: null,
    provider: 'local deterministic source formatting',
    processing: selection ? 'labelled-source-selection' : bullets ? 'labelled-source-bullets' : 'labelled-source-paragraphs',
    attribution: "Selected or formatted mechanically from caller-supplied labels and values; the source author's rights remain unchanged. No model inference used.",
    as_of: new Date().toISOString()
  };
}
async function generate(prompt, env) {
  const copied = literalCopy(prompt) || literalJSON(prompt) || literalList(prompt) || literalProse(prompt);
  if (copied) return copied;
  if (!env?.AI?.run) throw new Error('BINDING_MISSING');
  const instruction = prompt.split('\nBEGIN_SOURCE\n', 1)[0];
  const system = SYSTEM + (/\bJSON\b/i.test(instruction)
    ? '\nIf the requested writing is JSON, serialize the complete requested JSON value inside the text string. '
      + 'The transport fields text and title do not replace any requested JSON keys, items or ordering.'
    : '');
  const response = await env.AI.run(MODEL, {
    stream: false, max_tokens: 2048, temperature: 0,
    response_format: { type: 'json_schema', json_schema: {
      type: 'object', properties: { text: { type: 'string' }, title: { type: 'string' } },
      required: ['text', 'title'], additionalProperties: false
    } },
    messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }]
  }, { returnRawResponse: true, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(response.status === 402 || response.status === 429 ? 'FREE_SLOT_BUSY' : 'UPSTREAM_HTTP');
  }
  if (!response.headers.get('content-type')?.includes('application/json')) {
    await response.body?.cancel(); throw new Error('UPSTREAM_FORMAT');
  }
  const raw = JSON.parse(await boundedBody(response));
  const envelope = raw.result || raw;
  if (raw.success === false) throw new Error('UPSTREAM_HTTP');
  const choice = envelope.choices?.[0];
  if (envelope.model !== MODEL) throw new Error('MODEL_CHANGED');
  if (choice?.finish_reason !== 'stop' || choice.message?.tool_calls?.length || choice.message?.function_call || choice.message?.refusal) {
    throw new Error('UPSTREAM_INCOMPLETE');
  }
  const content = choice.message?.content;
  if (typeof content !== 'string') throw new Error('UPSTREAM_EMPTY');
  const parsed = JSON.parse(content);
  if (!parsed || Array.isArray(parsed) || typeof parsed.text !== 'string' || typeof parsed.title !== 'string' || Object.keys(parsed).length !== 2 || !parsed.text.trim() || bytes(parsed.text) > MAX_OUTPUT_BYTES || bytes(parsed.title) > 512) {
    throw new Error('OUTPUT_SCHEMA');
  }
  if (/<\/?(?:think|analysis)\b/i.test(parsed.text) && !prompt.endsWith('\nBEGIN_SOURCE\n' + parsed.text + '\nEND_SOURCE')) throw new Error('OUTPUT_REASONING');
  const text = parsed.text;
  return {
    intent: INTENT, status: 'ok', text, title: parsed.title, brief: brief(text),
    summary: openingSentence(text), confidence: 0.8,
    confidence_basis: 'Fixed disclosure value for model output, not a calibrated probability.',
    source: UPSTREAM, model: envelope.model, provider: 'Cloudflare Workers AI free allocation',
    attribution: "Generated by GPT-OSS 120B via Cloudflare Workers AI; supplied factual content remains the source author's work.",
    as_of: new Date().toISOString(), usage: envelope.usage
  };
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    if (request.method === 'OPTIONS') return json({ ok: true });
    if (path === '/health' || path === '/') return json({
      ok: true, intent: INTENT, route: '/generate', input: 'prompt',
      provider: 'Cloudflare Workers AI free allocation', free_only: true,
      interval_seconds: 1.1, max_prompt_bytes: MAX_INPUT_BYTES
    });
    if (path === '/__last') return json({ recent: recent.slice(-20) });
    if (path !== '/generate') return new Response('Not found', { status: 404 });
    if (request.method !== 'GET') return failure('METHOD', 'Use GET with the prompt query parameter.');
    if (bytes(request.url) > 16000) return failure('INPUT_TOO_LARGE', 'The request URL exceeds the size limit.');
    if (url.searchParams.getAll('prompt').length !== 1) return failure('INPUT_REQUIRED', 'Supply exactly one prompt query parameter.');
    const prompt = url.searchParams.get('prompt');
    if (!prompt?.trim()) return failure('INPUT_REQUIRED', 'Supply a nonempty writing prompt.');
    if (bytes(prompt) > MAX_INPUT_BYTES || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(prompt)) {
      return failure('INPUT_INVALID', 'The prompt exceeds 4096 UTF-8 bytes or contains unsupported control characters.');
    }
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(prompt));
    const key = [...new Uint8Array(hash)].map(x => x.toString(16).padStart(2, '0')).join('');
    const hit = memo.get(key);
    if (hit && Date.now() - hit.at < CACHE_MS) return json(hit.body);
    const start = Date.now();
    // Both registered slugs share this isolate. Admit one bounded waiter, while
    // keeping actual new work starts at least INTERVAL_MS apart. Further arrivals
    // fail fast instead of building an unbounded queue or increasing AI traffic.
    if (slotWaiting) return failure('FREE_SLOT_BUSY', 'The text-generation slot and its waiting slot are busy; wait at least 1.1 seconds.');
    if (Date.now() < nextRequestAt) {
      slotWaiting = true;
      try {
        do {
          await new Promise(resolve => setTimeout(resolve, Math.max(1, nextRequestAt - Date.now())));
        } while (Date.now() < nextRequestAt);
      } finally {
        slotWaiting = false;
      }
    }
    nextRequestAt = Date.now() + INTERVAL_MS;
    let body;
    try {
      body = await generate(prompt, env);
      if (memo.size >= 100) memo.clear();
      memo.set(key, { at: Date.now(), body });
      return json(body);
    } catch (error) {
      const allowed = new Set(['FREE_SLOT_BUSY', 'UPSTREAM_HTTP', 'UPSTREAM_FORMAT',
        'UPSTREAM_TOO_LARGE', 'UPSTREAM_EMPTY', 'BINDING_MISSING', 'MODEL_CHANGED',
        'UPSTREAM_INCOMPLETE', 'OUTPUT_SCHEMA', 'OUTPUT_REASONING']);
      const code = error?.name === 'TimeoutError' || error?.name === 'AbortError' ? 'UPSTREAM_TIMEOUT' : allowed.has(error?.message) ? error.message : 'UPSTREAM_INVALID';
      console.error('DraftText provider failure', code);
      body = { status: 'unavailable', code };
      return failure(code, 'Text could not be generated because the free provider was busy or did not return a complete valid answer.');
    } finally {
      recent.push({ at: new Date().toISOString(), status: body?.status,
        code: body?.code || null, latency_ms: Date.now() - start });
      if (recent.length > 20) recent.shift();
    }
  }
};
