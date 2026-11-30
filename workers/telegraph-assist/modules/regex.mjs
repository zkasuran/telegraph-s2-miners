// Bounded ECMAScript (no flags) regular-language subset. Unsupported syntax
// abstains. Only single-code-unit atoms run in native RegExp; the whole pattern
// executes as a state-set automaton, never native backtracking on caller text.
function compilePattern(source) {
  if (typeof source !== 'string' || source.length > 512) return null;
  const states = [{eps: [], edges: []}];
  const node = () => {
    if (states.length >= 256) throw new Error('Pattern state limit');
    states.push({eps: [], edges: []}); return states.length - 1;
  };
  let at = 0, cursor = 0, startAnchor = false, endAnchor = false;
  function escape(inClass = false) {
    const begin = at++;
    const ch = source[at++];
    if (!ch) throw new Error('Incomplete escape');
    if ('dDwWsSnrtfv'.includes(ch) || (inClass && ch === 'b') ||
        '^$\\.*+?()[]{}|/-'.includes(ch)) return source.slice(begin, at);
    const count = ch === 'x' ? 2 : ch === 'u' ? 4 : 0;
    if (!count || !new RegExp('^[0-9a-fA-F]{' + count + '}$').test(source.slice(at, at + count)))
      throw new Error('Unsupported escape');
    at += count; return source.slice(begin, at);
  }
  try {
    // Syntax validation only; this expression is never executed on input text.
    new RegExp(source);
    if (source[at] === '^') {startAnchor = true; at++;}
    while (at < source.length) {
      if (source[at] === '$' && at === source.length - 1) {endAnchor = true; at++; break;}
      let atom;
      const begin = at, ch = source[at];
      if (ch === '[') {
        at++;
        if (source[at] === '^') at++;
        while (at < source.length && source[at] !== ']') {
          if (source[at] === '\\') escape(true); else at++;
        }
        if (source[at++] !== ']') throw new Error('Incomplete character class');
        atom = source.slice(begin, at);
      } else if (ch === '\\') atom = escape();
      else if (ch === '.') {atom = '.'; at++;}
      else {
        if ('^$*+?(){}|]'.includes(ch)) throw new Error('Unsupported pattern syntax');
        atom = ch; at++;
      }
      const matcher = new RegExp('^(?:' + atom + ')$');
      let min = 1, max = 1;
      const quantifier = source[at];
      if (quantifier === '*') {min = 0; max = Infinity; at++;}
      else if (quantifier === '+') {max = Infinity; at++;}
      else if (quantifier === '?') {min = 0; at++;}
      else if (quantifier === '{') {
        const m = /^\{([0-9]+)(?:,([0-9]*))?\}/.exec(source.slice(at));
        if (!m) throw new Error('Unsupported quantifier');
        min = Number(m[1]); max = m[2] === undefined ? min : m[2] === '' ? Infinity : Number(m[2]);
        if (min > 64 || (max !== Infinity && max > 64) || max < min) throw new Error('Quantifier limit');
        at += m[0].length;
      }
      // Greedy/lazy ordering does not change existence of a match; no captures.
      if (source[at] === '?' && quantifier && '*+?{'.includes(quantifier)) at++;
      for (let count = 0; count < min; count++) {
        const next = node(); states[cursor].edges.push([matcher, next]); cursor = next;
      }
      if (max === Infinity) {
        const exit = node(); states[cursor].edges.push([matcher, cursor]);
        states[cursor].eps.push(exit); cursor = exit;
      } else if (max > min) {
        const exit = node();
        for (let count = min; count < max; count++) {
          states[cursor].eps.push(exit);
          const next = node(); states[cursor].edges.push([matcher, next]); cursor = next;
        }
        states[cursor].eps.push(exit); cursor = exit;
      }
    }
    return {states, accept: cursor, startAnchor, endAnchor};
  } catch {return null;}
}

function matchPattern(compiled, text, tick) {
  if (!compiled || typeof text !== 'string') throw new Error('Unsupported pattern');
  const {states, accept, startAnchor, endAnchor} = compiled;
  const closure = seed => {
    const found = new Set(seed), pending = [...seed];
    while (pending.length) {
      tick(); const state = pending.pop();
      for (const next of states[state].eps) if (!found.has(next)) {found.add(next); pending.push(next);}
    }
    return found;
  };
  let active = new Set();
  for (let pos = 0; pos <= text.length; pos++) {
    tick();
    if (!startAnchor || pos === 0) active.add(0);
    active = closure(active);
    if (active.has(accept) && (!endAnchor || pos === text.length)) return true;
    if (pos === text.length) break;
    const next = new Set();
    for (const state of active) for (const [matcher, target] of states[state].edges) {
      tick(); if (matcher.test(text[pos])) next.add(target);
    }
    active = next;
    if (startAnchor && !active.size) return false;
  }
  return false;
}

export {compilePattern, matchPattern};
