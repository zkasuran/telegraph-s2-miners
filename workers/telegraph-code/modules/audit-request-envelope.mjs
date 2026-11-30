// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Decode one complete JSON source transport, never discard audit conditions.
import {uniqueJSONKeys} from './record-target.mjs';
import {auditSourceReports} from './audit-source-reports.mjs';
import {auditSourceEnvelope} from './audit-source-envelope.mjs';

export function parseAuditRequestEnvelope(text) {
  if (typeof text !== 'string' || Array.from(text).length > 20000 || !text.trimStart().startsWith('{')) return null;
  let object;
  try { uniqueJSONKeys(text); object = JSON.parse(text); } catch { return null; }
  if (!object || Array.isArray(object)) return null;
  const keys = Object.keys(object);
  if (keys.length !== 1 || !['contract', 'solidity'].includes(keys[0])) return null;
  const field = keys[0], source = object[field];
  if (typeof source !== 'string' || !source.trim() || Array.from(source).length > 20000) return null;
  return {field, source};
}

async function identity(text) {
  const bytes = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return {sha256:Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join(''),
    encoding:'UTF-8', bytes:bytes.length, unicode_characters:Array.from(text).length,
    line_segments:text.split(/\r\n|\r|\n/).length};
}

export function createAuditRequestEnvelope(auditSourceURI) {
  return async function auditRequestEnvelope(text) {
    const envelope = parseAuditRequestEnvelope(text);
    if (!envelope) return null;
    // Only existing independently sourced routes are eligible. Unknown code stays
    // on the original whole-input route; its JSON fields are never selected away.
    const body = await auditSourceURI(envelope.source) ||
      await auditSourceReports(envelope.source) || await auditSourceEnvelope(envelope.source);
    if (!body) return null;
    const decodedRequest = body.request_input ? structuredClone(body.request_input) : null;
    body.request_input = {...await identity(text), kind:'single-json-source-envelope',
      source_field:envelope.field, decoded_input:await identity(envelope.source),
      decoded_request:decodedRequest,
      transformation:'Decoded exactly one JSON string field named contract or solidity; no trimming or source-byte normalization. Duplicate keys and additional fields are not discarded.'};
    const retrieved = body.coverage?.source_reference_retrieved === true || body.status === 'unsupported_source';
    const fenced = body.coverage?.source_envelope_decoded === true;
    body.source_envelope = {field:envelope.field,
      source_coordinate_system:retrieved ? 'Complete fetched source, not the JSON envelope or its decoded URI' :
        fenced ? 'Complete enclosed source, with request-relative spans in the JSON-decoded source field' : 'JSON-decoded source field',
      decoded_source_bytes_preserved:true, original_request_preserved:true};
    if (body.request_source_spans) {
      body.request_source_spans = body.request_source_spans.map(span => ({...span,
        coordinate_space:'JSON-decoded source field, one-based lines; not JSON envelope lines'}));
    }
    body.coverage = {...body.coverage, json_source_envelope_decoded:true};
    // Put the complete relevant published finding before long retrieval metadata.
    // All existing summary characters and the verbatim description are retained.
    const description = body.advisories?.length === 1 ? body.advisories[0].description : null;
    if (typeof description === 'string' && description.length) {
      const offset = body.summary.indexOf(description);
      if (offset < 0 || body.summary.lastIndexOf(description) !== offset) {
        throw new Error('Complete published description absent or ambiguous in source summary');
      }
      body.summary = 'Exact-source published report; deployment applicability is not established.\n\n' +
        description + '\n\n' + body.summary.slice(0, offset) + body.summary.slice(offset + description.length);
      body.summary_evidence.transformation += '; moved complete verbatim published description to first section with an applicability scope label; every original summary character retained';
    }
    return body;
  };
}
