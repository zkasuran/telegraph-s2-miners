// Parse user constraints, not paper facts. Inclusive years and exclusive
// before/after boundaries remain explicit; conflicting constraints never widen.
export class InvalidDiscoveryRequest extends Error {
  constructor(message) { super(message); this.name = "InvalidDiscoveryRequest"; }
}

export function discoveryDates(question, today) {
  const year = "((?:19|20)\\d{2})", currentYear = Number(today.slice(0, 4));
  let topic = question, fromYear = null, toYear = null;
  const constraints = [];
  const fail = message => { throw new InvalidDiscoveryRequest(message); };
  if (/\b(?:not|except|excluding)\s+(?:published\s+)?(?:in|since|from|after|before|through|until)\s+(?:19|20)\d{2}\b/i.test(question))
    fail("Negated publication-year constraints are not supported by this bounded search.");
  if (/\b(?:19|20)\d{2}-\d{2}(?:-\d{2})?\b/.test(question))
    fail("Supply publication-year constraints; day/month constraints are not supported.");
  const add = (raw, lower, upper) => {
    if (lower !== null) fromYear = fromYear === null ? lower : Math.max(fromYear, lower);
    if (upper !== null) toYear = toYear === null ? upper : Math.min(toYear, upper);
    constraints.push({ phrase: raw.trim(), from_year: lower, to_year: upper });
    return " ";
  };
  // Consume whole ranges before singleton lower bounds (from/since).
  topic = topic.replace(new RegExp(`\\b(?:published\\s+)?between\\s+${year}\\s+and\\s+${year}\\b`, "gi"),
    (raw, a, b) => { if (Number(a) > Number(b)) fail("The publication-year range is reversed."); return add(raw, Number(a), Number(b)); });
  topic = topic.replace(new RegExp(`\\b(?:published\\s+)?from\\s+${year}\\s+(?:to|through|until)\\s+${year}\\b`, "gi"),
    (raw, a, b) => { if (Number(a) > Number(b)) fail("The publication-year range is reversed."); return add(raw, Number(a), Number(b)); });
  topic = topic.replace(new RegExp(`\\b(?:published\\s+)?(in|since|from|after|before|through|until)\\s+${year}\\b`, "gi"),
    (raw, operator, value) => {
      const y = Number(value);
      switch (operator.toLowerCase()) {
        case "in": return add(raw, y, y);
        case "since": case "from": return add(raw, y, null);
        case "after": return add(raw, y + 1, null);
        case "before": return add(raw, null, y - 1);
        case "through": case "until": return add(raw, null, y);
      }
    });
  if (constraints.length && /\bor\b/i.test(topic))
    fail("Alternative publication-year constraints are not supported; supply one range.");
  if (fromYear !== null && (fromYear > currentYear || toYear !== null && fromYear > toYear) || toYear !== null && toYear > currentYear)
    fail("The publication-year constraints conflict or extend into a future year.");
  // A conjunction joining consumed date clauses is not a scholarly search term.
  topic = topic.replace(/\bpublished\s+(?=\s|$)/gi, " ").replace(/\s+and\s*[?.!]*\s*$/i, " ");
  const untilDate = toYear === null ? today : [today, `${toYear}-12-31`].sort()[0];
  return { topic, fromYear, toYear, untilDate, constraints };
}
