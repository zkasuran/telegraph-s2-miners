// Component names and groups come from the actual publisher, never guessed labels.
const norm = value => String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const mentions = (text, name) => name && (` ${norm(text)} `).includes(` ${norm(name)} `);

export function componentScopes(components, context) {
  const text = ` ${norm(context)} `;
  const candidates = [];
  const add = (phrase, scope) => {
    if (!phrase) return;
    const needle = ` ${norm(phrase)} `;
    let from = 0, at;
    while ((at = text.indexOf(needle, from)) !== -1) {
      candidates.push({ start:at, end:at + needle.length - 1, scope });
      from = at + 1;
    }
  };
  for (const group of new Set(components.map(c => c.parent_name).filter(Boolean))) add(group, group);
  for (const c of components) {
    const qualified = c.qualified_name || c.name;
    add(qualified, qualified);
    if (c.name !== qualified) add(c.name, qualified);
  }
  // A fully named child must not also select every sibling or an identically
  // named child of another group. Compare occurrence spans so a separately
  // requested group elsewhere in the question is still respected.
  return [...new Set(candidates.filter(a => !candidates.some(b =>
    b.start <= a.start && b.end >= a.end && b.end - b.start > a.end - a.start)).map(a => a.scope))];
}

export function scopeMatches(name, scopes) {
  return !scopes.length || scopes.some(scope => mentions(name, scope));
}

export function selectedComponents(components, context, hostname = "") {
  const scopes = componentScopes(components, context);
  if (scopes.length) return components.filter(c => scopes.some(scope =>
    norm(scope) === norm(c.qualified_name || c.name) || c.parent_name && norm(scope) === norm(c.parent_name)));
  // The endpoint host supplies scope only when the question names no component.
  return hostname === "api.github.com" ? components.filter(c => c.name === "API Requests") : [];
}

export function componentStateEvidence(updates) {
  const changes = [];
  for (const u of updates) {
    if (!u.effective_at) continue;
    for (const c of u.affected_components) {
      if (typeof c.name !== "string" || c.old_status === c.new_status) continue;
      changes.push({ component: c.name, component_id:c.id || null, at: u.effective_at, previous_status: c.old_status,
        status: c.new_status, update_id: u.id, time_basis: u.effective_time_basis });
    }
  }
  const spans = [];
  const last = new Map();
  for (const change of changes) {
    const previous = last.get(change.component);
    // Only connect consistent, explicitly observed transitions. Ticket closure
    // never substitutes for a missing return-to-operational component update.
    if (previous && previous.status === change.previous_status && previous.status !== "operational" &&
        Date.parse(change.at) > Date.parse(previous.at)) {
      spans.push({ component: change.component, component_id:change.component_id, status: previous.status, start: previous.at, end: change.at,
        start_update_id: previous.update_id, end_update_id: change.update_id,
        seconds: (Date.parse(change.at) - Date.parse(previous.at)) / 1000 });
    }
    last.set(change.component, change);
  }
  return { changes, spans, unclosed: [...last.values()].filter(c => c.status !== "operational") };
}
