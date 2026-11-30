// Exact, origin-bound public mastodon.social declarations. No behavioural labels.
const HOST = 'mastodon.social';
const ORIGIN = `https://${HOST}`;
const TTL = 60_000;
const cache = new Map();
const flights = new Map();
let queue = Promise.resolve(), lastStart = 0, cooldownUntil = 0;

export function parseMastodonAccount(subject) {
  const text = String(subject || '').trim();
  const urls = [...text.matchAll(/https?:\/\/[^\s<>"\u201c\u201d]+/gi)];
  // Ignore handle-shaped substrings inside a URL; the whole URL is its selector.
  const outside = text.split('');
  for (const m of urls) for (let i = m.index; i < m.index + m[0].length; i++) outside[i] = ' ';
  const handles = [...outside.join('').matchAll(/(?<![\w@])@?([a-z0-9_]+)@([a-z0-9](?:[a-z0-9.-]*[a-z0-9])?)(?![\w@-])/gi)];
  if (urls.length + handles.length !== 1) return null;
  if (handles.length) {
    if (handles[0][2].toLowerCase() !== HOST) return null;
    if (/[/:%#@]/.test(text[handles[0].index + handles[0][0].length] || '')) return null;
    return { username: handles[0][1].toLowerCase() };
  }
  let token = urls[0][0];
  if (text[urls[0].index - 1] === '(') {
    const close = token.indexOf(')');
    if (close < 0 || !/^[.,;:!?]*$/.test(token.slice(close + 1))) return null;
    token = token.slice(0, close);
  }
  let url, pathname;
  try { url = new URL(token); pathname = decodeURIComponent(url.pathname); } catch { return null; }
  if (url.origin !== ORIGIN || url.username || url.password || url.search || url.hash) return null;
  const m = pathname.match(/^\/(?:@|users\/)([a-z0-9_]+)\/?$/i);
  return m ? { username: m[1].toLowerCase() } : null;
}

function answer(account, reason) {
  return { intent: 'SOCIAL_BOT_DETECTION_GENERAL', account, verdict: 'inconclusive',
    bot_score: null, bot_score_status: 'unavailable: no calibrated probability source',
    summary: `Inconclusive. ${reason}`, signals: [], confidence: null, model: null,
    answered_from: 'no-verifiable-automation-evidence', source: null, sources: [],
    as_of: new Date().toISOString() };
}

async function jsonBody(response) {
  const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') throw new Error('Public account response is not JSON');
  const reader = response.body.getReader();
  const chunks = []; let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 96_000) throw new Error('Public account response too large');
      chunks.push(value);
    }
  } finally { await reader.cancel(); }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}

async function lookup(username) {
  const hit = cache.get(username);
  if (hit && Date.now() - hit.time < TTL) return hit.value;
  if (flights.has(username)) return flights.get(username);
  if (flights.size >= 32) throw new Error('Public source request queue is full');
  const task = queue.catch(() => {}).then(async () => {
    if (Date.now() < cooldownUntil) throw new Error('Public source rate-limit cooldown');
    const wait = 1000 - (Date.now() - lastStart);
    if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
    lastStart = Date.now();
    const url = new URL(`${ORIGIN}/api/v1/accounts/lookup`);
    url.searchParams.set('acct', username);
    const response = await fetch(url, {
      headers: { 'User-Agent': 'zkasuran-Telegraph-S2-social-bot/39 (+https://github.com/zkasuran/telegraph-catalog-miners; public bot declarations)', Accept: 'application/json' },
      redirect: 'manual', signal: AbortSignal.timeout(6000)
    });
    if (!response.ok) {
      if ([403, 429, 503].includes(response.status)) {
        const retry = response.headers.get('retry-after');
        const deadline = /^\d+$/.test(retry || '') ? Date.now() + Number(retry) * 1000 : Date.parse(retry || '');
        cooldownUntil = Math.max(Date.now() + 60_000, Number.isFinite(deadline) ? deadline : 0);
      }
      await response.body?.cancel();
      throw new Error(`Public account HTTP ${response.status}`);
    }
    const data = await jsonBody(response);
    // Local account only: never use a cached remote account's domain/type as proof.
    if (typeof data.id !== 'string' || !/^[1-9][0-9]{0,29}$/.test(data.id) ||
        typeof data.username !== 'string' || !/^[a-z0-9_]+$/i.test(data.username) ||
        data.username.toLowerCase() !== username || data.acct !== data.username ||
        data.url !== `${ORIGIN}/@${data.username}` ||
        ![`${ORIGIN}/users/${data.username}`, `${ORIGIN}/ap/users/${data.id}`].includes(data.uri) ||
        typeof data.bot !== 'boolean' || data.group !== false || data.suspended === true || data.moved) {
      throw new Error('Public account identity or bot declaration could not be validated');
    }
    const value = { id: data.id, username: data.username, bot: data.bot,
      profile_url: data.url, actor_uri: data.uri, source_url: url.href,
      observed_at: new Date().toISOString() };
    if (cache.size >= 256) cache.delete(cache.keys().next().value);
    cache.set(username, { time: Date.now(), value });
    return value;
  });
  queue = task;
  flights.set(username, task);
  try { return await task; } finally { flights.delete(username); }
}

export async function sourceMastodonDetect(subject) {
  const account = String(subject || '').trim();
  // Unsupported inputs continue to the existing Wikimedia resolver.
  if (!account.toLowerCase().includes(HOST)) return null;
  const parsed = parseMastodonAccount(account);
  if (!parsed) return answer(account, 'Supply one unambiguous mastodon.social account URL or fully qualified handle. No declaration was established.');
  let observation;
  try { observation = await lookup(parsed.username); }
  catch (error) {
    const result = answer(account, 'The public Mastodon account declaration could not be read or validated at this time.');
    result.source_error = String(error.message || error).slice(0, 160);
    return result;
  }
  const result = answer(account, 'The checked account has no bot flag. Absence of a self-declared flag does not establish human operation.');
  result.source = observation.source_url;
  result.sources = [observation.source_url];
  result.source_as_of = observation.observed_at;
  result.profile_url = observation.profile_url;
  result.answered_from = 'public-Mastodon-account-declaration';
  result.evidence = { account_name: observation.username, account_id: observation.id,
    project: HOST, declared_bot: observation.bot, actor_uri: observation.actor_uri,
    source_url: observation.source_url, observed_at: observation.observed_at,
    scope: 'Self-declared bot flag: may perform automated actions, may be unmonitored, or identifies as a robot. No behavioural probability, activity or maliciousness finding.' };
  result.signals = [
    `${HOST} account ${observation.username} (account ID ${observation.id}): self-declared bot flag ${observation.bot ? 'present' : 'absent'}.`,
    `Public source: ${observation.source_url}; observed at ${observation.observed_at}.`,
    'The flag is an account declaration, not proof of current automation or maliciousness. Absence of this flag does not prove human operation.'
  ];
  if (observation.bot) {
    result.verdict = 'bot';
    result.summary = `Bot declaration present. ${HOST} account ${observation.username} (ID ${observation.id}) has the public self-declared bot flag. This can mean automated actions, an unmonitored account, or identifying as a robot; it does not establish current behaviour or maliciousness. Source: ${observation.source_url}.`;
  }
  return result;
}
