// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Source-grounded syntax observation, not a generated finding or full audit.
// Original integration code: MIT. OWASP-derived explanations/remediation and
// report-text adaptations: CC-BY-SA-4.0, with attribution below and in SOURCE.card.json.
import {tokenizer, parseExpressionAt} from './acorn.mjs';

const DOC = 'https://raw.githubusercontent.com/OWASP/CheatSheetSeries/master/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.md';
const CWE = 'https://cwe.mitre.org/data/definitions/89.html';
const RULE = {
  id: 'CWE-89', title: 'SQL injection',
  description: "A SQL injection attack occurs when untrusted data (usually strings) becomes part of a query's SQL syntax, modifying the logic of the SQL request.",
  remediation: 'define the SQL structure separately from its data values, then bind those values through the database API',
  guidance: 'use parameterized queries for dynamic data values',
  source: DOC, second_source: CWE,
  attribution: {publisher:'OWASP Cheat Sheet Series contributors', licence:'CC-BY-SA-4.0',
    licence_url:'https://creativecommons.org/licenses/by-sa/4.0/',
    modifications:'Literal explanation and mitigation excerpts attached to independently parsed source observations'}
};

function field(node) {
  if (!node || node.type !== 'MemberExpression' || node.optional) return null;
  if (!node.computed && node.property.type === 'Identifier') return node.property.name;
  if (node.computed && node.property.type === 'Literal' && typeof node.property.value === 'string') return node.property.value;
  return null;
}
function requestValue(node) {
  return node?.type === 'MemberExpression' && field(node) !== null &&
    ['query','body','params'].includes(field(node.object)) &&
    node.object.object?.type === 'Identifier' && node.object.object.name === 'req';
}
function parts(node) {
  if (node.type === 'BinaryExpression' && node.operator === '+') return [...parts(node.left), ...parts(node.right)];
  return [node];
}
function unsafeQuery(node) {
  if (node?.type !== 'CallExpression' || node.optional || field(node.callee) !== 'query' ||
      node.callee.object?.type !== 'Identifier' || !['db','pool','client'].includes(node.callee.object.name) ||
      node.arguments.length !== 1) return false;
  const arg = node.arguments[0];
  if (arg.type !== 'BinaryExpression' || arg.operator !== '+') return false;
  const terms = parts(arg);
  // A complete direct concatenation of literal SQL and raw request property.
  // Calls (escaping/coercion), identifiers, spreads and template interpolation
  // remain outside this finite rule rather than inferred to be unsafe.
  return terms.some(requestValue) && terms.every(n => requestValue(n) || n.type === 'Literal' && typeof n.value === 'string') &&
    terms.some(n => n.type === 'Literal' && /^\s*(SELECT|INSERT|UPDATE|DELETE|WITH)\b/i.test(n.value));
}
function sections(text) {
  if (!text.startsWith('diff --git ')) return null;
  const result = [];
  let file = null, current = null, oldLeft = 0, newLeft = 0, newLine = 0, malformed = false;
  const finish = () => {
    if (current) {
      current.incomplete = oldLeft !== 0 || newLeft !== 0 || malformed;
      result.push(current); current = null;
    }
  };
  const lines = text.split(/\r\n|\n|\r/);
  for (let i=0; i<lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('diff --git ')) {
      finish();
      const m = /^diff --git a\/([^\s]+) b\/([^\s]+)$/.exec(line);
      file = m && !m[2].split('/').includes('..') && /\.(?:js|mjs|cjs)$/.test(m[2]) ? m[2] : null;
      continue;
    }
    const hunk = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(?:.*)$/.exec(line);
    if (hunk) {
      finish(); malformed = false;
      oldLeft = Number(hunk[2] ?? 1); newLeft = Number(hunk[4] ?? 1); newLine = Number(hunk[3]);
      current = file ? {file, lines: [], map: []} : null;
      continue;
    }
    if (!current) continue;
    if (line.startsWith('\\ No newline at end of file')) continue;
    if (i === lines.length-1 && line === '') continue;
    if (line[0] === '+' || line[0] === ' ') {
      current.lines.push(line.slice(1));
      current.map.push({input_line:i+1, new_line:newLine++, added:line[0] === '+'});
      newLeft--; if (line[0] === ' ') oldLeft--;
      if (oldLeft < 0 || newLeft < 0) malformed = true;
    } else if (line[0] === '-') { oldLeft--; if (oldLeft < 0) malformed = true; }
    else { malformed = true; finish(); }
  }
  finish();
  return result;
}

export async function reviewSecurityDiff(text) {
  const chunks = sections(text);
  if (!chunks) return null;
  const issues = [];
  for (const chunk of chunks) {
    const code = chunk.lines.join('\n');
    const stream = tokenizer(code, {ecmaVersion:2022, locations:true});
    const seen = new Set();
    let previous = null;
    try {
      while (true) {
        const token = stream.getToken();
        const before = previous; previous = token;
        if (token.type.label === 'eof') break;
        if (token.type.label !== 'name' || !['db','pool','client'].includes(token.value)) continue;
        if (before && ['.','?.'].includes(before.type.label)) continue;
        let node;
        try { node = parseExpressionAt(code, token.start, {ecmaVersion:2022, locations:true}); } catch { continue; }
        if (!unsafeQuery(node) || seen.has(node.start)) continue;
        const span = chunk.map.slice(node.loc.start.line-1, node.loc.end.line);
        if (!span.some(s => s.added)) continue;
        seen.add(node.start);
        issues.push({...RULE, category:'direct-request-sql-concatenation', severity:null,
          severity_basis:'Not assessed; database driver, privileges and deployment reachability are absent',
          file:chunk.file, line:span[0].new_line, input_line:span[0].input_line,
          evidence:code.slice(node.start,node.end),
          observation:'Literal SQL concatenated with an unmodified req.query, req.body or req.params property in a complete database query call',
          applicability:'A source-level CWE-89 pattern; the imported database wrapper and its behavior are not available for verification',
          diff_hunk_incomplete:chunk.incomplete});
      }
    } catch { chunk.incomplete = true; }
  }
  if (!issues.length) return null; // No negative safety conclusion from a finite rule.
  const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
  const locations = issues.map(i => `${i.id} at ${i.file}:${i.line}`).join('; ');
  return {intent:'SECURITY_REVIEW_GENERAL',status:'partial',verdict:'Needs changes',
    vulnerability_count:issues.length, issues,
    headline:'Source-level SQL injection pattern requires changes',
    summary:`${issues.length} source-level SQL injection pattern${issues.length===1?'':'s'} found (${locations}): literal SQL is concatenated with raw HTTP request data; ${RULE.remediation}. This is a partial added-code review${chunks.some(c=>c.incomplete)?' of an incomplete diff':''}, not a whole-system audit; severity, database-wrapper behavior, authentication, authorization and deployment exploitability were not established.`,
    coverage:{kind:'acorn-complete-expression-observation',rule_count:1,only_added_code:true,
      count_scope:'Complete direct request-to-SQL concatenation expressions, not an exhaustive system vulnerability count',
      incomplete_diff:chunks.some(c=>c.incomplete),application_audited:false},
    review_input:{sha256:Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join(''),
      encoding:'UTF-8',unicode_characters:Array.from(text).length,line_segments:text.split(/\r\n|\r|\n/).length,source_preserved:true},
    finding_validation:'Acorn parsed a complete direct query expression; literal OWASP classification and remediation, no model inference',
    model:null,confidence:null,as_of:new Date().toISOString()};
}
