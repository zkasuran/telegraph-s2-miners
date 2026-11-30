// One paced retry of a temporary SEC 403. No alternate host, UA or identity.
export async function gentleSEC(url, options, deadline) {
  const first = await fetch(url, options);
  if (first.status !== 403) return first;
  const retry = first.headers.get('retry-after');
  let wait = retry == null ? 1000 : /^\d+(?:\.\d+)?$/.test(retry) ? Math.max(1000, Number(retry) * 1000) : Date.parse(retry) - Date.now();
  wait = Math.max(1000, wait);
  if (!Number.isFinite(wait) || wait > 1500 || Date.now() + wait + 300 >= deadline) return first;
  await first.body?.cancel();
  await new Promise(resolve => setTimeout(resolve, wait));
  if (Date.now() + 100 >= deadline) throw new Error('SEC retry deadline');
  return fetch(url, {...options, signal: AbortSignal.timeout(Math.min(2500, deadline - Date.now()))});
}
