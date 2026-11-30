// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Lossless Markdown transport decoding; never infer findings from a partial source.
import {auditSourceReports} from './audit-source-reports.mjs';

export function parseSourceEnvelope(text) {
  // An entire, single fence may be explicitly Solidity-labelled or unlabelled.
  // An empty label establishes no source identity: complete byte matching below
  // is still mandatory. Prose, multiple files, other labels and incomplete fences
  // stay on the original route with their complete input, never a selected fragment.
  const open = /^(?:[ \t]*\r?\n)*(`{3,}|~{3,})(solidity|sol)?[ \t]*\r?\n/i.exec(text);
  if (!open) return null;
  const marker = open[1];
  const offset = open[0].length;
  const closing = new RegExp(`^${marker[0]}{${marker.length},}[ \\t]*(?:\\r?\\n|$)`, 'm');
  const rest = text.slice(offset);
  const close = closing.exec(rest);
  if (!close || !/^[ \t\r\n]*$/.test(rest.slice(close.index + close[0].length))) return null;
  const source = rest.slice(0, close.index);
  if (!source.length) return null;
  // No trimming, reindentation, Unicode or line-ending normalization is allowed.
  return {source, start: offset, end: offset + source.length,
    first_line: text.slice(0, offset).split(/\r\n|\r|\n/).length,
    fence_character: marker[0], fence_length: marker.length,
    language_label: open[2]?.toLowerCase() || null};
}

async function digest(text) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
}

export async function auditSourceEnvelope(text) {
  const envelope = parseSourceEnvelope(text);
  if (!envelope) return null;
  const body = await auditSourceReports(envelope.source);
  if (!body) return null;
  body.audit_input.kind = 'fenced-inline-source';
  body.request_input = {
    sha256: await digest(text), encoding: 'UTF-8',
    unicode_characters: Array.from(text).length,
    line_segments: text.split(/\r\n|\r|\n/).length,
    kind: envelope.language_label ? 'single-solidity-markdown-fence' : 'single-unlabelled-markdown-fence',
    transformation: 'Removed only one Markdown opening/closing fence and exterior blank space; complete enclosed source bytes are unchanged',
    source_sha256: body.audit_input.sha256,
    source_start_utf16: envelope.start, source_end_utf16: envelope.end,
    source_first_line: envelope.first_line,
    source_bytes_preserved: true,
  };
  body.request_source_spans = body.source_spans.map(span => ({...span,
    lines: span.lines.map(line => line + envelope.first_line - 1),
    coordinate_space: 'complete request text, one-based lines'}));
  body.coverage.source_envelope_decoded = true;
  return body;
}
