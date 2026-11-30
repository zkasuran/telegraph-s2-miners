// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// Copyright (c) 2026 zkasuran. Owner-authorized implementation.
// 2026-11-13 g55: expose existing literal Bandit diagnostics in the canonical
// summary. No new findings, labels, guidance, scope or source requests.
// 2026-11-14 g58: group the single shared XML publisher template once;
// list every observed API/coordinate and retain the conditional trust/version scope.
import {XML_RULES} from './python-xml-rules.mjs';
import {WEB_TRANSPORT_RULES} from './python-web-transport-rules.mjs';

const MAX_SUMMARY_CHARACTERS = 1800;

// 2026-11-14 g59: identify the exact web/transport API in the canonical
// summary and retain historical-runtime scope alongside published remediation.
function projectWebTransportAnswer(body, coordinates) {
  if (!body.issues.every(issue => Object.hasOwn(WEB_TRANSPORT_RULES, issue.rule_id))) return null;
  const groups = new Map();
  for (const [index, issue] of body.issues.entries()) {
    const rule = WEB_TRANSPORT_RULES[issue.rule_id];
    if (rule.title !== issue.title || rule.id !== issue.id || rule.severity !== issue.severity || rule.source !== issue.source) return null;
    if (!groups.has(issue.rule_id)) groups.set(issue.rule_id, {rule, indices: [], lines: []});
    const group = groups.get(issue.rule_id);
    group.indices.push(index);
    if (!group.lines.includes(issue.input_line)) group.lines.push(issue.input_line);
  }
  const entries = [...groups.entries()].map(([id, {rule, indices, lines}]) => ({
    text: `${rule.calls[0]}: ${id}/${rule.id} (${rule.severity} published rule level; ${indices.length} call ${indices.length === 1 ? 'site' : 'sites'}; ${coordinates} ${lines.length === 1 ? 'line' : 'lines'} ${lines.join(', ')}); Bandit 1.8.6: ${rule.title.replace(/\. /g, '; ').replace(/\.$/, '')}${rule.remediation ? `; Django format_html: ${rule.remediation.replace(/\. /g, '; ').replace(/\.$/, '')}` : ''}`,
    issue_indices: indices,
    fields: indices.flatMap(index => ['id','rule_id','title','severity','input_line','source',...(rule.remediation ? ['remediation_function','remediation','remediation_source'] : [])].map(field => `issues.${index}.${field}`))
  }));
  const historical = groups.has('B312') ? '; telnetlib is a historical API, deprecated in Python 3.11 with removal scheduled for 3.13' : '';
  const summary = `Needs changes: partial Python API review observed ${body.issues.length} conditional call-site ${body.issues.length === 1 ? 'caution' : 'cautions'} — ${entries.map(e => e.text).join('; ')}. These are publication cautions, not demonstrated exploits or assessed application risk; input trust, installed runtime, call validity and exposure remain unassessed${historical}.`;
  if (summary.length > MAX_SUMMARY_CHARACTERS) return null;
  return {...body, summary, summary_evidence: {
    kind: 'published-web-transport-diagnostic-projection', complete_for_observed_issues: true,
    issue_count: body.issues.length, group_count: entries.length, entries,
    qualified_apis: [...groups.values()].flatMap(g => g.rule.calls),
    source_coordinate_system: body.target_envelope ? 'JSON-decoded target field' : 'original input',
    severity_scope: 'Published Bandit rule level; application risk unassessed'
  }};
}

function projectXMLAnswer(body, coordinates) {
  if (!body.issues.every(issue => Object.hasOwn(XML_RULES, issue.rule_id))) return null;
  const groups = new Map(), names = new Set();
  for (const [index, issue] of body.issues.entries()) {
    const rule = XML_RULES[issue.rule_id];
    const name = rule.calls.find(call => rule.title.replaceAll('{name}', call) === issue.title);
    if (!name || rule.id !== issue.id || rule.severity !== issue.severity || rule.source !== issue.source) return null;
    names.add(name);
    if (!groups.has(issue.rule_id)) groups.set(issue.rule_id, {rule, indices: [], lines: []});
    const group = groups.get(issue.rule_id);
    group.indices.push(index);
    if (!group.lines.includes(issue.input_line)) group.lines.push(issue.input_line);
  }
  const templates = new Set([...groups.values()].map(group => group.rule.title));
  if (templates.size !== 1) return null;
  // The publisher uses one literal template for all six API families. Bind its
  // {name} parameter to the explicitly listed APIs, avoiding repeated messages.
  const diagnostic = [...templates][0].replaceAll('{name}', 'the listed APIs').replace(/\. /g, '; ').replace(/\.$/, '');
  const entries = [...groups.entries()].map(([id, group]) => ({
    text: `${group.indices.length} ${id}/${group.rule.id} cautions (${group.rule.severity} published rule level; ${coordinates} ${group.lines.length === 1 ? 'line' : 'lines'} ${group.lines.join(', ')})`,
    issue_indices: group.indices,
    fields: group.indices.flatMap(index => ['id', 'rule_id', 'title', 'severity', 'input_line', 'source'].map(field => `issues.${index}.${field}`))
  }));
  const summary = `Needs changes: partial Python API review found ${body.issues.length} conditional call-site cautions — ${entries.map(entry => entry.text).join('; ')}: ${[...names].join(', ')}; input trust, parser/Expat versions and exploitability are unassessed, with no demonstrated vulnerability or assessed application risk. Bandit 1.8.6: ${diagnostic}.`;
  if (summary.length > MAX_SUMMARY_CHARACTERS) return null;
  return {...body, summary, summary_evidence: {
    kind: 'shared-published-xml-diagnostic-projection', complete_for_observed_issues: true,
    issue_count: body.issues.length, group_count: entries.length, entries, qualified_apis: [...names],
    source_template: [...templates][0], substitutions: {'{name}': 'the listed APIs'},
    source_coordinate_system: body.target_envelope ? 'JSON-decoded target field' : 'original input',
    severity_scope: 'Published Bandit rule level; application risk unassessed'
  }};
}

export function projectPythonAnswer(body) {
  if (!body || body.model !== null || body.status !== 'partial' ||
      body.coverage?.kind !== 'bounded-module-level-python-api-calls' ||
      !Array.isArray(body.issues) || !body.issues.length ||
      body.vulnerability_count !== body.issues.length) return body;
  const groups = new Map();
  const coordinates = body.target_envelope ? 'decoded target' : 'input';
  const webTransport = projectWebTransportAnswer(body, coordinates);
  if (webTransport) return webTransport;
  const xml = projectXMLAnswer(body, coordinates);
  if (xml) return xml;
  for (const [index, issue] of body.issues.entries()) {
    if (!/^B\d{3}$/.test(issue.rule_id) || !/^CWE-\d+$/.test(issue.id) ||
        typeof issue.title !== 'string' || !issue.title ||
        !['HIGH', 'MEDIUM', 'LOW'].includes(issue.severity) ||
        !Number.isInteger(issue.input_line) || issue.input_line < 1 ||
        !issue.source?.startsWith('https://github.com/PyCQA/bandit/blob/1.8.6/bandit/')) return body;
    const key = JSON.stringify([issue.rule_id, issue.id, issue.title, issue.severity]);
    if (!groups.has(key)) groups.set(key, {issue, indices: [], lines: []});
    const group = groups.get(key);
    group.indices.push(index);
    if (!group.lines.includes(issue.input_line)) group.lines.push(issue.input_line);
  }
  const entries = [...groups.values()].map(({issue, indices, lines}) => ({
    // Normalize sentence punctuation only, retaining the exact diagnostic in
    // issues[].title and source field references. The canonical summary asks
    // for one or two sentences even when a published warning has several.
    text: `${issue.id} / ${issue.rule_id} (${issue.severity} published rule level): ${issue.title.replace(/\. /g, '; ').replace(/\.$/, '')} [${indices.length} call ${indices.length === 1 ? 'site' : 'sites'}; ${coordinates} ${lines.length === 1 ? 'line' : 'lines'} ${lines.join(', ')}]${issue.rule_id === 'B308' && issue.remediation_function === 'django.utils.html.format_html' && typeof issue.remediation === 'string' ? `; Django format_html: ${issue.remediation.replace(/\. /g, '; ').replace(/\.$/, '')}` : ''}`,
    issue_indices: indices,
    fields: indices.flatMap(index => ['id', 'rule_id', 'title', 'severity', 'input_line', 'source', ...(issue.rule_id === 'B308' && issue.remediation ? ['remediation_function','remediation','remediation_source'] : [])].map(field => `issues.${index}.${field}`))
  }));
  const summary = `Needs changes: bounded module-level Python API review${body.coverage.source_selection === 'single-explicit-python-fence' ? ' of the single explicitly tagged code block' : ''} found ${body.issues.length} potential call-site ${body.issues.length === 1 ? 'weakness' : 'weaknesses'} — ${entries.map(e => e.text).join('; ')}. Published rule levels are not assessed application risk; untrusted input, runtime validity, reachability, exploitability and overall safety remain unassessed.`;
  // Preserve the complete original summary for unusually large reports rather
  // than silently presenting a truncated subset as complete.
  if (summary.length > MAX_SUMMARY_CHARACTERS) return body;
  return {...body, summary,
    summary_evidence: {kind: 'existing-published-python-diagnostic-projection',
      complete_for_observed_issues: true, issue_count: body.issues.length,
      group_count: entries.length, source_selection: body.coverage.source_selection,
      source_coordinate_system: body.target_envelope ? 'JSON-decoded target field' : 'original input',
      severity_scope: 'Published Bandit rule level; application risk unassessed',
      entries}};
}
