// Retry one observed transient Europe PMC transport timeout, sequentially.
// HTTP errors (especially rate limits) are returned without another request.
export async function sourceFetch(url, options, reads) {
  const retryable = new URL(url).origin === 'https://www.ebi.ac.uk' &&
    new URL(url).pathname.startsWith('/europepmc/webservices/rest/');
  const started = Date.now();
  try { return await fetch(url, options); }
  catch (error) {
    if (!retryable || error.name !== 'TimeoutError') throw error;
    reads.push({url: String(url), status: null, error: error.name,
      fetched_at: new Date().toISOString(), elapsed_ms: Date.now() - started,
      cache_hit: false, attempt: 1, retry: 'one_sequential_timeout_retry', backoff_ms: 1000});
    await new Promise(resolve => setTimeout(resolve, 1000));
    // An aborted signal cannot be reused. Keep the existing six-second bound.
    return fetch(url, {...options, signal: AbortSignal.timeout(6000)});
  }
}
