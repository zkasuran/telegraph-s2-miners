// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// g30: source-only, fully specified unlabelled paragraph formatting.
// g31: natural explicit paragraph-copy requests also avoid inference.
// worker.mjs and candidate.mjs remain the byte-identical downloaded baseline.
import baseline from './worker.mjs';

const bytes = value => new TextEncoder().encode(value).length;
const countWords = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const count = word => countWords.includes(word) ? countWords.indexOf(word) + 1 : Number(word);

export function sourceParagraphs(prompt) {
  const separator = prompt.indexOf('\n\n');
  if (separator < 0) return null;
  const command = prompt.slice(0, separator), source = prompt.slice(separator + 2);
  // Treat source as literal data. Delimiter-looking or whitespace-only paragraphs
  // are deliberately ambiguous here and continue through the existing handler.
  if (!source.trim() || /(?:^|\n)(?:BEGIN_SOURCE|END_SOURCE)(?:\n|$)/.test(source)
      || /\r|\t/.test(source)) return null;
  const copy = /^(?:Return the following complete paragraph unchanged in text\. No title, explanation or preamble\.|(?:Please )?(?:copy|reproduce) (?:this|the following) (?:published|supplied) paragraph (?:exactly|verbatim)\. Do not add a title or any commentary:)$/i.exec(command);
  const cp = '(one|two|three|four|five|six|seven|eight|nine|ten|[1-9]\\d*)';
  const bullets = new RegExp('^Format the following ' + cp + ' complete paragraphs as ' + cp
    + ' bullet points, in the same order, using - followed by a space\\. Preserve every word and punctuation mark\\. No title or preamble\\.$').exec(command);
  const array = new RegExp('^Serialize the following ' + cp + ' paragraphs as a JSON array of ' + cp
    + ' strings inside text, in the same order\\. Preserve complete wording\\. No title, Markdown fences or preamble\\.$').exec(command);
  const numbered = new RegExp('^Format the following ' + cp + ' paragraphs as a numbered list, in (reverse|the same) order, using (.+)'
    + ' and one space after each number\\. Preserve complete wording and punctuation\\. No title or preamble\\.$').exec(command);
  const instruction = copy || bullets || array || numbered;
  if (!instruction || instruction[0] !== command) return null;
  const n = copy ? 1 : count(instruction[1]);
  if (!Number.isSafeInteger(n) || n < 1 || n > 64 || ((bullets || array) && count(instruction[2]) !== n)) return null;
  const paragraphs = source.split('\n\n');
  if (paragraphs.length !== n || paragraphs.some(value => !value.trim() || value !== value.trim() || value.includes('\n'))) return null;
  if (numbered && instruction[3] !== Array.from({ length: n }, (_, i) => `${i + 1}.`).join(', ')) return null;
  let text, processing;
  if (copy) {
    text = source; processing = 'unlabelled-source-copy';
  } else if (bullets) {
    text = paragraphs.map(value => '- ' + value).join('\n'); processing = 'unlabelled-source-bullets';
  } else if (array) {
    text = JSON.stringify(paragraphs); processing = 'unlabelled-source-json-array';
  } else {
    const ordered = instruction[2] === 'reverse' ? [...paragraphs].reverse() : paragraphs;
    text = ordered.map((value, i) => `${i + 1}. ${value}`).join('\n'); processing = 'unlabelled-source-numbered-list';
  }
  if (bytes(text) > 16384 || text.trim().split(/\s+/u).length >= 400) return null;
  const copyPrompt = 'Copy the supplied source verbatim into text. Set title to "". No fences or preamble.\n\nBEGIN_SOURCE\n' + text + '\nEND_SOURCE';
  if (bytes(copyPrompt) > 4096) return null;
  return { text, copyPrompt, processing };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const prompt = url.searchParams.get('prompt');
    const eligible = request.method === 'GET' && path === '/generate' && bytes(request.url) <= 16000
      && url.searchParams.getAll('prompt').length === 1 && prompt?.trim() && bytes(prompt) <= 4096
      && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(prompt);
    const formatted = eligible ? sourceParagraphs(prompt) : null;
    if (!formatted) return baseline.fetch(request, env);
    const rewritten = new URL(url);
    rewritten.searchParams.set('prompt', formatted.copyPrompt);
    if (bytes(rewritten.href) > 16000) return baseline.fetch(request, env);
    const response = await baseline.fetch(new Request(rewritten, request), env);
    const body = await response.json();
    if (body.status === 'ok') {
      body.source = 'Caller-supplied unlabelled paragraphs';
      body.provider = 'local deterministic source formatting';
      body.processing = formatted.processing;
      body.confidence_basis = 'Fixed disclosure value; source formatting does not independently verify supplied facts.';
      body.attribution = "Formatted mechanically from caller-supplied paragraphs; the source author's rights remain unchanged. No model inference used.";
    }
    return new Response(JSON.stringify(body), { status: response.status, headers: response.headers });
  }
};
