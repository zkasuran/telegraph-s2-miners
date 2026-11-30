// These feeds establish current advisories only. An explicit date, requested
// clock time (including timezone), or relative window must not be discarded
// and replaced with a verdict about Date.now(). No historical/future label is
// inferred from the presence or absence of a notice in a current snapshot.
export function assertCurrentTravelRequest(raw, source) {
  const date = /\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?\b|\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+\d{1,2}(?:st|nd|rd|th)?\b|\b\d{1,2}(?:st|nd|rd|th)?\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i;
  const relative = /\b(?:tomorrow|yesterday|tonight|later|ago)\b|\b(?:next|last)\s+\w+|\bthis\s+(?:morning|afternoon|evening)\b|\b(?:on|this)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|weekend)\b|\b(?:in|over)\s+\d+\s*(?:minutes?|hours?|days?|weeks?)\b/i;
  const clock = /\b(?:at|by|after|before|until|from|since)\s+\d{1,2}(?::\d{2})?(?:\s*(?:am|pm|a\.m\.|p\.m\.|EST|EDT|CST|CDT|MST|MDT|PST|PDT|UTC|GMT))\b|\b\d{1,2}:\d{2}\b|\b(?:noon|midnight)\b/i;
  const lifecycle = /\b(?:resumed|reopened)\b|\b(?:was|were)\b[^?]*\b(?:closed|delayed|disrupted|suspended|cancelled|canceled)\b/i;
  if (date.test(raw) || relative.test(raw) || clock.test(raw) || lifecycle.test(raw)) {
    throw Object.assign(new Error(`Only current ${source} advisories are supported; a requested date, time, future/historical window or service-resumption claim is not established by the current snapshot`), { status: 422 });
  }
}
