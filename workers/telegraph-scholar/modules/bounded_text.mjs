// Read a bounded UTF-8 prefix, cancelling the rest instead of buffering a whole
// edition. A limit-reached prefix never implies that a source section is complete.
export async function boundedText(response, limit = 65536) {
  if (!Number.isSafeInteger(limit) || limit < 1) throw new Error("Invalid text byte limit.");
  if (!response.body) throw new Error("Source response has no readable body.");
  const reader = response.body.getReader(), decoder = new TextDecoder();
  let text = "", bytes = 0, complete = false;
  try {
    while (bytes < limit) {
      const {done, value} = await reader.read();
      if (done) { complete = true; break; }
      const retained = value.subarray(0, limit - bytes);
      bytes += retained.byteLength;
      text += decoder.decode(retained, {stream:true});
    }
    text += decoder.decode();
    return {text, retained_bytes:bytes, byte_limit:limit, complete, limit_reached:!complete};
  } finally {
    if (!complete) await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
