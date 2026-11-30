// Preserve the distinction between current SDK deltas and recorded signer statements.
const array = value => Array.isArray(value) ? value : [];
const text = value => typeof value === "string"
  ? value.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 256) : "";
const status = value => ({ code: text(value?.code), url: text(value?.url), explanation: text(value?.explanation) });

export function ingredientHistory(store, active, signature, assertionMismatch) {
  const deltas = array(store.validation_results?.ingredientDeltas);
  const ingredients = array(active?.ingredients);
  let truncated = deltas.length > 16 || ingredients.length > 16;
  const boundedStatuses = values => {
    const items = array(values);
    if (items.length > 16) truncated = true;
    return items.slice(0, 16).map(status);
  };
  const current = deltas.slice(0, 16).map(delta => ({
    ingredient_assertion_uri: text(delta.ingredientAssertionURI),
    failures: boundedStatuses(delta.validationDeltas?.failure),
    informational: boundedStatuses(delta.validationDeltas?.informational)
  }));
  const recorded = ingredients.slice(0, 16).filter(i => array(i.validation_status).length).map(i => ({
    title: text(i.title), relationship: text(i.relationship),
    active_manifest: text(i.active_manifest),
    state: signature && !assertionMismatch ? "SIGNER_RECORDED" : "UNVERIFIED_RECORD",
    statuses: boundedStatuses(i.validation_status)
  }));
  return {
    scope: "Embedded ingredient history; current SDK validation deltas and separately labelled signer-recorded statuses",
    current_deltas: current,
    signer_recorded: recorded,
    truncated,
    original_ingredient_bytes_fetched: false,
    complete_chain_verified: false,
    limitation: "Active-claim validation does not establish a complete provenance chain; original ingredient bytes were not fetched and recorded statuses are not fresh checks"
  };
}

export function ingredientSummary(history) {
  if (!history) return [];
  const safeCodes = entries => [...new Set(entries.map(s => s.code)
    .filter(c => /^[a-zA-Z][\w.-]{0,99}$/.test(c)))].slice(0, 4);
  const failures = safeCodes(history.current_deltas.flatMap(d => d.failures));
  const recorded = safeCodes(history.signer_recorded.flatMap(d => d.statuses));
  const info = safeCodes(history.current_deltas.flatMap(d => d.informational)
    .filter(s => s.code === "ingredient.unknownProvenance" || s.code === "timeStamp.mismatch"));
  const details = [];
  if (failures.length) details.push(`ingredient SDK findings: ${failures.join(", ")}`);
  if (recorded.length) details.push(`ingredient-recorded statuses (not fresh checks): ${recorded.join(", ")}`);
  if (info.length) details.push(`ingredient SDK notices: ${info.join(", ")}`);
  if (details.length) details.push("complete ingredient provenance is not established");
  return details;
}
