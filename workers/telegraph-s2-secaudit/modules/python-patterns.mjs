// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// Copyright (c) 2026 zkasuran. Owner-authorized improvement; see LICENSE.
// Diagnostic text/category data: Bandit 1.8.6, Apache-2.0. See NOTICE and
// BANDIT-LICENSE. No Bandit implementation is copied or executed here.
const base = 'https://github.com/PyCQA/bandit/blob/1.8.6/bandit/';
const descriptions = {
  B506: { id: 'CWE-20', severity: 'MEDIUM',
    title: 'Use of unsafe yaml load. Allows instantiation of arbitrary objects. Consider yaml.safe_load().',
    remediation: 'Consider yaml.safe_load().', source: base + 'plugins/yaml_load.py',
    corroboration: 'https://pyyaml.org/wiki/PyYAMLDocumentation#LoadingYAML' },
  B301: { id: 'CWE-502', severity: 'MEDIUM',
    title: 'Pickle and modules that wrap it can be unsafe when used to deserialize untrusted data, possible security issue.',
    remediation: 'Only unpickle data you trust.', source: base + 'blacklists/calls.py',
    corroboration: 'https://docs.python.org/3/library/pickle.html' },
  B306: { id: 'CWE-377', severity: 'MEDIUM',
    title: 'Use of insecure and deprecated function (mktemp).',
    remediation: 'Use mkstemp() instead.', source: base + 'blacklists/calls.py',
    corroboration: 'https://docs.python.org/3/library/tempfile.html#tempfile.mktemp' },
  B602: { id: 'CWE-78', severity: 'HIGH',
    title: 'subprocess call with shell=True identified, security issue.',
    remediation: 'Consider rewriting without shell.', source: base + 'plugins/injection_shell.py',
    corroboration: 'https://docs.python.org/3/library/subprocess.html#security-considerations' },
  B307: { id: 'CWE-78', severity: 'MEDIUM',
    title: 'Use of possibly insecure function - consider using safer ast.literal_eval.',
    remediation: 'Consider using safer ast.literal_eval.', source: base + 'blacklists/calls.py',
    corroboration: 'https://docs.python.org/3/library/functions.html#eval' },
  B102: { id: 'CWE-78', severity: 'MEDIUM',
    title: 'Use of exec detected.',
    remediation: 'This function executes arbitrary code. Calling it with untrusted user-supplied input will lead to security vulnerabilities.',
    source: base + 'plugins/exec.py', corroboration: 'https://docs.python.org/3/library/functions.html#exec' },
  B501: { id: 'CWE-295', severity: 'HIGH',
    title: 'Call to requests with verify=False disabling SSL certificate checks, security issue.',
    remediation: 'By default, verify is set to True.',
    source: base + 'plugins/crypto_request_no_cert_validation.py',
    corroboration: 'https://requests.readthedocs.io/en/latest/user/advanced/#ssl-cert-verification' },
};
const modules = new Set(['yaml', 'pickle', 'tempfile', 'subprocess', 'requests', 'httpx', 'builtins']);
export const pythonRuleCount = Object.keys(descriptions).length;

export function isPythonTarget(target) {
  if (/^ {0,3}```(?:python|py)\b/im.test(target)) return true;
  if (/^ {0,3}```(?:javascript|js|typescript|ts|json)\b/im.test(target)) return false;
  return /^(?:[ +]*)(?:import\s+[A-Za-z_]|from\s+[A-Za-z_][\w.]*\s+import\s|(?:async\s+)?def\s+\w+\s*\(|class\s+\w+[(:])/m.test(target);
}

// Tokenize only enough Python to locate imported calls. Never evaluate code.
// Strings (including triple quotes) and comments are opaque; offsets remain in
// the caller's target so evidence and line locations are checkable.
function tokenize(text) {
  const tokens = [];
  let at = 0, line = 1;
  while (at < text.length) {
    const start = at, ch = text[at];
    if (ch === '\n') { tokens.push({ text: '\n', kind: 'newline', start, end: ++at, line: line++ }); continue; }
    if (/\s/.test(ch)) { at++; continue; }
    if (ch === '#') { while (at < text.length && text[at] !== '\n') at++; continue; }
    const prefix = /^(?:[rRuUbBfF]{1,2})(?=['"])/.exec(text.slice(at));
    if (ch === '"' || ch === "'" || prefix) {
      const firstLine = line;
      if (prefix) at += prefix[0].length;
      const quote = text[at], triple = text.slice(at, at + 3) === quote.repeat(3);
      const delim = triple ? quote.repeat(3) : quote;
      at += delim.length;
      let closed = false;
      while (at < text.length) {
        if (text.slice(at, at + delim.length) === delim) { at += delim.length; closed = true; break; }
        if (text[at] === '\n') { if (!triple) return null; line++; }
        if (text[at] === '\\') { if (text[at + 1] === '\n') line++; at += 2; } else at++;
      }
      if (!closed) return null;
      tokens.push({ text: text.slice(start, at), kind: 'string', start, end: at, line: firstLine });
      continue;
    }
    const name = /^[A-Za-z_][A-Za-z_0-9]*/.exec(text.slice(at));
    if (name) {
      at += name[0].length;
      tokens.push({ text: name[0], kind: 'name', start, end: at, line });
    } else tokens.push({ text: ch, kind: 'symbol', start, end: ++at, line });
  }
  return tokens;
}

function qualified(tokens) {
  if (!tokens.length || tokens[0].kind !== 'name') return null;
  let name = tokens[0].text;
  for (let i = 1; i < tokens.length; i += 2) {
    if (tokens[i]?.text !== '.' || tokens[i + 1]?.kind !== 'name') return null;
    name += '.' + tokens[i + 1].text;
  }
  return name;
}

function resolve(name, imports) {
  if (!name) return null;
  const [root, ...rest] = name.split('.');
  return imports.has(root) ? [imports.get(root), ...rest].join('.') : null;
}

function importStatement(tokens, imports) {
  const t = tokens.filter(x => x.kind !== 'newline');
  if (t[0]?.text === 'import') {
    let index = 1;
    while (index < t.length) {
      const end = t.findIndex((x, i) => i >= index && (x.text === 'as' || x.text === ','));
      const last = end < 0 ? t.length : end;
      const name = qualified(t.slice(index, last));
      if (!name) return;
      let alias = name.split('.')[0], mapped = alias;
      index = last;
      if (t[index]?.text === 'as') { alias = t[index + 1]?.text; mapped = name; index += 2; }
      if (alias) {
        if (modules.has(name.split('.')[0])) imports.set(alias, mapped);
        else imports.delete(alias);
      }
      if (t[index]?.text === ',') index++; else break;
    }
  } else if (t[0]?.text === 'from') {
    const marker = t.findIndex(x => x.text === 'import');
    const moduleName = qualified(t.slice(1, marker));
    if (marker < 0 || !moduleName) { imports.clear(); return; }
    if (t[marker + 1]?.text === '*') { imports.clear(); return; }
    let index = marker + 1;
    while (index < t.length) {
      const name = t[index++];
      if (name?.kind !== 'name') return;
      let alias = name.text;
      if (t[index]?.text === 'as') { alias = t[index + 1]?.text; index += 2; }
      if (alias) {
        if (modules.has(moduleName.split('.')[0])) imports.set(alias, moduleName + '.' + name.text);
        else imports.delete(alias);
      }
      if (t[index]?.text === ',') index++; else break;
    }
  }
}

function argumentsOf(tokens, start, end) {
  const args = [], stack = [];
  let first = start;
  for (let i = start; i < end; i++) {
    const token = tokens[i];
    if (token.kind === 'string') continue;
    if (['(', '[', '{'].includes(token.text)) stack.push(token.text);
    else if ([')', ']', '}'].includes(token.text)) stack.pop();
    else if (token.text === ',' && !stack.length) { args.push(tokens.slice(first, i)); first = i + 1; }
  }
  if (first < end) args.push(tokens.slice(first, end));
  return args.map(a => a.filter(t => t.kind !== 'newline'));
}

function argument(args, keyword, position) {
  const named = args.filter(a => a[0]?.text === keyword && a[1]?.text === '=');
  if (named.length > 1) return [];
  if (named.length) return named[0].slice(2);
  if (position === null) return [];
  const positional = args.filter(a => !(a[0]?.kind === 'name' && a[1]?.text === '='));
  return positional[position] || [];
}

function normalizedInput(target) {
  const lines = target.split('\n');
  const isDiff = /^diff --git |^@@ /m.test(target);
  const added = new Set();
  return { isDiff, text: lines.map((raw, i) => {
    if (!isDiff) { added.add(i + 1); return /^ {0,3}```/.test(raw) ? '' : raw; }
    if (raw.startsWith('+') && !raw.startsWith('+++')) { added.add(i + 1); return raw.slice(1); }
    if (raw.startsWith(' ')) return raw.slice(1);
    return '';
  }).join('\n'), added, lines };
}

export function scanPythonCalls(target) {
  // A manifest is dependency data; its strings are not executable source.
  if (target.trim().startsWith('{') || /^ {0,3}```json\b/m.test(target)) return [];
  const input = normalizedInput(target);
  const tokens = tokenize(input.text);
  if (!tokens) return [];
  const rawStarts = [0], normalizedStarts = [0];
  for (let i = 0; i < input.lines.length - 1; i++) rawStarts.push(rawStarts[i] + input.lines[i].length + 1);
  for (const [i, line] of input.text.split('\n').entries()) normalizedStarts.push(normalizedStarts[i] + line.length + 1);
  const rawOffset = token => rawStarts[token.line - 1] + token.start - normalizedStarts[token.line - 1] + (input.isDiff ? 1 : 0);
  const closing = new Map(), stack = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.kind !== 'symbol') continue;
    if (['(', '[', '{'].includes(t.text)) stack.push(i);
    if ([')', ']', '}'].includes(t.text)) {
      const open = stack.pop();
      if (open === undefined || '([{'.indexOf(tokens[open].text) !== ')]}'.indexOf(t.text)) return [];
      closing.set(open, i);
    }
  }
  if (stack.length) return [];
  const imports = new Map(), issues = [], shadowed = new Set();
  // Any obvious local binding can invalidate a root elsewhere in the snippet.
  // A conservative whole-snippet exclusion avoids claiming scope analysis.
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const atStatement = i === 0 || ['\n', ';'].includes(tokens[i - 1].text);
    if (atStatement && t.kind === 'name' && tokens[i + 1]?.text === '=') shadowed.add(t.text);
    if (['def', 'class'].includes(t.text)) shadowed.add(tokens[i + 1]?.text);
    if (t.text === 'def' && tokens[i + 2]?.text === '(') {
      const end = closing.get(i + 2);
      for (const arg of argumentsOf(tokens, i + 3, end)) {
        const parameter = arg.find(x => x.kind === 'name');
        if (parameter) shadowed.add(parameter.text);
      }
    }
    if (t.text === 'lambda') {
      for (let j = i + 1; j < tokens.length && ![':', '\n'].includes(tokens[j].text); j++) {
        if (tokens[j].kind === 'name') shadowed.add(tokens[j].text);
      }
    }
  }
  // Builtins are accepted only for explicitly identified Python source.
  if (isPythonTarget(target)) {
    for (const name of ['eval', 'exec']) if (!shadowed.has(name)) imports.set(name, 'builtins.' + name);
  }
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const atStatement = i === 0 || ['\n', ';'].includes(tokens[i - 1].text);
    if (atStatement && ['import', 'from'].includes(t.text)) {
      let end = i;
      while (end < tokens.length && !['\n', ';'].includes(tokens[end].text)) end++;
      importStatement(tokens.slice(i, end), imports);
      i = end - 1;
      continue;
    }
    // Fail closed on obvious rebinding/shadowing, without pretending to have
    // Python's scope or control-flow analysis. This intentionally undercounts.
    if (t.text === 'def' || t.text === 'class') imports.delete(tokens[i + 1]?.text);
    if (atStatement && t.kind === 'name' && tokens[i + 1]?.text === '=') imports.delete(t.text);
    if (t.text !== '(' || t.kind !== 'symbol' || tokens[i - 1]?.kind !== 'name') continue;
    let first = i - 1;
    while (first >= 2 && tokens[first - 1].text === '.' && tokens[first - 2].kind === 'name') first -= 2;
    const callName = qualified(tokens.slice(first, i));
    const name = shadowed.has(callName?.split('.')[0]) ? null : resolve(callName, imports);
    if (!name || !input.added.has(tokens[first].line)) continue;
    const end = closing.get(i), args = argumentsOf(tokens, i + 1, end);
    let rule = null, severity = null, title = null;
    if (name === 'builtins.eval' && args.length) rule = 'B307';
    else if (name === 'builtins.exec' && args.length) rule = 'B102';
    else if (/^(?:requests\.(?:get|options|head|post|put|patch|delete)|httpx\.(?:get|options|head|post|put|patch|delete|request|stream|Client|AsyncClient))$/.test(name)) {
      const verify = argument(args, 'verify', null);
      // **kwargs and positional booleans do not establish this named setting.
      if (verify.length === 1 && verify[0].kind === 'name' && verify[0].text === 'False') {
        rule = 'B501';
        if (name.startsWith('httpx.')) title = 'Call to httpx with verify=False disabling SSL certificate checks, security issue.';
      }
    } else if (name === 'yaml.load') {
      const loader = resolve(qualified(argument(args, 'Loader', 1)), imports);
      if (['yaml.Loader', 'yaml.UnsafeLoader', 'yaml.CLoader', 'yaml.CUnsafeLoader'].includes(loader)) rule = 'B506';
    } else if (['pickle.loads', 'pickle.load', 'pickle.Unpickler'].includes(name) && args.length) rule = 'B301';
    else if (name === 'tempfile.mktemp') rule = 'B306';
    else if (/^subprocess\.(?:Popen|call|check_call|check_output|run)$/.test(name)) {
      const shell = argument(args, 'shell', null);
      if (shell.length === 1 && shell[0].kind === 'name' && shell[0].text === 'True' && args.length) {
        rule = 'B602';
        const command = argument(args, 'args', 0);
        // Bandit 1.8.6 implementation assigns LOW to literal strings and HIGH
        // to computed/nonliteral commands. No guessed shell or taint metrics.
        if (command.length && command.every(t => t.kind === 'string' && !/^[rRuUbBfF]*[fF][rRuUbBfF]*['"]/.test(t.text))) {
          severity = 'LOW';
          title = 'subprocess call with shell=True seems safe, but may be changed in the future, consider rewriting without shell';
        }
      }
    }
    if (!rule) continue;
    const info = descriptions[rule], line = tokens[first].line;
    issues.push({ id: info.id, rule_id: rule, aliases: [], category: 'code-pattern',
      severity: severity || info.severity, title: title || info.title,
      input_line: line, input_end_line: tokens[end].line,
      // API arguments may contain credentials; return call identity and exact
      // span, not their literal values. The supplied target is not persisted.
      evidence: `${qualified(tokens.slice(first, i))}(...)`,
      evidence_utf16: { start: rawOffset(tokens[first]), end: rawOffset(tokens[end]) + tokens[end].end - tokens[end].start },
       remediation: info.remediation, source: info.source,
       corroboration: rule === 'B501' && name.startsWith('httpx.') ? 'https://www.python-httpx.org/advanced/ssl/' : info.corroboration,
       data_licence: 'Apache-2.0', certainty: 'Builtin or imported Python API syntax observation; untrusted input, reachability and exploitability not established',
      cvss_score: null, cvss_vector: null });
  }
  return issues;
}
