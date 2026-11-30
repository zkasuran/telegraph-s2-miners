// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Lossless canonical request transport; no extraction of facts from prose.
// 2026-11-13 g55: explicit decoded-target coordinates for Python observations.
import {uniqueJSONKeys} from './record-target.mjs';

export function parseSecurityTargetEnvelope(text) {
  if (typeof text !== 'string' || text.length > 20000 || !text.trimStart().startsWith('{')) return null;
  let object;
  try { uniqueJSONKeys(text); object=JSON.parse(text); } catch { return null; }
  if (!object || Array.isArray(object) || Object.keys(object).length !== 1 ||
      !Object.hasOwn(object,'target') || typeof object.target !== 'string' || !object.target.trim() ||
      object.target.length > 20000) return null;
  return {target:object.target};
}

async function identity(text) {
  const raw = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
  return {sha256:Array.from(new Uint8Array(raw), b=>b.toString(16).padStart(2,'0')).join(''),
    encoding:'UTF-8',unicode_characters:Array.from(text).length,
    line_segments:text.split(/\r\n|\r|\n/).length,source_preserved:true};
}

export async function attachSecurityTargetEnvelope(body, original, target) {
  body.review_input = await identity(original);
  body.target_envelope = {field:'target',decoded_target_input:await identity(target),
    verification:'Exactly one JSON string field named target; duplicate keys and additional fields are not discarded; JSON string decoding only',
    issue_coordinates:'Source coordinates refer to the decoded target field, not to spans in the JSON envelope'};
  if (body.coverage?.kind==='acorn-complete-expression-observation') {
    for (const issue of body.issues) issue.input_line_coordinate_system='JSON-decoded target field';
  }
  if (body.coverage?.kind==='bounded-module-level-python-api-calls') {
    body.coverage.source_coordinate_system='JSON-decoded target field';
    for (const issue of body.issues) {
      issue.input_line_coordinate_system='JSON-decoded target field';
      issue.evidence_utf16_coordinate_system='JSON-decoded target field';
    }
  }
  if (body.coverage?.kind==='exact-source-published-advisory-correspondence') {
    const retrieved = body.coverage.source_selection==='catalogued-immutable-source-uri';
    body.target_envelope.issue_coordinates = retrieved ?
      'Source coordinates refer to complete fetched source bytes, not to the decoded URI or JSON envelope' :
      'Source coordinates refer to the JSON-decoded target field, including any selected source fence';
    if (!retrieved) {
      body.coverage.source_coordinate_system='JSON-decoded target field';
      for (const issue of body.issues) for (const span of issue.source_spans) {
        span.input_coordinate_system='JSON-decoded target field';
      }
    }
  }
  return body;
}
