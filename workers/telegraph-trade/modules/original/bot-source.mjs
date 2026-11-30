// Query-target parser repair from generation 17's downloaded deployed/original/bot-source.mjs.
// Fetched local/global registry declarations only; no inferred probabilities.
import contributionsAliases from './contributions-aliases.json';
import { sourceMastodonDetect } from './mastodon-source.mjs';
const SITES = {
  'en.wikipedia.org': { label: 'English Wikipedia', prefixes: ['User'], canonical: 'User' },
  'commons.wikimedia.org': { label: 'Wikimedia Commons', prefixes: ['User'], canonical: 'User' },
  'de.wikipedia.org': { label: 'German Wikipedia', prefixes: ['User', 'Benutzer', 'Benutzerin'], canonical: 'Benutzer' },
  'fr.wikipedia.org': { label: 'French Wikipedia', prefixes: ['User', 'Utilisateur', 'Utilisatrice'], canonical: 'Utilisateur' },
  'es.wikipedia.org': { label: 'Spanish Wikipedia', prefixes: ['User', 'Usuario', 'Usuaria'], canonical: 'Usuario' },
  'it.wikipedia.org': { label: 'Italian Wikipedia', prefixes: ['User', 'Utente'], canonical: 'Utente' },
  'pt.wikipedia.org': { label: 'Portuguese Wikipedia', prefixes: ['User', 'Usuário(a)', 'Usuário', 'Usuária', 'Utilizador', 'Utilizador(a)', 'Utilizadora'], canonical: 'Usuário(a)' },
  'nl.wikipedia.org': { label: 'Dutch Wikipedia', prefixes: ['User', 'Gebruiker'], canonical: 'Gebruiker' },
  'www.wikidata.org': { label: 'Wikidata', prefixes: ['User'], canonical: 'User' },
  'meta.wikimedia.org': { label: 'Meta-Wiki', prefixes: ['User'], canonical: 'User' },
  'species.wikimedia.org': { label: 'Wikispecies', prefixes: ['User'], canonical: 'User' },
  'ru.wikipedia.org': { label: 'Википедия', prefixes: ['User', 'Участник', 'U', 'У', 'Участница'], canonical: 'Участник' },
  'ja.wikipedia.org': { label: 'Wikipedia', prefixes: ['User', '利用者'], canonical: '利用者' },
  'pl.wikipedia.org': { label: 'Wikipedia', prefixes: ['User', 'Wikipedysta', 'Wikipedystka'], canonical: 'Wikipedysta' },
  'zh.wikipedia.org': { label: 'Wikipedia', prefixes: ['User', 'U', '使用者', '用戶', '用户'], canonical: 'User' },
  'sv.wikipedia.org': { label: 'Wikipedia', prefixes: ['User', 'Användare'], canonical: 'Användare' },
  'en.wiktionary.org': { label: 'Wiktionary', prefixes: ['User'], canonical: 'User' },
  'en.wikibooks.org': { label: 'Wikibooks', prefixes: ['User'], canonical: 'User' },
  'en.wikisource.org': { label: 'Wikisource', prefixes: ['User'], canonical: 'User' },
  'en.wikiversity.org': { label: 'Wikiversity', prefixes: ['User'], canonical: 'User' },
  'en.wikivoyage.org': { label: 'Wikivoyage', prefixes: ['User'], canonical: 'User' },
  'fr.wiktionary.org': { label: 'Wiktionnaire', prefixes: ['User', 'Utilisateur', 'Utilisatrice'], canonical: 'Utilisateur' },
  'de.wikisource.org': { label: 'Wikisource', prefixes: ['User', 'Benutzer', 'Benutzerin'], canonical: 'Benutzer' },
  'fr.wikibooks.org': { label: 'Wikilivres', prefixes: ['User', 'Utilisateur', 'Utilisatrice'], canonical: 'Utilisateur' }
};
// g23: exact desktop project identities and User aliases from retained siteinfo.
Object.assign(SITES, {
  "ar.wikipedia.org": {
    "label": "ويكيبيديا",
    "prefixes": [
      "User",
      "مستخدم",
      "مستخدمة"
    ],
    "canonical": "مستخدم"
  },
  "hi.wikipedia.org": {
    "label": "विकिपीडिया",
    "prefixes": [
      "User",
      "सदस्य",
      "U",
      "स"
    ],
    "canonical": "सदस्य"
  },
  "ko.wikipedia.org": {
    "label": "위키백과",
    "prefixes": [
      "User",
      "사용자",
      "사"
    ],
    "canonical": "사용자"
  },
  "tr.wikipedia.org": {
    "label": "Vikipedi",
    "prefixes": [
      "User",
      "Kullanıcı",
      "K"
    ],
    "canonical": "Kullanıcı"
  },
  "id.wikipedia.org": {
    "label": "Wikipedia",
    "prefixes": [
      "User",
      "Pengguna"
    ],
    "canonical": "Pengguna"
  },
  "cs.wikipedia.org": {
    "label": "Wikipedie",
    "prefixes": [
      "User",
      "Wikipedista",
      "Redaktor",
      "Uživatel",
      "Užívateľ",
      "Užívateľka",
      "Wikipedistka"
    ],
    "canonical": "Wikipedista"
  },
  "fi.wikipedia.org": {
    "label": "Wikipedia",
    "prefixes": [
      "User",
      "Käyttäjä"
    ],
    "canonical": "Käyttäjä"
  },
  "no.wikipedia.org": {
    "label": "Wikipedia",
    "prefixes": [
      "User",
      "Bruker"
    ],
    "canonical": "Bruker"
  }
});
const MOBILE_HOSTS = {
  'en.m.wikipedia.org': 'en.wikipedia.org',
  'commons.m.wikimedia.org': 'commons.wikimedia.org',
  'de.m.wikipedia.org': 'de.wikipedia.org',
  'fr.m.wikipedia.org': 'fr.wikipedia.org',
  // Exact aliases verified by public redirect, siteinfo server and project wikiid.
  'es.m.wikipedia.org': 'es.wikipedia.org',
  'it.m.wikipedia.org': 'it.wikipedia.org',
  'pt.m.wikipedia.org': 'pt.wikipedia.org',
  'nl.m.wikipedia.org': 'nl.wikipedia.org',
  'm.wikidata.org': 'www.wikidata.org',
  'meta.m.wikimedia.org': 'meta.wikimedia.org',
  'species.m.wikimedia.org': 'species.wikimedia.org',
  'ru.m.wikipedia.org': 'ru.wikipedia.org',
  'ja.m.wikipedia.org': 'ja.wikipedia.org',
  'pl.m.wikipedia.org': 'pl.wikipedia.org',
  'zh.m.wikipedia.org': 'zh.wikipedia.org',
  'sv.m.wikipedia.org': 'sv.wikipedia.org',
  'en.m.wiktionary.org': 'en.wiktionary.org',
  'en.m.wikibooks.org': 'en.wikibooks.org',
  'en.m.wikisource.org': 'en.wikisource.org',
  'en.m.wikiversity.org': 'en.wikiversity.org',
  'en.m.wikivoyage.org': 'en.wikivoyage.org',
  'fr.m.wiktionary.org': 'fr.wiktionary.org',
  'de.m.wikisource.org': 'de.wikisource.org',
  'fr.m.wikibooks.org': 'fr.wikibooks.org',
  // g25: exact aliases confirmed by HTTPS redirect, canonical server and wikiid.
  'ar.m.wikipedia.org': 'ar.wikipedia.org',
  'hi.m.wikipedia.org': 'hi.wikipedia.org',
  'ko.m.wikipedia.org': 'ko.wikipedia.org',
  'tr.m.wikipedia.org': 'tr.wikipedia.org',
  'id.m.wikipedia.org': 'id.wikipedia.org',
  'cs.m.wikipedia.org': 'cs.wikipedia.org',
  'fi.m.wikipedia.org': 'fi.wikipedia.org',
  'no.m.wikipedia.org': 'no.wikipedia.org'
};
// Exact Special namespace / Contributions aliases from fresh public siteinfo.
// These are account identifiers, never a basis for inferring automation.
const CONTRIBUTIONS = JSON.parse(contributionsAliases);
// g23: exact Special/Contributions aliases; no account facts are embedded.
Object.assign(CONTRIBUTIONS, {
  "ar.wikipedia.org": {
    "prefixes": [
      "Special",
      "خاص"
    ],
    "aliases": [
      "مساهمات",
      "Contributions",
      "Contribs"
    ]
  },
  "hi.wikipedia.org": {
    "prefixes": [
      "Special",
      "विशेष"
    ],
    "aliases": [
      "योगदान",
      "Contributions",
      "Contribs"
    ]
  },
  "ko.wikipedia.org": {
    "prefixes": [
      "Special",
      "특수",
      "특",
      "특수기능"
    ],
    "aliases": [
      "기여",
      "기여목록",
      "Contributions",
      "Contribs"
    ]
  },
  "tr.wikipedia.org": {
    "prefixes": [
      "Special",
      "Özel"
    ],
    "aliases": [
      "Katkılar",
      "Contributions",
      "Contribs"
    ]
  },
  "id.wikipedia.org": {
    "prefixes": [
      "Special",
      "Istimewa"
    ],
    "aliases": [
      "Kontribusi_pengguna",
      "KontribusiPengguna",
      "Kontribusi",
      "Contributions",
      "Contribs"
    ]
  },
  "cs.wikipedia.org": {
    "prefixes": [
      "Special",
      "Speciální"
    ],
    "aliases": [
      "Příspěvky",
      "Prispevky",
      "Príspevky",
      "Contributions",
      "Contribs"
    ]
  },
  "fi.wikipedia.org": {
    "prefixes": [
      "Special",
      "Toiminnot"
    ],
    "aliases": [
      "Muokkaukset",
      "Contributions",
      "Contribs"
    ]
  },
  "no.wikipedia.org": {
    "prefixes": [
      "Special",
      "Spesial"
    ],
    "aliases": [
      "Bidrag",
      "Bidrag",
      "Contributions",
      "Contribs"
    ]
  }
});
// g30: prevalidated project metadata, following the existing exact-host snapshot
// pattern above. Siteinfo and complete mobile API redirects freshly verified
// 2026-11-09; out/prevalidated-projects.json binds all source bytes and timestamps.
// Only URL/namespace metadata is embedded. Account identity, flags and observation
// time still come from a live registry read with the unchanged 60-second cache.
const PREVALIDATED_PROJECTS = {
  'uk.wikipedia.org': {
    mobile: 'uk.m.wikipedia.org', wikiid: 'ukwiki',
    site: { label: 'Вікіпедія', prefixes: ['Користувач', 'User', 'Користувачка', 'Участник'], canonical: 'Користувач' },
    special: { prefixes: ['Спеціальна', 'Special', 'Служебная', 'Спеціальні'], aliases: ['Contributions', 'Внесок', 'Вклад', 'Contribs'] }
  },
  'he.wikipedia.org': {
    mobile: 'he.m.wikipedia.org', wikiid: 'hewiki',
    site: { label: 'ויקיפדיה', prefixes: ['משתמש', 'User', 'U', 'מש', 'משתמשת'], canonical: 'משתמש' },
    special: { prefixes: ['מיוחד', 'Special', 'מי'], aliases: ['Contributions', 'תרומות', 'תרומות_המשתמש', 'Contribs'] }
  },
  'fa.wikipedia.org': {
    mobile: 'fa.m.wikipedia.org', wikiid: 'fawiki',
    site: { label: 'ویکی‌پدیا', prefixes: ['کاربر', 'User', 'كاربر'], canonical: 'کاربر' },
    special: { prefixes: ['ویژه', 'Special'], aliases: ['Contributions', 'مشارکت‌ها', 'Contribs'] }
  },
  'simple.wikipedia.org': {
    mobile: 'simple.m.wikipedia.org', wikiid: 'simplewiki',
    site: { label: 'Wikipedia', prefixes: ['User'], canonical: 'User' },
    special: { prefixes: ['Special'], aliases: ['Contributions', 'Contribs'] }
  },
  'da.wikipedia.org': {
    mobile: 'da.m.wikipedia.org', wikiid: 'dawiki',
    site: { label: 'Wikipedia', prefixes: ['Bruger', 'User'], canonical: 'Bruger' },
    special: { prefixes: ['Speciel', 'Special'], aliases: ['Contributions', 'Bidrag', 'Contribs'] }
  },
  'ca.wikipedia.org': {
    mobile: 'ca.m.wikipedia.org', wikiid: 'cawiki',
    site: { label: 'Viquipèdia', prefixes: ['Usuari', 'User', 'Usuària', 'Utilisator'], canonical: 'Usuari' },
    special: { prefixes: ['Especial', 'Special'], aliases: ['Contributions', 'Contribucions', 'Contribs'] }
  },
  'hu.wikipedia.org': {
    mobile: 'hu.m.wikipedia.org', wikiid: 'huwiki',
    site: { label: 'Wikipédia', prefixes: ['Szerkesztő', 'User'], canonical: 'Szerkesztő' },
    special: { prefixes: ['Speciális', 'Special'], aliases: ['Contributions', 'Szerkesztő_közreműködései', 'Contribs'] }
  },
  'ro.wikipedia.org': {
    mobile: 'ro.m.wikipedia.org', wikiid: 'rowiki',
    site: { label: 'Wikipedia', prefixes: ['Utilizator', 'User'], canonical: 'Utilizator' },
    special: { prefixes: ['Special'], aliases: ['Contributions', 'Contribuții', 'Contribs'] }
  }
};
for (const [host, project] of Object.entries(PREVALIDATED_PROJECTS)) {
  SITES[host] = project.site;
  MOBILE_HOSTS[project.mobile] = host;
  CONTRIBUTIONS[host] = project.special;
}
const UA = 'zkasuran-Telegraph-S2-social-bot/36.0 (+https://github.com/zkasuran/telegraph-catalog-miners; public bot-group lookup)';
const CACHE_MS = 60_000;
const cache = new Map();
const inFlight = new Map();
let lastSourceStart = 0;
let sourceQueue = Promise.resolve();

function accountUrl(value, allowShort = true) {
  let subject = String(value || '').trim();
  // Accept a single schemeless account link only on an already reviewed
  // desktop project. This restores HTTPS notation, not a project guess.
  const short = /^(?:\/\/)?([a-z0-9.-]+)(\/(?:wiki\/|w\/index\.php\?)[^\s<>"\\\u0000-\u001f\u007f]+)$/i.exec(subject);
  if (allowShort && short && subject.length <= 2048 && Object.hasOwn(SITES, short[1].toLowerCase())) {
    subject = 'https://' + short[1].toLowerCase() + short[2];
  }
  // Count complete URL tokens before unwrapping; never choose between accounts.
  const matches = [...subject.matchAll(/https?:\/\/[^\s<>"\u201c\u201d]+/gi)];
  if (matches.length !== 1) return null;
  let token = matches[0][0];
  if (subject[matches[0].index - 1] === '(') {
    // Markdown destinations and parenthesized URLs have an explicit boundary.
    // Balance parentheses inside the URL (e.g. Portuguese Usuário(a)), removing
    // only the enclosing close. Never strip punctuation from an unwrapped name.
    let depth = 0, close = -1;
    for (let i = 0; i < token.length; i++) {
      if (token[i] === '(') depth++;
      else if (token[i] === ')') {
        if (depth === 0) { close = i; break; }
        depth--;
      }
    }
    if (close < 0 || !/^[.,;:!?]*$/.test(token.slice(close + 1))) return null;
    token = token.slice(0, close);
  }
  let url;
  try { url = new URL(token); } catch { return null; }
  if (url.protocol !== 'https:' || url.port || url.username || url.password) return null;
  return url;
}

export function parseWikiAccount(value, discoveredSite = null) {
  const url = accountUrl(value);
  if (!url) return null;
  const host = Object.hasOwn(MOBILE_HOSTS, url.hostname) ? MOBILE_HOSTS[url.hostname] : url.hostname;
  // Fresh siteinfo may add account-identifying User talk aliases on known hosts.
  const site = discoveredSite || (Object.hasOwn(SITES, host) ? SITES[host] : null);
  if (!site || url.protocol !== 'https:' || url.port || url.username || url.password) return null;
  let title;
  try {
    if (url.pathname.startsWith('/wiki/')) title = decodeURIComponent(url.pathname.slice(6));
    else if (url.pathname === '/w/index.php' && url.searchParams.getAll('title').length === 1) title = url.searchParams.get('title');
    else return null;
  } catch { return null; }
  const colon = title?.indexOf(':') ?? -1;
  if (colon < 0) return null;
  const namespace = title.slice(0, colon).replace(/_/g, ' ').toLowerCase();
  let accountTitle = title.slice(colon + 1);
  if (!site.prefixes.some(p => p.replace(/_/g, ' ').toLowerCase() === namespace)) {
    const special = Object.hasOwn(CONTRIBUTIONS, host) ? CONTRIBUTIONS[host] : site.special;
    const slash = accountTitle.indexOf('/');
    if (!special || !special.prefixes.some(p => p.replace(/_/g, ' ').toLowerCase() === namespace)) return null;
    const specialName = slash < 0 ? accountTitle : accountTitle.slice(0, slash);
    if (!special.aliases.some(a => a.replace(/_/g, ' ').toLowerCase() === specialName.replace(/_/g, ' ').toLowerCase())) return null;
    if (slash < 0) {
      // Official Contributions form URLs identify the account in one query target.
      // Never select the first of duplicate targets, or combine path/query accounts.
      const targets = url.searchParams.getAll('target');
      if (targets.length !== 1) return null;
      accountTitle = targets[0];
    } else {
      if (url.searchParams.has('target')) return null;
      accountTitle = accountTitle.slice(slash + 1);
    }
  }
  // MediaWiki's canonical title uses one space for a run of ASCII space and
  // underscore. Keep internal letter case and the exact registry identity check.
  const name = accountTitle.replace(/[ _]+/g, ' ').normalize('NFC').trim();
  // Subpages and pipe/control characters must never select another account.
  if (!name || name.length > 255 || /[|/#\[\]{}<>\u0000-\u001f\u007f]/.test(name)) return null;
  return { name, host, label: site.label,
    url: `https://${host}/wiki/${site.canonical}:${encodeURIComponent(name.replace(/ /g, '_'))}` };
}

function result(account, reason) {
  return {
    intent: 'SOCIAL_BOT_DETECTION_GENERAL', account,
    verdict: 'inconclusive', bot_score: null,
    bot_score_status: 'unavailable: no calibrated probability source',
    summary: `Inconclusive. ${reason}`, signals: [], confidence: null,
    answered_from: 'no-verifiable-automation-evidence', model: null,
    source: null, sources: [], as_of: new Date().toISOString()
  };
}

async function readRegistry(response) {
  if (!response.ok) throw new Error(`Public registry HTTP ${response.status}`);
  const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') throw new Error('Public registry response is not JSON');
  const reader = response.body.getReader();
  const chunks = []; let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 96_000) throw new Error('Public registry response too large');
      chunks.push(value);
    }
  } finally { await reader.cancel(); }
  const bytes = new Uint8Array(size); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}

async function fetchSourceResponse(url) {
  // Metadata, redirect validation and account reads share source-start spacing.
  const wait = 1000 - (Date.now() - lastSourceStart);
  if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
  lastSourceStart = Date.now();
  return fetch(url, {
    headers: { 'User-Agent': UA, accept: 'application/json' },
    signal: AbortSignal.timeout(6000), redirect: 'manual'
  });
}

async function fetchRegistry(url) {
  return readRegistry(await fetchSourceResponse(url));
}

async function lookup(parsed) {
  const { name, host } = parsed;
  // Mobile aliases share the canonical project's cache; different projects never do.
  const key = `${host}:${name}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.time < CACHE_MS) return hit.value;
  if (inFlight.has(key)) return inFlight.get(key);
  const task = sourceQueue.catch(() => {}).then(async () => {
    const url = new URL(`https://${host}/w/api.php`);
    for (const [k, value] of Object.entries({
      action: 'query', list: 'users', meta: 'globaluserinfo', ususers: name, guiuser: name,
      usprop: 'groups|editcount|registration|centralids', guiprop: 'groups',
      format: 'json', formatversion: '2', maxlag: '5'
    })) url.searchParams.set(k, value);
    // No retry or cache of upstream errors; source failures never become labels.
    const data = await fetchRegistry(url);
    const users = data?.query?.users;
    if (data.error || !Array.isArray(users) || users.length !== 1) throw new Error('Invalid public registry response');
    const user = users[0];
    if (user.invalid || user.missing || !Number.isSafeInteger(user.userid) || user.userid <= 0) {
      return { user: null, url: url.href, observed_at: new Date().toISOString() };
    }
    const returnedName = String(user.name || '').replace(/_/g, ' ').normalize('NFC');
    const expectedName = name[0].toUpperCase() + name.slice(1);
    if (returnedName !== name && returnedName !== expectedName) throw new Error('Registry returned a different account');
    if (!Array.isArray(user.groups) || !user.groups.every(group => typeof group === 'string')) throw new Error('Registry groups missing');
    const value = { user, url: url.href, observed_at: new Date().toISOString() };
    const centralId = user.centralids?.CentralAuth;
    if (!user.groups.includes('bot') && user.attachedlocal?.CentralAuth === true && Number.isSafeInteger(centralId) && centralId > 0) {
      try {
        const globalUser = data?.query?.globaluserinfo;
        if (!globalUser || globalUser.missing || globalUser.id !== centralId || globalUser.name !== user.name ||
            !Array.isArray(globalUser.groups) || !globalUser.groups.every(group => typeof group === 'string')) {
          throw new Error('Global registry identity or groups could not be validated');
        }
        value.global = { user: globalUser, url: url.href, observed_at: value.observed_at };
      } catch (error) {
        // Preserve valid local evidence, but never use an unvalidated global identity.
        value.global_error = String(error.message || error).slice(0, 160);
      }
    }
    if (!value.global_error) {
      if (cache.size >= 200) cache.clear();
      cache.set(key, { time: Date.now(), value });
    }
    return value;
  });
  sourceQueue = task;
  inFlight.set(key, task);
  try { return await task; } finally { inFlight.delete(key); }
}

// Public SiteMatrix snapshot; active public projects only.
// Source: https://meta.wikimedia.org/w/api.php?action=sitematrix&format=json&formatversion=2&maxlag=5; fetched 2026-11-09T01:56:39.045176+00:00; sha256 855a17ab7f5131e212f747e8f6ec33fac76ddda196b3d2cb775e758438f80ec9.
const OFFICIAL_PROJECTS = {"ab.wikipedia.org": "abwiki", "abstract.wikipedia.org": "abstractwiki", "ace.wikipedia.org": "acewiki", "ady.wikipedia.org": "adywiki", "af.wikibooks.org": "afwikibooks", "af.wikipedia.org": "afwiki", "af.wiktionary.org": "afwiktionary", "als.wikipedia.org": "alswiki", "alt.wikipedia.org": "altwiki", "am.wikipedia.org": "amwiki", "am.wiktionary.org": "amwiktionary", "ami.wikipedia.org": "amiwiki", "an.wikipedia.org": "anwiki", "an.wiktionary.org": "anwiktionary", "ang.wikipedia.org": "angwiki", "ang.wiktionary.org": "angwiktionary", "ann.wikipedia.org": "annwiki", "anp.wikipedia.org": "anpwiki", "ar.wikibooks.org": "arwikibooks", "ar.wikimedia.org": "arwikimedia", "ar.wikipedia.org": "arwiki", "ar.wikisource.org": "arwikisource", "ar.wikiversity.org": "arwikiversity", "ar.wiktionary.org": "arwiktionary", "arc.wikipedia.org": "arcwiki", "ary.wikipedia.org": "arywiki", "arz.wikipedia.org": "arzwiki", "as.wikipedia.org": "aswiki", "as.wikisource.org": "aswikisource", "ast.wikipedia.org": "astwiki", "ast.wiktionary.org": "astwiktionary", "atj.wikipedia.org": "atjwiki", "av.wikipedia.org": "avwiki", "avk.wikipedia.org": "avkwiki", "awa.wikipedia.org": "awawiki", "ay.wikipedia.org": "aywiki", "ay.wiktionary.org": "aywiktionary", "az.wikibooks.org": "azwikibooks", "az.wikipedia.org": "azwiki", "az.wikisource.org": "azwikisource", "az.wiktionary.org": "azwiktionary", "azb.wikipedia.org": "azbwiki", "ba.wikibooks.org": "bawikibooks", "ba.wikipedia.org": "bawiki", "ban.wikipedia.org": "banwiki", "ban.wikisource.org": "banwikisource", "bar.wikipedia.org": "barwiki", "bat-smg.wikipedia.org": "bat_smgwiki", "bbc.wikipedia.org": "bbcwiki", "bcl.wikipedia.org": "bclwiki", "bcl.wikisource.org": "bclwikisource", "bcl.wiktionary.org": "bclwiktionary", "bd.wikimedia.org": "bdwikimedia", "bdr.wikipedia.org": "bdrwiki", "be-tarask.wikipedia.org": "be_x_oldwiki", "be.wikibooks.org": "bewikibooks", "be.wikimedia.org": "bewikimedia", "be.wikipedia.org": "bewiki", "be.wikisource.org": "bewikisource", "be.wiktionary.org": "bewiktionary", "beta.wikiversity.org": "betawikiversity", "bew.wikipedia.org": "bewwiki", "bew.wiktionary.org": "bewwiktionary", "bg.wikibooks.org": "bgwikibooks", "bg.wikipedia.org": "bgwiki", "bg.wikisource.org": "bgwikisource", "bg.wiktionary.org": "bgwiktionary", "bh.wikipedia.org": "bhwiki", "bi.wikipedia.org": "biwiki", "bjn.wikipedia.org": "bjnwiki", "bjn.wiktionary.org": "bjnwiktionary", "blk.wikipedia.org": "blkwiki", "blk.wiktionary.org": "blkwiktionary", "bm.wikipedia.org": "bmwiki", "bn.wikibooks.org": "bnwikibooks", "bn.wikipedia.org": "bnwiki", "bn.wikisource.org": "bnwikisource", "bn.wikivoyage.org": "bnwikivoyage", "bn.wiktionary.org": "bnwiktionary", "bo.wikipedia.org": "bowiki", "bol.wikipedia.org": "bolwiki", "bpy.wikipedia.org": "bpywiki", "br.wikimedia.org": "brwikimedia", "br.wikipedia.org": "brwiki", "br.wikisource.org": "brwikisource", "br.wiktionary.org": "brwiktionary", "bs.wikibooks.org": "bswikibooks", "bs.wikipedia.org": "bswiki", "bs.wikisource.org": "bswikisource", "btm.wikipedia.org": "btmwiki", "btm.wiktionary.org": "btmwiktionary", "bug.wikipedia.org": "bugwiki", "bxr.wikipedia.org": "bxrwiki", "ca.wikibooks.org": "cawikibooks", "ca.wikimedia.org": "cawikimedia", "ca.wikipedia.org": "cawiki", "ca.wikisource.org": "cawikisource", "ca.wiktionary.org": "cawiktionary", "cbk-zam.wikipedia.org": "cbk_zamwiki", "cdo.wikipedia.org": "cdowiki", "ce.wikipedia.org": "cewiki", "ceb.wikipedia.org": "cebwiki", "ch.wikipedia.org": "chwiki", "chr.wikipedia.org": "chrwiki", "chr.wiktionary.org": "chrwiktionary", "chy.wikipedia.org": "chywiki", "ckb.wikipedia.org": "ckbwiki", "ckb.wiktionary.org": "ckbwiktionary", "co.wikimedia.org": "cowikimedia", "co.wikipedia.org": "cowiki", "co.wiktionary.org": "cowiktionary", "commons.wikimedia.org": "commonswiki", "crh.wikipedia.org": "crhwiki", "cs.wikibooks.org": "cswikibooks", "cs.wikipedia.org": "cswiki", "cs.wikisource.org": "cswikisource", "cs.wikiversity.org": "cswikiversity", "cs.wikivoyage.org": "cswikivoyage", "cs.wiktionary.org": "cswiktionary", "csb.wikipedia.org": "csbwiki", "csb.wiktionary.org": "csbwiktionary", "cu.wikipedia.org": "cuwiki", "cv.wikibooks.org": "cvwikibooks", "cv.wikipedia.org": "cvwiki", "cy.wikibooks.org": "cywikibooks", "cy.wikipedia.org": "cywiki", "cy.wikisource.org": "cywikisource", "cy.wiktionary.org": "cywiktionary", "da.wikibooks.org": "dawikibooks", "da.wikipedia.org": "dawiki", "da.wikisource.org": "dawikisource", "da.wiktionary.org": "dawiktionary", "dag.wikipedia.org": "dagwiki", "de.wikibooks.org": "dewikibooks", "de.wikipedia.org": "dewiki", "de.wikisource.org": "dewikisource", "de.wikiversity.org": "dewikiversity", "de.wikivoyage.org": "dewikivoyage", "de.wiktionary.org": "dewiktionary", "dga.wikipedia.org": "dgawiki", "din.wikipedia.org": "dinwiki", "diq.wikipedia.org": "diqwiki", "diq.wiktionary.org": "diqwiktionary", "dk.wikimedia.org": "dkwikimedia", "dsb.wikipedia.org": "dsbwiki", "dtp.wikipedia.org": "dtpwiki", "dty.wikipedia.org": "dtywiki", "dv.wikipedia.org": "dvwiki", "dv.wiktionary.org": "dvwiktionary", "dz.wikipedia.org": "dzwiki", "ee.wikimedia.org": "etwikimedia", "ee.wikipedia.org": "eewiki", "el.wikibooks.org": "elwikibooks", "el.wikipedia.org": "elwiki", "el.wikisource.org": "elwikisource", "el.wikiversity.org": "elwikiversity", "el.wikivoyage.org": "elwikivoyage", "el.wiktionary.org": "elwiktionary", "eml.wikipedia.org": "emlwiki", "en.wikibooks.org": "enwikibooks", "en.wikipedia.org": "enwiki", "en.wikisource.org": "enwikisource", "en.wikiversity.org": "enwikiversity", "en.wikivoyage.org": "enwikivoyage", "en.wiktionary.org": "enwiktionary", "eo.wikibooks.org": "eowikibooks", "eo.wikipedia.org": "eowiki", "eo.wikisource.org": "eowikisource", "eo.wikivoyage.org": "eowikivoyage", "eo.wiktionary.org": "eowiktionary", "es.wikibooks.org": "eswikibooks", "es.wikipedia.org": "eswiki", "es.wikisource.org": "eswikisource", "es.wikiversity.org": "eswikiversity", "es.wikivoyage.org": "eswikivoyage", "es.wiktionary.org": "eswiktionary", "et.wikibooks.org": "etwikibooks", "et.wikipedia.org": "etwiki", "et.wikisource.org": "etwikisource", "et.wiktionary.org": "etwiktionary", "eu.wikibooks.org": "euwikibooks", "eu.wikipedia.org": "euwiki", "eu.wikisource.org": "euwikisource", "eu.wiktionary.org": "euwiktionary", "ext.wikipedia.org": "extwiki", "fa.wikibooks.org": "fawikibooks", "fa.wikipedia.org": "fawiki", "fa.wikisource.org": "fawikisource", "fa.wikivoyage.org": "fawikivoyage", "fa.wiktionary.org": "fawiktionary", "fat.wikipedia.org": "fatwiki", "ff.wikipedia.org": "ffwiki", "fi.wikibooks.org": "fiwikibooks", "fi.wikimedia.org": "fiwikimedia", "fi.wikipedia.org": "fiwiki", "fi.wikisource.org": "fiwikisource", "fi.wikiversity.org": "fiwikiversity", "fi.wikivoyage.org": "fiwikivoyage", "fi.wiktionary.org": "fiwiktionary", "fiu-vro.wikipedia.org": "fiu_vrowiki", "fj.wikipedia.org": "fjwiki", "fj.wiktionary.org": "fjwiktionary", "fo.wikipedia.org": "fowiki", "fo.wikisource.org": "fowikisource", "fo.wiktionary.org": "fowiktionary", "fon.wikipedia.org": "fonwiki", "foundation.wikimedia.org": "foundationwiki", "fr.wikibooks.org": "frwikibooks", "fr.wikipedia.org": "frwiki", "fr.wikisource.org": "frwikisource", "fr.wikiversity.org": "frwikiversity", "fr.wikivoyage.org": "frwikivoyage", "fr.wiktionary.org": "frwiktionary", "frp.wikipedia.org": "frpwiki", "frr.wikipedia.org": "frrwiki", "fur.wikipedia.org": "furwiki", "fy.wikibooks.org": "fywikibooks", "fy.wikipedia.org": "fywiki", "fy.wiktionary.org": "fywiktionary", "ga.wikipedia.org": "gawiki", "ga.wiktionary.org": "gawiktionary", "gag.wikipedia.org": "gagwiki", "gan.wikipedia.org": "ganwiki", "gcr.wikipedia.org": "gcrwiki", "gd.wikipedia.org": "gdwiki", "gd.wiktionary.org": "gdwiktionary", "gl.wikibooks.org": "glwikibooks", "gl.wikipedia.org": "glwiki", "gl.wikisource.org": "glwikisource", "gl.wiktionary.org": "glwiktionary", "glk.wikipedia.org": "glkwiki", "gn.wikipedia.org": "gnwiki", "gn.wiktionary.org": "gnwiktionary", "gom.wikipedia.org": "gomwiki", "gom.wiktionary.org": "gomwiktionary", "gor.wikipedia.org": "gorwiki", "gor.wiktionary.org": "gorwiktionary", "got.wikipedia.org": "gotwiki", "gpe.wikipedia.org": "gpewiki", "gu.wikipedia.org": "guwiki", "gu.wikisource.org": "guwikisource", "gu.wiktionary.org": "guwiktionary", "guc.wikipedia.org": "gucwiki", "gur.wikipedia.org": "gurwiki", "guw.wikipedia.org": "guwwiki", "guw.wiktionary.org": "guwwiktionary", "gv.wikipedia.org": "gvwiki", "gv.wiktionary.org": "gvwiktionary", "ha.wikipedia.org": "hawiki", "ha.wiktionary.org": "hawiktionary", "hak.wikipedia.org": "hakwiki", "haw.wikipedia.org": "hawwiki", "he.wikibooks.org": "hewikibooks", "he.wikipedia.org": "hewiki", "he.wikisource.org": "hewikisource", "he.wikivoyage.org": "hewikivoyage", "he.wiktionary.org": "hewiktionary", "hi.wikibooks.org": "hiwikibooks", "hi.wikipedia.org": "hiwiki", "hi.wikisource.org": "hiwikisource", "hi.wikiversity.org": "hiwikiversity", "hi.wikivoyage.org": "hiwikivoyage", "hi.wiktionary.org": "hiwiktionary", "hif.wikipedia.org": "hifwiki", "hif.wiktionary.org": "hifwiktionary", "hr.wikibooks.org": "hrwikibooks", "hr.wikipedia.org": "hrwiki", "hr.wikisource.org": "hrwikisource", "hr.wiktionary.org": "hrwiktionary", "hsb.wikipedia.org": "hsbwiki", "hsb.wiktionary.org": "hsbwiktionary", "ht.wikipedia.org": "htwiki", "hu.wikibooks.org": "huwikibooks", "hu.wikipedia.org": "huwiki", "hu.wikisource.org": "huwikisource", "hu.wiktionary.org": "huwiktionary", "hy.wikibooks.org": "hywikibooks", "hy.wikipedia.org": "hywiki", "hy.wikisource.org": "hywikisource", "hy.wiktionary.org": "hywiktionary", "hyw.wikipedia.org": "hywwiki", "ia.wikibooks.org": "iawikibooks", "ia.wikipedia.org": "iawiki", "ia.wiktionary.org": "iawiktionary", "iba.wikipedia.org": "ibawiki", "id.wikibooks.org": "idwikibooks", "id.wikipedia.org": "idwiki", "id.wikisource.org": "idwikisource", "id.wikivoyage.org": "idwikivoyage", "id.wiktionary.org": "idwiktionary", "ie.wikipedia.org": "iewiki", "ie.wiktionary.org": "iewiktionary", "ig.wikipedia.org": "igwiki", "ig.wiktionary.org": "igwiktionary", "igl.wikipedia.org": "iglwiki", "ik.wikipedia.org": "ikwiki", "ilo.wikipedia.org": "ilowiki", "incubator.wikimedia.org": "incubatorwiki", "inh.wikipedia.org": "inhwiki", "io.wikipedia.org": "iowiki", "io.wiktionary.org": "iowiktionary", "is.wikibooks.org": "iswikibooks", "is.wikipedia.org": "iswiki", "is.wikisource.org": "iswikisource", "is.wiktionary.org": "iswiktionary", "isv.wikipedia.org": "isvwiki", "it.wikibooks.org": "itwikibooks", "it.wikipedia.org": "itwiki", "it.wikisource.org": "itwikisource", "it.wikiversity.org": "itwikiversity", "it.wikivoyage.org": "itwikivoyage", "it.wiktionary.org": "itwiktionary", "iu.wikipedia.org": "iuwiki", "iu.wiktionary.org": "iuwiktionary", "ja.wikibooks.org": "jawikibooks", "ja.wikipedia.org": "jawiki", "ja.wikisource.org": "jawikisource", "ja.wikiversity.org": "jawikiversity", "ja.wikivoyage.org": "jawikivoyage", "ja.wiktionary.org": "jawiktionary", "jam.wikipedia.org": "jamwiki", "jbo.wikipedia.org": "jbowiki", "jbo.wiktionary.org": "jbowiktionary", "jv.wikipedia.org": "jvwiki", "jv.wikisource.org": "jvwikisource", "jv.wiktionary.org": "jvwiktionary", "ka.wikibooks.org": "kawikibooks", "ka.wikipedia.org": "kawiki", "ka.wikisource.org": "kawikisource", "ka.wiktionary.org": "kawiktionary", "kaa.wikipedia.org": "kaawiki", "kaa.wiktionary.org": "kaawiktionary", "kab.wikipedia.org": "kabwiki", "kai.wikipedia.org": "kaiwiki", "kaj.wikipedia.org": "kajwiki", "kbd.wikipedia.org": "kbdwiki", "kbd.wiktionary.org": "kbdwiktionary", "kbp.wikipedia.org": "kbpwiki", "kcg.wikipedia.org": "kcgwiki", "kcg.wiktionary.org": "kcgwiktionary", "kg.wikipedia.org": "kgwiki", "kge.wikipedia.org": "kgewiki", "ki.wikipedia.org": "kiwiki", "kk.wikibooks.org": "kkwikibooks", "kk.wikipedia.org": "kkwiki", "kk.wiktionary.org": "kkwiktionary", "kl.wiktionary.org": "klwiktionary", "km.wikibooks.org": "kmwikibooks", "km.wikipedia.org": "kmwiki", "km.wiktionary.org": "kmwiktionary", "kn.wikipedia.org": "knwiki", "kn.wikisource.org": "knwikisource", "kn.wiktionary.org": "knwiktionary", "knc.wikipedia.org": "kncwiki", "ko.wikibooks.org": "kowikibooks", "ko.wikipedia.org": "kowiki", "ko.wikisource.org": "kowikisource", "ko.wikiversity.org": "kowikiversity", "ko.wiktionary.org": "kowiktionary", "koi.wikipedia.org": "koiwiki", "krc.wikipedia.org": "krcwiki", "ks.wikipedia.org": "kswiki", "ks.wiktionary.org": "kswiktionary", "ksh.wikipedia.org": "kshwiki", "ku.wikibooks.org": "kuwikibooks", "ku.wikipedia.org": "kuwiki", "ku.wiktionary.org": "kuwiktionary", "kus.wikipedia.org": "kuswiki", "kv.wikipedia.org": "kvwiki", "kw.wikipedia.org": "kwwiki", "kw.wiktionary.org": "kwwiktionary", "ky.wikipedia.org": "kywiki", "ky.wiktionary.org": "kywiktionary", "la.wikibooks.org": "lawikibooks", "la.wikipedia.org": "lawiki", "la.wikisource.org": "lawikisource", "la.wiktionary.org": "lawiktionary", "lad.wikipedia.org": "ladwiki", "lb.wikipedia.org": "lbwiki", "lb.wiktionary.org": "lbwiktionary", "lbe.wikipedia.org": "lbewiki", "lez.wikipedia.org": "lezwiki", "lfn.wikipedia.org": "lfnwiki", "lg.wikipedia.org": "lgwiki", "li.wikibooks.org": "liwikibooks", "li.wikipedia.org": "liwiki", "li.wikisource.org": "liwikisource", "li.wiktionary.org": "liwiktionary", "lij.wikipedia.org": "lijwiki", "lij.wikisource.org": "lijwikisource", "lld.wikipedia.org": "lldwiki", "lmo.wikipedia.org": "lmowiki", "lmo.wiktionary.org": "lmowiktionary", "ln.wikipedia.org": "lnwiki", "ln.wiktionary.org": "lnwiktionary", "lo.wikipedia.org": "lowiki", "lo.wiktionary.org": "lowiktionary", "login.wikimedia.org": "loginwiki", "lt.wikibooks.org": "ltwikibooks", "lt.wikipedia.org": "ltwiki", "lt.wikisource.org": "ltwikisource", "lt.wiktionary.org": "ltwiktionary", "ltg.wikipedia.org": "ltgwiki", "lv.wikipedia.org": "lvwiki", "lv.wiktionary.org": "lvwiktionary", "mad.wikipedia.org": "madwiki", "mad.wikisource.org": "madwikisource", "mad.wiktionary.org": "madwiktionary", "mag.wikipedia.org": "magwiki", "mai.wikipedia.org": "maiwiki", "map-bms.wikipedia.org": "map_bmswiki", "mdf.wikipedia.org": "mdfwiki", "meta.wikimedia.org": "metawiki", "mg.wikibooks.org": "mgwikibooks", "mg.wikipedia.org": "mgwiki", "mg.wiktionary.org": "mgwiktionary", "mhr.wikipedia.org": "mhrwiki", "mi.wikipedia.org": "miwiki", "mi.wiktionary.org": "miwiktionary", "min.wikibooks.org": "minwikibooks", "min.wikipedia.org": "minwiki", "min.wikisource.org": "minwikisource", "min.wiktionary.org": "minwiktionary", "mk.wikibooks.org": "mkwikibooks", "mk.wikimedia.org": "mkwikimedia", "mk.wikipedia.org": "mkwiki", "mk.wikisource.org": "mkwikisource", "mk.wiktionary.org": "mkwiktionary", "ml.wikibooks.org": "mlwikibooks", "ml.wikipedia.org": "mlwiki", "ml.wikisource.org": "mlwikisource", "ml.wikivoyage.org": "mlwikivoyage", "ml.wiktionary.org": "mlwiktionary", "mn.wikipedia.org": "mnwiki", "mn.wiktionary.org": "mnwiktionary", "mni.wikipedia.org": "mniwiki", "mni.wiktionary.org": "mniwiktionary", "mnw.wikipedia.org": "mnwwiki", "mnw.wiktionary.org": "mnwwiktionary", "mos.wikipedia.org": "moswiki", "mr.wikibooks.org": "mrwikibooks", "mr.wikipedia.org": "mrwiki", "mr.wikisource.org": "mrwikisource", "mr.wiktionary.org": "mrwiktionary", "mrj.wikipedia.org": "mrjwiki", "ms.wikibooks.org": "mswikibooks", "ms.wikipedia.org": "mswiki", "ms.wikisource.org": "mswikisource", "ms.wiktionary.org": "mswiktionary", "mt.wikipedia.org": "mtwiki", "mt.wiktionary.org": "mtwiktionary", "mwl.wikipedia.org": "mwlwiki", "mx.wikimedia.org": "mxwikimedia", "my.wikipedia.org": "mywiki", "my.wikisource.org": "mywikisource", "my.wiktionary.org": "mywiktionary", "myv.wikipedia.org": "myvwiki", "mzn.wikipedia.org": "mznwiki", "na.wiktionary.org": "nawiktionary", "nah.wikipedia.org": "nahwiki", "nah.wiktionary.org": "nahwiktionary", "nap.wikipedia.org": "napwiki", "nap.wikisource.org": "napwikisource", "nds-nl.wikipedia.org": "nds_nlwiki", "nds.wikipedia.org": "ndswiki", "nds.wiktionary.org": "ndswiktionary", "ne.wikibooks.org": "newikibooks", "ne.wikipedia.org": "newiki", "ne.wiktionary.org": "newiktionary", "new.wikipedia.org": "newwiki", "nia.wikipedia.org": "niawiki", "nia.wiktionary.org": "niawiktionary", "nl.wikibooks.org": "nlwikibooks", "nl.wikimedia.org": "nlwikimedia", "nl.wikipedia.org": "nlwiki", "nl.wikisource.org": "nlwikisource", "nl.wikivoyage.org": "nlwikivoyage", "nl.wiktionary.org": "nlwiktionary", "nn.wikipedia.org": "nnwiki", "nn.wiktionary.org": "nnwiktionary", "no.wikibooks.org": "nowikibooks", "no.wikimedia.org": "nowikimedia", "no.wikipedia.org": "nowiki", "no.wikisource.org": "nowikisource", "no.wiktionary.org": "nowiktionary", "nov.wikipedia.org": "novwiki", "nqo.wikipedia.org": "nqowiki", "nr.wikipedia.org": "nrwiki", "nrm.wikipedia.org": "nrmwiki", "nso.wikipedia.org": "nsowiki", "nup.wikipedia.org": "nupwiki", "nv.wikipedia.org": "nvwiki", "ny.wikipedia.org": "nywiki", "nyc.wikimedia.org": "nycwikimedia", "oc.wikibooks.org": "ocwikibooks", "oc.wikipedia.org": "ocwiki", "oc.wiktionary.org": "ocwiktionary", "olo.wikipedia.org": "olowiki", "om.wikipedia.org": "omwiki", "om.wiktionary.org": "omwiktionary", "or.wikipedia.org": "orwiki", "or.wikisource.org": "orwikisource", "or.wiktionary.org": "orwiktionary", "os.wikipedia.org": "oswiki", "outreach.wikimedia.org": "outreachwiki", "pa.wikibooks.org": "pawikibooks", "pa.wikipedia.org": "pawiki", "pa.wikisource.org": "pawikisource", "pa.wiktionary.org": "pawiktionary", "pag.wikipedia.org": "pagwiki", "pam.wikipedia.org": "pamwiki", "pap.wikipedia.org": "papwiki", "pcd.wikipedia.org": "pcdwiki", "pcm.wikipedia.org": "pcmwiki", "pdc.wikipedia.org": "pdcwiki", "pfl.wikipedia.org": "pflwiki", "pi.wikipedia.org": "piwiki", "pl.wikibooks.org": "plwikibooks", "pl.wikimedia.org": "plwikimedia", "pl.wikipedia.org": "plwiki", "pl.wikisource.org": "plwikisource", "pl.wikivoyage.org": "plwikivoyage", "pl.wiktionary.org": "plwiktionary", "pms.wikipedia.org": "pmswiki", "pms.wikisource.org": "pmswikisource", "pnb.wikipedia.org": "pnbwiki", "pnb.wiktionary.org": "pnbwiktionary", "pnt.wikipedia.org": "pntwiki", "ppl.wikipedia.org": "pplwiki", "ps.wikipedia.org": "pswiki", "ps.wikivoyage.org": "pswikivoyage", "ps.wiktionary.org": "pswiktionary", "pt.wikibooks.org": "ptwikibooks", "pt.wikimedia.org": "ptwikimedia", "pt.wikipedia.org": "ptwiki", "pt.wikisource.org": "ptwikisource", "pt.wikiversity.org": "ptwikiversity", "pt.wikivoyage.org": "ptwikivoyage", "pt.wiktionary.org": "ptwiktionary", "pwn.wikipedia.org": "pwnwiki", "qu.wikipedia.org": "quwiki", "qu.wiktionary.org": "quwiktionary", "rki.wikipedia.org": "rkiwiki", "rm.wikipedia.org": "rmwiki", "rmy.wikipedia.org": "rmywiki", "rn.wikipedia.org": "rnwiki", "ro.wikibooks.org": "rowikibooks", "ro.wikipedia.org": "rowiki", "ro.wikisource.org": "rowikisource", "ro.wikivoyage.org": "rowikivoyage", "ro.wiktionary.org": "rowiktionary", "roa-rup.wikipedia.org": "roa_rupwiki", "roa-rup.wiktionary.org": "roa_rupwiktionary", "roa-tara.wikipedia.org": "roa_tarawiki", "rsk.wikipedia.org": "rskwiki", "ru.wikibooks.org": "ruwikibooks", "ru.wikimedia.org": "ruwikimedia", "ru.wikipedia.org": "ruwiki", "ru.wikisource.org": "ruwikisource", "ru.wikiversity.org": "ruwikiversity", "ru.wikivoyage.org": "ruwikivoyage", "ru.wiktionary.org": "ruwiktionary", "rue.wikipedia.org": "ruewiki", "rw.wikipedia.org": "rwwiki", "rw.wiktionary.org": "rwwiktionary", "sa.wikibooks.org": "sawikibooks", "sa.wikipedia.org": "sawiki", "sa.wikisource.org": "sawikisource", "sa.wiktionary.org": "sawiktionary", "sah.wikipedia.org": "sahwiki", "sah.wikisource.org": "sahwikisource", "sat.wikipedia.org": "satwiki", "sat.wiktionary.org": "satwiktionary", "sc.wikipedia.org": "scwiki", "scn.wikipedia.org": "scnwiki", "scn.wiktionary.org": "scnwiktionary", "sco.wikipedia.org": "scowiki", "sd.wikipedia.org": "sdwiki", "sd.wiktionary.org": "sdwiktionary", "se.wikimedia.org": "sewikimedia", "se.wikipedia.org": "sewiki", "sg.wikipedia.org": "sgwiki", "sg.wiktionary.org": "sgwiktionary", "sh.wikipedia.org": "shwiki", "sh.wiktionary.org": "shwiktionary", "shi.wikipedia.org": "shiwiki", "shn.wikibooks.org": "shnwikibooks", "shn.wikipedia.org": "shnwiki", "shn.wikivoyage.org": "shnwikivoyage", "shn.wiktionary.org": "shnwiktionary", "shy.wiktionary.org": "shywiktionary", "si.wikibooks.org": "siwikibooks", "si.wikipedia.org": "siwiki", "si.wiktionary.org": "siwiktionary", "simple.wikipedia.org": "simplewiki", "simple.wiktionary.org": "simplewiktionary", "sk.wikibooks.org": "skwikibooks", "sk.wikipedia.org": "skwiki", "sk.wikisource.org": "skwikisource", "sk.wiktionary.org": "skwiktionary", "skr.wikipedia.org": "skrwiki", "skr.wiktionary.org": "skrwiktionary", "sl.wikibooks.org": "slwikibooks", "sl.wikipedia.org": "slwiki", "sl.wikisource.org": "slwikisource", "sl.wikiversity.org": "slwikiversity", "sl.wiktionary.org": "slwiktionary", "sm.wikipedia.org": "smwiki", "sm.wiktionary.org": "smwiktionary", "smn.wikipedia.org": "smnwiki", "sn.wikipedia.org": "snwiki", "so.wikipedia.org": "sowiki", "so.wiktionary.org": "sowiktionary", "species.wikimedia.org": "specieswiki", "sq.wikibooks.org": "sqwikibooks", "sq.wikipedia.org": "sqwiki", "sq.wiktionary.org": "sqwiktionary", "sr.wikibooks.org": "srwikibooks", "sr.wikipedia.org": "srwiki", "sr.wikisource.org": "srwikisource", "sr.wiktionary.org": "srwiktionary", "srn.wikipedia.org": "srnwiki", "ss.wikipedia.org": "sswiki", "ss.wiktionary.org": "sswiktionary", "st.wikipedia.org": "stwiki", "st.wiktionary.org": "stwiktionary", "stq.wikipedia.org": "stqwiki", "su.wikipedia.org": "suwiki", "su.wikisource.org": "suwikisource", "su.wiktionary.org": "suwiktionary", "sv.wikibooks.org": "svwikibooks", "sv.wikipedia.org": "svwiki", "sv.wikisource.org": "svwikisource", "sv.wikiversity.org": "svwikiversity", "sv.wikivoyage.org": "svwikivoyage", "sv.wiktionary.org": "svwiktionary", "sw.wikipedia.org": "swwiki", "sw.wiktionary.org": "swwiktionary", "syl.wikipedia.org": "sylwiki", "szl.wikipedia.org": "szlwiki", "szy.wikipedia.org": "szywiki", "ta.wikibooks.org": "tawikibooks", "ta.wikipedia.org": "tawiki", "ta.wikisource.org": "tawikisource", "ta.wiktionary.org": "tawiktionary", "tay.wikipedia.org": "taywiki", "tcy.wikipedia.org": "tcywiki", "tcy.wikisource.org": "tcywikisource", "tcy.wiktionary.org": "tcywiktionary", "tdd.wikipedia.org": "tddwiki", "te.wikibooks.org": "tewikibooks", "te.wikipedia.org": "tewiki", "te.wikisource.org": "tewikisource", "te.wiktionary.org": "tewiktionary", "test-commons.wikimedia.org": "testcommonswiki", "test.wikipedia.org": "testwiki", "test2.wikipedia.org": "test2wiki", "tet.wikipedia.org": "tetwiki", "tg.wikibooks.org": "tgwikibooks", "tg.wikipedia.org": "tgwiki", "tg.wiktionary.org": "tgwiktionary", "th.wikibooks.org": "thwikibooks", "th.wikimedia.org": "thwikimedia", "th.wikipedia.org": "thwiki", "th.wikisource.org": "thwikisource", "th.wiktionary.org": "thwiktionary", "ti.wikipedia.org": "tiwiki", "ti.wiktionary.org": "tiwiktionary", "tig.wikipedia.org": "tigwiki", "tk.wikipedia.org": "tkwiki", "tk.wiktionary.org": "tkwiktionary", "tl.wikibooks.org": "tlwikibooks", "tl.wikipedia.org": "tlwiki", "tl.wikisource.org": "tlwikisource", "tl.wiktionary.org": "tlwiktionary", "tly.wikipedia.org": "tlywiki", "tn.wikipedia.org": "tnwiki", "tn.wiktionary.org": "tnwiktionary", "to.wikipedia.org": "towiki", "tok.wikipedia.org": "tokwiki", "tpi.wikipedia.org": "tpiwiki", "tpi.wiktionary.org": "tpiwiktionary", "tr.wikibooks.org": "trwikibooks", "tr.wikimedia.org": "trwikimedia", "tr.wikipedia.org": "trwiki", "tr.wikisource.org": "trwikisource", "tr.wikivoyage.org": "trwikivoyage", "tr.wiktionary.org": "trwiktionary", "trv.wikipedia.org": "trvwiki", "ts.wikipedia.org": "tswiki", "ts.wiktionary.org": "tswiktionary", "tt.wikibooks.org": "ttwikibooks", "tt.wikipedia.org": "ttwiki", "tt.wiktionary.org": "ttwiktionary", "tum.wikipedia.org": "tumwiki", "tw.wikipedia.org": "twwiki", "ty.wikipedia.org": "tywiki", "tyv.wikipedia.org": "tyvwiki", "ua.wikimedia.org": "uawikimedia", "udm.wikipedia.org": "udmwiki", "ug.wikipedia.org": "ugwiki", "ug.wiktionary.org": "ugwiktionary", "uk.wikibooks.org": "ukwikibooks", "uk.wikipedia.org": "ukwiki", "uk.wikisource.org": "ukwikisource", "uk.wikivoyage.org": "ukwikivoyage", "uk.wiktionary.org": "ukwiktionary", "ur.wikibooks.org": "urwikibooks", "ur.wikipedia.org": "urwiki", "ur.wikisource.org": "urwikisource", "ur.wiktionary.org": "urwiktionary", "uz.wikipedia.org": "uzwiki", "uz.wiktionary.org": "uzwiktionary", "ve.wikipedia.org": "vewiki", "vec.wikipedia.org": "vecwiki", "vec.wikisource.org": "vecwikisource", "vec.wiktionary.org": "vecwiktionary", "vep.wikipedia.org": "vepwiki", "vi.wikibooks.org": "viwikibooks", "vi.wikipedia.org": "viwiki", "vi.wikisource.org": "viwikisource", "vi.wikivoyage.org": "viwikivoyage", "vi.wiktionary.org": "viwiktionary", "vls.wikipedia.org": "vlswiki", "vo.wikipedia.org": "vowiki", "vo.wiktionary.org": "vowiktionary", "wa.wikipedia.org": "wawiki", "wa.wikisource.org": "wawikisource", "wa.wiktionary.org": "wawiktionary", "war.wikipedia.org": "warwiki", "wikimania.wikimedia.org": "wikimaniawiki", "wikisource.org": "sourceswiki", "wikitech.wikimedia.org": "labswiki", "wo.wikipedia.org": "wowiki", "wo.wiktionary.org": "wowiktionary", "wuu.wikipedia.org": "wuuwiki", "www.wikidata.org": "wikidatawiki", "xal.wikipedia.org": "xalwiki", "xh.wikipedia.org": "xhwiki", "xmf.wikipedia.org": "xmfwiki", "yi.wikipedia.org": "yiwiki", "yi.wikisource.org": "yiwikisource", "yi.wiktionary.org": "yiwiktionary", "yo.wikipedia.org": "yowiki", "yue.wiktionary.org": "yuewiktionary", "za.wikipedia.org": "zawiki", "zea.wikipedia.org": "zeawiki", "zgh.wikipedia.org": "zghwiki", "zgh.wiktionary.org": "zghwiktionary", "zh-classical.wikipedia.org": "zh_classicalwiki", "zh-min-nan.wikipedia.org": "zh_min_nanwiki", "zh-min-nan.wikisource.org": "zh_min_nanwikisource", "zh-min-nan.wiktionary.org": "zh_min_nanwiktionary", "zh-yue.wikipedia.org": "zh_yuewiki", "zh.wikibooks.org": "zhwikibooks", "zh.wikipedia.org": "zhwiki", "zh.wikisource.org": "zhwikisource", "zh.wikiversity.org": "zhwikiversity", "zh.wikivoyage.org": "zhwikivoyage", "zh.wiktionary.org": "zhwiktionary", "zu.wikipedia.org": "zuwiki", "zu.wiktionary.org": "zuwiktionary"};
// Project metadata only. No bot labels, account lists, heuristics or probabilities.
// The official host/wikiid snapshot is generated from Wikimedia SiteMatrix.
const projectCache = new Map();
const projectFlights = new Map();
const PROJECT_TTL = 24 * 60 * 60 * 1000;

function projectFromSiteinfo(host, wikiid, data) {
  const q = data?.query;
  const general = q?.general;
  if (data?.error || !general || general.wikiid !== wikiid ||
      ![`https://${host}`, `//${host}`].includes(general.server) ||
      general.articlepath !== '/wiki/$1' || general.scriptpath !== '/w' ||
      typeof general.sitename !== 'string' || !general.sitename) {
    throw new Error('Official project identity or URL layout could not be validated');
  }
  const namespaces = q.namespaces;
  const user = namespaces?.['2'];
  const talk = namespaces?.['3'];
  const special = namespaces?.['-1'];
  const aliases = q.namespacealiases;
  const pages = q.specialpagealiases;
  if (!user || user.id !== 2 || !talk || talk.id !== 3 || talk.canonical !== 'User talk' ||
      typeof talk.name !== 'string' || !talk.name || !special || special.id !== -1 ||
      !Array.isArray(aliases) || !Array.isArray(pages)) {
    throw new Error('Official project namespace metadata missing');
  }
  const names = ns => [ns.name, ns.canonical, ...aliases.filter(a => a.id === ns.id).map(a => a.alias)]
    .filter(n => typeof n === 'string' && n.length > 0 && n.length <= 128);
  const contributions = pages.find(page => page.realname === 'Contributions');
  if (!contributions || !Array.isArray(contributions.aliases) ||
      !contributions.aliases.every(a => typeof a === 'string' && a.length > 0 && a.length <= 128) ||
      typeof user.name !== 'string' || !user.name) {
    throw new Error('Official account namespace or Contributions aliases missing');
  }
  return {
    // Both namespace 2 and its exact namespace 3 counterpart identify the same
    // account. Talk-page content is never used to infer bot/human status.
    label: general.sitename, prefixes: [...names(user), ...names(talk)], canonical: user.name,
    special: {prefixes: names(special), aliases: ['Contributions', ...contributions.aliases]},
    wikiid,
  };
}

async function discoverProject(host) {
  if (!Object.hasOwn(OFFICIAL_PROJECTS, host)) return null;
  const hit = projectCache.get(host);
  if (hit && Date.now() - hit.time < PROJECT_TTL) return hit.site;
  if (projectFlights.has(host)) return projectFlights.get(host);
  const task = sourceQueue.catch(() => {}).then(async () => {
    const url = new URL(`https://${host}/w/api.php`);
    for (const [key, value] of Object.entries({
      action: 'query', meta: 'siteinfo', siprop: 'general|namespaces|namespacealiases|specialpagealiases',
      format: 'json', formatversion: '2', maxlag: '5',
    })) url.searchParams.set(key, value);
    const data = await fetchRegistry(url);
    const site = projectFromSiteinfo(host, OFFICIAL_PROJECTS[host], data);
    site.metadata_source = url.href;
    site.metadata_observed_at = new Date().toISOString();
    if (projectCache.size >= 64) projectCache.clear();
    projectCache.set(host, {time: Date.now(), site});
    return site;
  });
  sourceQueue = task;
  projectFlights.set(host, task);
  try { return await task; } finally { projectFlights.delete(host); }
}

// An unverified mobile-shaped name is only a candidate, never an account source.
// Each candidate must bind to an exact official SiteMatrix desktop host by a
// live API redirect. No arbitrary Location is followed or used for a registry.
const verifiedMobile = new Map();
const mobileFlights = new Map();

function mobileProjectHost(host) {
  const match = /^([a-z0-9-]+)\.m\.(wikipedia|wiktionary|wikibooks|wikinews|wikisource|wikiversity|wikivoyage|wikimedia)\.org$/.exec(host);
  if (!match) return null;
  const desktop = `${match[1]}.${match[2]}.org`;
  return Object.hasOwn(OFFICIAL_PROJECTS, desktop) ? desktop : null;
}

async function verifyMobileProject(mobile, desktop) {
  const hit = verifiedMobile.get(mobile);
  if (hit && hit.desktop === desktop && Date.now() - hit.time < PROJECT_TTL) return;
  if (mobileFlights.has(mobile)) return mobileFlights.get(mobile);
  const task = sourceQueue.catch(() => {}).then(async () => {
    const url = new URL(`https://${mobile}/w/api.php`);
    for (const [key, value] of Object.entries({
      action: 'query', meta: 'siteinfo', siprop: 'general|namespaces|namespacealiases|specialpagealiases',
      format: 'json', formatversion: '2', maxlag: '5',
    })) url.searchParams.set(key, value);
    const response = await fetchSourceResponse(url);
    try {
      const location = response.headers.get('location');
      if (![301, 302, 307, 308].includes(response.status) || !location || location.length > 4096) {
        throw new Error('Official mobile project API redirect missing');
      }
      let target;
      try { target = new URL(location); } catch { throw new Error('Invalid mobile project redirect'); }
      const params = u => JSON.stringify([...u.searchParams].sort((a, b) =>
        a[0].localeCompare(b[0]) || a[1].localeCompare(b[1])));
      if (target.protocol !== 'https:' || target.hostname !== desktop || target.port ||
          target.username || target.password || target.hash || target.pathname !== '/w/api.php' ||
          params(target) !== params(url)) {
        throw new Error('Mobile project redirect does not match its exact official desktop API');
      }
    } finally { await response.body?.cancel(); }
    if (verifiedMobile.size >= 64) verifiedMobile.clear();
    verifiedMobile.set(mobile, {desktop, time: Date.now()});
  });
  sourceQueue = task;
  mobileFlights.set(mobile, task);
  try { await task; } finally { mobileFlights.delete(mobile); }
}

async function resolveWikiAccount(account) {
  const existing = parseWikiAccount(account);
  if (existing) return existing;
  const url = accountUrl(account, false);
  if (!url) return null;
  const verifiedDesktop = Object.hasOwn(MOBILE_HOSTS, url.hostname) ? MOBILE_HOSTS[url.hostname] : null;
  const desktop = verifiedDesktop || mobileProjectHost(url.hostname);
  const host = desktop || url.hostname;
  if (!Object.hasOwn(OFFICIAL_PROJECTS, host)) return null;
  // Reject ambiguous or non-account paths before making a public API request.
  let title;
  try {
    if (url.pathname.startsWith('/wiki/')) title = decodeURIComponent(url.pathname.slice(6));
    else if (url.pathname === '/w/index.php' && url.searchParams.getAll('title').length === 1) title = url.searchParams.get('title');
    else return null;
  } catch { return null; }
  if (!title || title.length > 1024 || !title.includes(':') || /[|\u0000-\u001f\u007f]/.test(title)) return null;
  if (desktop) {
    if (!verifiedDesktop) await verifyMobileProject(url.hostname, desktop);
    url.hostname = desktop;
    const known = parseWikiAccount(url.href);
    if (known) return known;
  }
  const site = await discoverProject(host);
  return parseWikiAccount(url.href, site);
}

export async function sourceBotDetect(subject) {
  const account = String(subject || '').trim();
  if (!account) return result(account, 'No account was supplied.');
  const mastodon = await sourceMastodonDetect(account);
  if (mastodon) return mastodon;
  let parsed;
  try { parsed = await resolveWikiAccount(account); }
  catch (error) {
    const answer = result(account, 'The official project metadata could not be read or validated at this time.');
    answer.source_error = String(error.message || error).slice(0, 160);
    return answer;
  }
  if (!parsed) return result(account,
    'No supported public automation declaration is available for this input. Supply one User, User talk or Contributions/account URL from an active public Wikimedia project in the fetched official SiteMatrix snapshot. Localized account, talk and Contributions namespace aliases are read from identity-validated official siteinfo. Mobile-shaped aliases of official projects are supported only after their exact desktop API redirect is verified. A handle, verified badge, name pattern or posting count alone does not establish bot or human status.');
  let observation;
  try { observation = await lookup(parsed); }
  catch (error) {
    const answer = result(account, 'The public bot registry could not be read or validated at this time.');
    answer.source_error = String(error.message || error).slice(0, 160);
    return answer;
  }
  const answer = result(account, 'No bot declaration was established in the checked registries. Absence of a flag does not prove human operation.');
  answer.source = observation.url;
  // Only fetched and identity-validated registries are cited as evidence.
  answer.sources = [observation.url];
  answer.profile_url = parsed.url;
  answer.source_as_of = observation.observed_at;
  answer.attribution = `${parsed.label} local and Wikimedia global account registries, served by one combined API query; Wikimedia Terms of Use §7(a) permits commercial reuse and waives database rights over contributed facts. Any adapted text: CC BY-SA 4.0.`;
  answer.license = 'https://creativecommons.org/licenses/by-sa/4.0/';
  if (!observation.user) {
    answer.summary = `Inconclusive. The supplied ${parsed.label} account was not found in the public registry.`;
    return answer;
  }
  const user = observation.user;
  const declaredBot = user.groups.includes('bot');
  const globalBot = observation.global?.user.groups.includes('global-bot') === true;
  answer.answered_from = 'public-MediaWiki-account-registry';
  answer.evidence = { account_name: user.name, user_id: user.userid, project: parsed.host,
    groups: user.groups, registered_bot: declaredBot, source_url: observation.url,
    observed_at: observation.observed_at,
    scope: 'Registered automation; neither maliciousness nor a behavioural bot probability.' };
  answer.signals = [
    `${parsed.host} account ${user.name} (user ID ${user.userid}): local bot-group membership ${declaredBot ? 'present' : 'absent'}.`,
    `Registry source: ${observation.url}; observed at ${observation.observed_at}.`
  ];
  if (observation.global) {
    const global = observation.global;
    // Both observations came from this single source; never imply independent reads.
    answer.evidence.global_account = { account_name: global.user.name, central_id: global.user.id,
      attached_local: true, groups: global.user.groups, registered_global_bot: globalBot,
      source_url: global.url, observed_at: global.observed_at };
    answer.signals.push(`Attached CentralAuth identity ${global.user.id}: global-bot registration ${globalBot ? 'present' : 'absent'}. Source: ${global.url}; observed at ${global.observed_at}.`);
  }
  if (observation.global_error) {
    answer.source_error = observation.global_error;
    answer.signals.push('The linked global registry could not be validated; no global bot declaration is asserted.');
  }
  answer.signals.push(declaredBot || globalBot
    ? 'The flag declares registered automation, not maliciousness, current activity or a calibrated probability. Global registration does not establish local bot permissions.'
    : 'Absence of a confirmed bot declaration does not establish human operation; verdict remains inconclusive.');
  if (Number.isSafeInteger(user.editcount) && user.editcount >= 0) answer.features = { edits: user.editcount };
  if (typeof user.registration === 'string') answer.features = { ...answer.features, registration: user.registration };
  if (declaredBot) {
    answer.verdict = 'bot';
    answer.summary = `Bot. ${parsed.label} lists ${user.name} in its registered bot group. This is public evidence of declared automation, not a finding of malicious behaviour.`;
  } else if (globalBot) {
    answer.verdict = 'bot';
    answer.summary = `Bot. Wikimedia's global account registry lists the attached CentralAuth identity for ${user.name} in its global-bot group. The local bot flag is absent; this declaration does not establish local permissions, current activity or maliciousness.`;
    answer.answered_from = 'public-MediaWiki-local-and-global-account-registries';
  }
  return answer;
}
