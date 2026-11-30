// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Decode the registered whole-question transport before selecting one CVE.
// Input text never supplies CVSS, affected versions, or vulnerability facts.
import {uniqueJSONKeys} from './record-target.mjs';

const FIELDS = ['cve_id', 'vulnerability', 'cve', 'vuln', 'advisory', 'target',
  'question', 'query', 'q', 'text', 'description'];
const CVE = /^CVE-\d{4}-\d{4,19}$/;
const IDENTITY_FIELDS = new Set(['cve_id', 'cve']);

function decodedQuestion(text) {
  const trimmed = text.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('"')) return null;
  let value;
  // Prose may begin with a quote or brace. Decode only complete JSON syntax;
  // then reject duplicate keys instead of discarding one caller identity.
  try { value = JSON.parse(trimmed); } catch { return null; }
  uniqueJSONKeys(trimmed);
  if (typeof value === 'string') return {field: 'question', text: value};
  // Complete CVE Program publications were accepted through descriptive aliases
  // before whole-question JSON decoding was expanded. Select their explicit
  // identity, not a reference to a related CVE. All submitted facts are ignored:
  // the caller record is not verified, and only fetched publishers supply facts.
  if (value?.dataType === 'CVE_RECORD' &&
      typeof value.cveMetadata?.cveId === 'string' && CVE.test(value.cveMetadata.cveId) &&
      ['PUBLISHED', 'REJECTED'].includes(value.cveMetadata.state) &&
      value.containers?.cna && typeof value.containers.cna === 'object' &&
      !Array.isArray(value.containers.cna)) {
    return {field: 'cve_id', text: value.cveMetadata.cveId};
  }
  if (!value || Array.isArray(value) || Object.keys(value).length !== 1)
    throw new Error('Expected exactly one canonical CVE field');
  const field = Object.keys(value)[0];
  if (!FIELDS.includes(field) || typeof value[field] !== 'string')
    throw new Error('Expected a string canonical CVE field');
  return {field, text: value[field]};
}

export function strictCve(params) {
  const found = new Set();
  for (const name of FIELDS) {
    for (const original of params.getAll(name)) {
      if (!original.trim()) continue;
      if (original.length > (IDENTITY_FIELDS.has(name) ? 2048 : 12000)) return null;
      let field = name, value = original;
      // Identity params stay literal. Descriptive aliases decode whole questions.
      if (!IDENTITY_FIELDS.has(name)) {
        try {
          const decoded = decodedQuestion(original);
          if (decoded) { field = decoded.field; value = decoded.text; }
        } catch { return null; }
      }
      if (value.length > (IDENTITY_FIELDS.has(field) ? 2048 : 12000)) return null;
      const normalized = value.trim().toUpperCase();
      if (IDENTITY_FIELDS.has(field) && !CVE.test(normalized)) return null;
      for (const cve of normalized.match(/\bCVE-\d{4}-\d{4,19}\b/g) || []) found.add(cve);
    }
  }
  return found.size === 1 ? [...found][0] : null;
}
