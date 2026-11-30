// Article identity, permission and abstracts all live in article-meta. Stop at
// its complete closing tag instead of downloading unrelated article body text.
export async function primaryMetadata(response, byteLimit = 65536) {
  if (!response.body) throw new Error('Primary response has no body');
  const reader = response.body.getReader(), decoder = new TextDecoder();
  let text = '', bytes = 0, complete = false;
  try {
    while (bytes < byteLimit) {
      const {done, value} = await reader.read();
      if (done) { complete = true; break; }
      const part = value.subarray(0, byteLimit - bytes);
      bytes += part.length;
      text += decoder.decode(part, {stream: true});
      const end = text.indexOf('</article-meta>');
      if (end >= 0) return {text: text.slice(0, end + '</article-meta>'.length),
        retained_bytes: bytes, byte_limit: byteLimit, metadata_complete: true};
    }
    throw new Error('Complete primary article metadata not found within byte limit');
  } finally {
    // Stream cancellation can stall independently of the fetch abort signal.
    // Cleanup must not hold the source queue after complete metadata or a bound
    // failure; cancellation still closes the unused body asynchronously.
    if (!complete) reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
