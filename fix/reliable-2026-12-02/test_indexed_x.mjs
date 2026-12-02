// Unit tests for the X search miner changes of 2026-12-02 (query handling, stored results, daily budget). Run: node test_indexed_x.mjs
// No network and no real D1: the database and the fetcher are small fakes that follow the SQL strings of the module.
import assert from "node:assert/strict";
import path from "node:path";
const parts = path.resolve(new URL("./modules/", import.meta.url).pathname);
const ix = await import(path.join(parts, "indexed-x.mjs"));
const net = await import(path.join(parts, "network.mjs"));

function fakeDb({ failCache = false } = {}) {
  const state = { quota: new Map(), cache: new Map(), queries: [] };
  const session = () => ({
    prepare(sql) {
      state.queries.push(sql.split("(")[0].trim().slice(0, 40));
      const make = (args) => ({
        async first() {
          if (/s2_miner_quota/.test(sql)) {
            const [feature, max] = args;
            const key = feature;
            const n = state.quota.get(key) || 0;
            if (n >= max) return null;
            state.quota.set(key, n + 1);
            return { calls: n + 1 };
          }
          if (/FROM s2_answer_cache/.test(sql)) {
            if (failCache) throw new Error("d1 down");
            const row = state.cache.get(args[1]);
            return row ? { at: row.at, body: row.body } : null;
          }
          throw new Error("unexpected first: " + sql);
        },
        async run() {
          if (/CREATE TABLE/.test(sql)) { if (failCache) throw new Error("d1 down"); return {}; }
          if (/INSERT OR REPLACE INTO s2_answer_cache/.test(sql)) {
            if (failCache) throw new Error("d1 down");
            state.cache.set(args[1], { at: args[2], body: args[3] });
            return {};
          }
          throw new Error("unexpected run: " + sql);
        },
        bind: (...a) => make(a),
      });
      return make([]);
    },
  });
  return { withSession: session, state };
}

const search = (url) => ({
  model: ix.MODEL, stop_reason: "end_turn", base_resp: { status_code: 0 },
  content: [
    { type: "server_tool_use", name: "web_search", id: "t1" },
    { type: "web_search_tool_result", tool_use_id: "t1", content: [{ type: "web_search_result", url }] },
  ],
});
function fakeFetcher(calls) {
  return async (url, init) => {
    calls.push(String(url).split("?")[0]);
    if (String(url).startsWith("https://api.minimax.io/")) {
      return new Response(JSON.stringify(search("https://x.com/someone/status/1234567890123456789")), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (String(url).startsWith("https://publish.x.com/oembed")) {
      return new Response(JSON.stringify({ url: "https://x.com/someone/status/1234567890123456789", html: "<blockquote>1234567890123456789</blockquote>" }), { status: 200, headers: { "content-type": "application/json" } });
    }
    throw new Error("unexpected fetch " + url);
  };
}
const req = (q) => new Request("https://m.workers.dev/x-search?query=" + encodeURIComponent(q));
const body = async (res) => ({ status: res.status, json: await res.json() });
let n = 0;

// 1. searchQuery
{
  const a = ix.searchQuery("find posts\nabout   rust\t2026");
  assert.equal(a.value, "find posts about rust 2026"); assert.equal(a.truncated, false); n++;
  const long = "ab ".repeat(200);
  const b = ix.searchQuery(long);
  assert.ok(new TextEncoder().encode(b.value).length <= 256 && b.truncated === true); n++;
  const multi = "é".repeat(200);   // 2 bytes each
  const c = ix.searchQuery(multi);
  assert.equal(new TextEncoder().encode(c.value).length, 256); assert.equal([...c.value].length, 128); assert.ok(c.truncated); n++;
  assert.throws(() => ix.searchQuery("  \n\t "), (e) => e.code === "invalid_query" && e.status === 422); n++;
  assert.throws(() => ix.searchQuery(null), (e) => e.code === "missing_query"); n++;
}

// 2. one search, then the same query from the stored result, budget charged once
{
  const db = fakeDb(); const calls = [];
  const env = { MINER_DB: db, MINIMAX_API_KEY: "test-key" };
  const first = await body(await ix.handleIndexedX(req("rust async runtime news"), env, fakeFetcher(calls)));
  assert.equal(first.status, 200); assert.deepEqual(first.json.post_ids, ["1234567890123456789"]); assert.equal(first.json.cached, undefined); n++;
  assert.equal(db.state.quota.get("indexed-x"), 1); n++;
  const callsAfterFirst = calls.length;
  const second = await body(await ix.handleIndexedX(req("Rust  async   runtime NEWS"), env, fakeFetcher(calls)));
  assert.equal(second.status, 200); assert.equal(second.json.cached, true); assert.deepEqual(second.json.post_ids, first.json.post_ids); assert.equal(second.json.as_of, first.json.as_of); n++;
  assert.equal(calls.length, callsAfterFirst, "no network call for a repeated query"); n++;
  assert.equal(db.state.quota.get("indexed-x"), 1, "a stored answer costs no budget"); n++;
  const other = await body(await ix.handleIndexedX(req("a different query about go"), env, fakeFetcher(calls)));
  assert.equal(other.json.cached, undefined); assert.equal(db.state.quota.get("indexed-x"), 2); n++;
}

// 3. budget used up: a new query is refused with 429, the same query is served from the stored result (up to a day old)
{
  const db = fakeDb(); const calls = [];
  const env = { MINER_DB: db, MINIMAX_API_KEY: "test-key" };
  await ix.handleIndexedX(req("stale query"), env, fakeFetcher(calls));
  const entry = [...db.state.cache.values()][0];
  entry.at -= 10 * 3600;                                  // ten hours old: not fresh, still usable when the budget is gone
  db.state.quota.set("indexed-x", ix.DAILY_SEARCHES);
  const before = calls.length;
  const stale = await body(await ix.handleIndexedX(req("stale query"), env, fakeFetcher(calls)));
  assert.equal(stale.status, 200); assert.equal(stale.json.stale, true); assert.equal(stale.json.cached, true); assert.ok(stale.json.cache_age_seconds >= 10 * 3600); n++;
  assert.equal(calls.length, before); n++;
  const refused = await body(await ix.handleIndexedX(req("never asked before"), env, fakeFetcher(calls)));
  assert.equal(refused.status, 429); assert.equal(refused.json.error, "daily_source_budget"); n++;
  entry.at -= 20 * 3600;                                  // thirty hours old: too old to serve
  const tooOld = await body(await ix.handleIndexedX(req("stale query"), env, fakeFetcher(calls)));
  assert.equal(tooOld.status, 429); n++;
}

// 4. a failing database never breaks a request
{
  const db = fakeDb({ failCache: true }); const calls = [];
  const env = { MINER_DB: db, MINIMAX_API_KEY: "test-key" };
  const res = await body(await ix.handleIndexedX(req("works without cache"), env, fakeFetcher(calls)));
  assert.equal(res.status, 200); assert.deepEqual(res.json.post_ids, ["1234567890123456789"]); n++;
}

// 5. a long query with a line break is searched (truncated), not refused with 422
{
  const db = fakeDb(); const calls = [];
  const env = { MINER_DB: db, MINIMAX_API_KEY: "test-key" };
  const res = await body(await ix.handleIndexedX(req("first line\n" + "word ".repeat(80)), env, fakeFetcher(calls)));
  assert.equal(res.status, 200); assert.equal(res.json.query_truncated, true); n++;
}

// 6. direct permalink confirmation is unchanged and costs no budget
{
  const db = fakeDb(); const calls = [];
  const env = { MINER_DB: db, MINIMAX_API_KEY: "test-key" };
  const res = await body(await ix.handleIndexedX(req("https://x.com/someone/status/1234567890123456789"), env, fakeFetcher(calls)));
  assert.equal(res.status, 200); assert.equal(res.json.source_kind, "public X oEmbed confirmation"); assert.equal(db.state.quota.get("indexed-x"), undefined); n++;
}
console.log(`indexed-x: ${n} assertions passed`);
