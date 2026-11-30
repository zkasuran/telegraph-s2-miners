// Structural facts from the requested response, never generated API content.
// Values, nested payloads, request headers and client IPs are not reproduced.
export function jsonStructure(data) {
  const type = value => value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
  const result = { observation: "valid_json", json_valid: true, top_level_type: type(data) };
  if (data !== null && typeof data === "object" && !Array.isArray(data)) {
    const keys = Object.keys(data);
    // Arbitrary property names can themselves contain unbounded user input.
    const shown = keys.slice(0, 16).filter(key => key.length <= 120);
    result.field_types = Object.fromEntries(shown.map(key => [key, type(data[key])]));
    result.field_count = keys.length;
    result.omitted_field_count = keys.length - shown.length;
  } else if (Array.isArray(data)) result.array_length = data.length;
  return result;
}

export function jsonQuestion(context) {
  // A URL path/query containing "json" is not an instruction to expand output.
  const prose = String(context || "").replace(/https?:\/\/[^\s<>"']+/gi, "");
  return /\b(?:json|payload|schema|content[- ]?type|response\s+(?:body|format))\b/i.test(prose);
}

export function jsonEvidenceSummary(evidence, contentType) {
  let text = ` Response Content-Type: ${contentType || "not supplied"}.`;
  if (evidence.observation === "valid_json") {
    text += ` The response body is valid JSON (${evidence.top_level_type}).`;
    if (evidence.content_type_declares_json === false) text += " Its Content-Type does not declare JSON; this is a separate media-type observation.";
    if (evidence.field_types && Object.keys(evidence.field_types).length) {
      text += ` Top-level fields and types: ${JSON.stringify(evidence.field_types)}.`;
    }
    if (evidence.omitted_field_count) text += ` ${evidence.omitted_field_count} additional field names omitted.`;
    if (evidence.array_length !== undefined) text += ` Array length: ${evidence.array_length}.`;
  } else if (evidence.observation === "non_json_content_type") {
    text += " The server did not declare a JSON content type; the body was not parsed as JSON.";
  } else if (evidence.observation === "empty_response") {
    text += " This HTTP response has no body; JSON validity is not applicable.";
  } else if (evidence.observation === "invalid_json") {
    text += evidence.content_type_declares_json === false
      ? " The bounded response body is not valid JSON, and its Content-Type does not declare JSON. This is not by itself an HTTP or application failure."
      : " The response declared JSON but its bounded body could not be decoded as valid JSON.";
  } else {
    text += " JSON validity could not be established within the bounded response read.";
  }
  return text + " JSON syntax and structure do not establish application correctness.";
}
