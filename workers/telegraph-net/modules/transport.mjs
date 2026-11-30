// Decode request transports only; never infer or supply missing document facts.
const MAX_BODY_BYTES = 6 * 1024 * 1024; // Up to six JSON-escape bytes per source byte.
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
function invalid(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}
function envelope(params) {
  if (params.params !== undefined) {
    let nested = params.params;
    if (typeof nested === "string") {
      try { nested = JSON.parse(nested); }
      catch { throw invalid("params must contain a JSON object"); }
    }
    if (!object(nested)) throw invalid("params must be an object");
    return { ...params, ...nested };
  }
  return params;
}
async function boundedBody(request) {
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) throw invalid("Request body exceeds 6 MiB", 413);
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        await reader.cancel();
        throw invalid("Request body exceeds 6 MiB", 413);
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder().decode(bytes);
}
export async function extractionParams(request, query) {
  let params = envelope(Object.fromEntries(query));
  if (request.method === "POST") {
    const raw = await boundedBody(request);
    if (raw.trim()) {
      const type = (request.headers.get("content-type") || "application/json").split(";")[0].trim().toLowerCase();
      let body;
      if (type === "application/x-www-form-urlencoded") body = Object.fromEntries(new URLSearchParams(raw));
      else {
        // The registered legacy route accepted JSON regardless of its MIME type.
        // Preserve that behavior for callers that send valid JSON as text/plain.
        try { body = JSON.parse(raw); }
        catch { throw invalid("A valid JSON request body is required"); }
        if (!object(body)) throw invalid("The JSON request body must be an object");
      }
      params = { ...params, ...envelope(body) };
    }
  }
  return params;
}
