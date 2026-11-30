// Short-lived HTTP source cache, never Workers KV. Original fetch times retained.
const TTL = 300000;
const LIMIT = 256 * 1024;
const ORIGIN = 'https://telegraph-ship.margyn.workers.dev/__sla-source-cache/v1';
const allowed = url => url === 'https://github.com/upptime/upptime/commits/master/history/summary.json.atom'
  || /^https:\/\/raw\.githubusercontent\.com\/upptime\/upptime\/[a-f0-9]{40}\/history\/(?:summary\.json|google\.yml|wikipedia\.yml|hacker-news\.yml)$/.test(url)
  || /^https:\/\/github\.com\/upptime\/upptime\/commits\/master\/history\/summary\.json\.atom\?until=\d{4}-\d{2}-\d{2}T23%3A59%3A59Z$/.test(url)
  || /^https:\/\/api\.github\.com\/repos\/upptime\/upptime\/commits\?path=history\/summary\.json&per_page=1&since=\d{4}-\d{2}-\d{2}T00:00:00Z&until=\d{4}-\d{2}-\d{2}T23:59:59Z$/.test(url)
  || url === 'https://github.com/levonk/status/commits/main/history/summary.json.atom'
   || /^https:\/\/raw\.githubusercontent\.com\/levonk\/status\/[a-f0-9]{40}\/(?:history\/(?:summary\.json|(?:git-hub-api|git-hub|instagram|tik-tok|you-tube|telegram|amazon-web-services|google-dns-8-8-8-8|discord|devin-api|open-router-api|open-ai-api|moonshot-api|z-ai-api|deep-seek-api|meta-ai-api-llama|oracle-cloud|google-cloud|microsoft-azure|cloudflare-dns-1-1-1-1|cloudflare-api|x-twitter|telegram-bot-api|google-drive|gmail|google-voice|google-sheets|google-docs|google-workspace|live-kit-cloud|n8n-cloud|go-high-level)\.yml)|\.upptimerc\.yml|README\.md)$/.test(url);

export function createSourceCache(networkGet, { clock = () => Date.now(), store = globalThis.caches?.default } = {}) {
  const pending = new Map(), receipts = new Map();
  function checked(text, validate) {
    if (typeof text !== 'string' || new TextEncoder().encode(text).length > LIMIT) throw new Error('Invalid cached source size');
    validate(text);
    return text;
  }
  async function read(url, validate) {
    const key = new Request(ORIGIN + '?url=' + encodeURIComponent(url));
    if (store) {
      try {
        const response = await store.match(key);
        if (response) {
          const bytes = await response.arrayBuffer();
          if (bytes.byteLength > LIMIT * 2) throw new Error('Cache envelope too large');
          const saved = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
          const age = clock() - saved.fetched_at;
          if (saved.url !== url || !Number.isSafeInteger(saved.fetched_at) || age < 0 || age >= TTL) throw new Error('Invalid cache identity or age');
          const text = checked(saved.text, validate);
          receipts.set(url, saved.fetched_at);
          return text;
        }
      } catch {
        // Optional cache failure or invalid cache is never a source fact.
      }
    }
    const text = checked(await networkGet(url), validate), fetched_at = clock();
    receipts.set(url, fetched_at);
    if (store) {
      try {
        await store.put(key, new Response(JSON.stringify({ url, text, fetched_at }), {
          headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=300' },
        }));
      } catch { /* Cache API is optional; a verified network response remains usable. */ }
    }
    return text;
  }
  const get = async (url, validate = () => {}) => {
    if (!allowed(url)) throw new Error('Unsupported source cache URL');
    if (!pending.has(url)) pending.set(url, read(url, validate));
    const task = pending.get(url);
    try { return checked(await task, validate); }
    finally { if (pending.get(url) === task) pending.delete(url); }
  };
  get.fetchedAt = url => receipts.get(url);
  return get;
}
