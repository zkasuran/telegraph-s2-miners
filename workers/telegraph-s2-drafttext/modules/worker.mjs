// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// g29: literal source table/CSV formatting. candidate.mjs is the archived,
// byte-identical deployed module. Its handler owns rate limiting and caching.
import baseline from './candidate.mjs';

const bytes = value => new TextEncoder().encode(value).length;

export function sourceTable(prompt) {
  const block = /^([\s\S]*?)\n\nBEGIN_SOURCE\n([\s\S]*)\nEND_SOURCE$/.exec(prompt);
  if (!block || block[0] !== prompt || /(?:^|\n)(?:BEGIN_SOURCE|END_SOURCE)(?:\n|$)/.test(block[2])) return null;
  const csv = /^Format the supplied labels and complete values as CSV in text, ordered (\[[^\r\n]*\])\. Use columns (\[[^\r\n]*\])\. Include one header row\. Use RFC 4180 quoting, CRLF row separators, and no final newline\. No title, fences or preamble\.$/.exec(block[1]);
  const markdown = /^Format the supplied labels and complete values as a Markdown table in text, ordered (\[[^\r\n]*\])\. Use columns (\[[^\r\n]*\])\. Escape pipes and backslashes in cells\. No title, fences or preamble\.$/.exec(block[1]);
  const instruction = csv || markdown;
  if (!instruction || instruction[0] !== block[1]) return null;
  let keys, headers;
  try { keys = JSON.parse(instruction[1]); headers = JSON.parse(instruction[2]); } catch { return null; }
  if (!Array.isArray(keys) || keys.length < 1 || keys.length > 64 || new Set(keys).size !== keys.length
      || keys.some(key => typeof key !== 'string' || !key || key !== key.trim() || /[:\r\n\t]/.test(key))) return null;
  if (!Array.isArray(headers) || headers.length !== 2 || headers.some(header =>
    typeof header !== 'string' || !header.trim() || header !== header.trim() || bytes(header) > 512 || /[\r\n\t]/.test(header))) return null;
  const values = new Map();
  for (const line of block[2].split('\n')) {
    const at = line.indexOf(': ');
    if (at <= 0) return null;
    const key = line.slice(0, at), value = line.slice(at + 2);
    if (!keys.includes(key) || values.has(key) || !value.trim() || /[\r\t]/.test(value)) return null;
    values.set(key, value);
  }
  if (values.size !== keys.length) return null;
  const rows = [headers, ...keys.map(key => [key, values.get(key)])];
  let text;
  if (csv) {
    const quote = value => /[",\r\n]/.test(value) ? '"' + value.replace(/"/g, '""') + '"' : value;
    text = rows.map(row => row.map(quote).join(',')).join('\r\n');
  } else {
    const escape = value => value.replace(/\\/g, '\\\\').replace(/\|/g, '\\|');
    const row = cells => '| ' + cells.map(escape).join(' | ') + ' |';
    text = [row(headers), '| --- | --- |', ...rows.slice(1).map(row)].join('\n');
  }
  if (bytes(text) > 16384 || text.split(/\s+/u).length >= 400) return null;
  const copyPrompt = 'Copy the supplied source verbatim into text. Set title to "". No fences or preamble.\n\nBEGIN_SOURCE\n' + text + '\nEND_SOURCE';
  // Use the existing handler for exact copying, the 1.1-second rate limit,
  // bounded memoization, canonical brief and unavailable/error responses.
  if (bytes(copyPrompt) > 4096) return null;
  return { text, copyPrompt, processing: csv ? 'labelled-source-csv' : 'labelled-source-markdown-table' };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const prompt = url.searchParams.get('prompt');
    const eligible = request.method === 'GET' && path === '/generate' && bytes(request.url) <= 16000
      && url.searchParams.getAll('prompt').length === 1 && prompt?.trim() && bytes(prompt) <= 4096
      && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(prompt);
    const formatted = eligible ? sourceTable(prompt) : null;
    if (!formatted) return baseline.fetch(request, env);
    const rewritten = new URL(url);
    rewritten.searchParams.set('prompt', formatted.copyPrompt);
    if (bytes(rewritten.href) > 16000) return baseline.fetch(request, env);
    const response = await baseline.fetch(new Request(rewritten, request), env);
    const body = await response.json();
    if (body.status === 'ok') {
      body.source = 'Caller-supplied BEGIN_SOURCE/END_SOURCE labels and values';
      body.provider = 'local deterministic source formatting';
      body.processing = formatted.processing;
      body.confidence_basis = 'Fixed disclosure value; source formatting does not independently verify supplied facts.';
      body.attribution = "Formatted mechanically from caller-supplied labels and values; the source author's rights remain unchanged. No model inference used.";
    }
    return new Response(JSON.stringify(body), { status: response.status, headers: response.headers });
  }
};
