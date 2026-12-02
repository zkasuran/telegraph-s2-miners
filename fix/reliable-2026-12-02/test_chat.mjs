// Unit tests for the chat miner changes of 2026-12-02 (brief repair, tolerant model output, stored replies, daily budget). Run: node test_chat.mjs
// No network and no real D1: the database and the model are small fakes.
import assert from "node:assert/strict";
import path from "node:path";
const parts = path.resolve(new URL("./modules/", import.meta.url).pathname);
const chat = await import(path.join(parts, "chat.mjs"));
let n = 0;

// ---- repairBrief
const long = "A TCP connection is reliable and ordered while UDP is connectionless and faster for games";   // 90 characters
assert.ok([...long].length > 80);
const cut = chat.repairBrief(long, "x");
assert.ok([...cut].length <= 80 && cut.endsWith("…") && !/\s…$/u.test(cut) && long.startsWith(cut.slice(0, -1)), cut); n++;
assert.equal(chat.repairBrief("Line one\nline two", "r"), "Line one line two"); n++;
assert.equal(chat.repairBrief("", "The seasons come from the tilt of the axis. More text follows."), "The seasons come from the tilt of the axis."); n++;
assert.equal(chat.repairBrief("   ", "No punctuation at all in this reply"), "No punctuation at all in this reply"); n++;
const wide = chat.repairBrief("é".repeat(100), "r");
assert.ok([...wide].length <= 80 && new TextEncoder().encode(wide).length <= 256); n++;

// ---- normalizeReply
{
  const r = chat.normalizeReply({ reply: "Likely yes, because of the trend.", verdict: "Likely", brief: long });
  assert.equal(r.verdict, "Likely"); assert.ok([...r.brief].length <= 80); n++;
  const r2 = chat.normalizeReply({ reply: "Ordinary answer.", verdict: "Likely", brief: "ok" });
  assert.equal(r2.verdict, "Uncertain", "a Likely field on an ordinary answer stays Uncertain"); n++;
  const r3 = chat.normalizeReply({ reply: "Unlikely to happen soon.", verdict: "Maybe", brief: "x" });
  assert.equal(r3.verdict, "Uncertain", "an unknown verdict word no longer fails the call"); n++;
  assert.throws(() => chat.normalizeReply({ reply: "  ", brief: "x" }), (e) => e.code === "invalid_model_reply" && e.status === 502); n++;
  assert.throws(() => chat.normalizeReply({ brief: "x" }), (e) => e.code === "invalid_model_reply"); n++;
}

// ---- parseModelContent
assert.deepEqual(chat.parseModelContent('{"reply":"a","verdict":"Uncertain","brief":"b"}'), { reply: "a", verdict: "Uncertain", brief: "b" }); n++;
assert.equal(chat.parseModelContent('```json\n{"reply":"fenced","verdict":"Uncertain","brief":"b"}\n```').reply, "fenced"); n++;
assert.equal(chat.parseModelContent('Here you go: {"reply":"wrapped","verdict":"Uncertain","brief":"b"} done').reply, "wrapped"); n++;
assert.equal(chat.parseModelContent('<think>hidden</think>{"reply":"after think","verdict":"Uncertain","brief":"b"}').reply, "after think"); n++;
assert.equal(chat.parseModelContent("Just a plain sentence from the model.").reply, "Just a plain sentence from the model."); n++;
assert.throws(() => chat.parseModelContent('{"reply": "cut off'), (e) => e.code === "model_reply_not_json"); n++;
assert.throws(() => chat.parseModelContent("   "), (e) => e.code === "model_reply_not_json"); n++;

// ---- handleChat with a fake D1 and a fake model
function fakeDb() {
  const state = { calls: 0, cache: new Map() };
  const session = () => ({
    prepare(sql) {
      const make = (args) => ({
        async first() {
          if (/s2_chat_quota/.test(sql)) { if (state.calls >= 48) return null; state.calls++; return { calls: state.calls }; }
          if (/FROM s2_chat_cache/.test(sql)) { const row = state.cache.get(args[0]); return row ? { at: row.at, body: row.body } : null; }
          throw new Error("unexpected first " + sql);
        },
        async run() {
          if (/CREATE TABLE/.test(sql)) return {};
          if (/INSERT OR REPLACE INTO s2_chat_cache/.test(sql)) { state.cache.set(args[0], { at: args[1], body: args[2] }); return {}; }
          throw new Error("unexpected run " + sql);
        },
        bind: (...a) => make(a),
      });
      return make([]);
    },
  });
  return { withSession: session, state };
}
const modelAnswer = (content, extra = {}) => new Response(JSON.stringify({ base_resp: { status_code: 0 }, model: chat.MODEL, choices: [{ finish_reason: "stop", message: { content } }], ...extra }),
  { status: 200, headers: { "content-type": "application/json" } });
const R = (m) => new Request("https://m.workers.dev/miners/v3/chat?message=" + encodeURIComponent(m));
const run = async (m, env, fetcher) => { const r = await chat.handleChat(R(m), env, fetcher); return { status: r.status, json: await r.json() }; };

{
  const db = fakeDb(); let model = 0;
  const env = { CHAT_DB: db, MINIMAX_API_KEY: "test-key" };
  const fetcher = async () => { model++; return modelAnswer(JSON.stringify({ reply: "TCP is reliable and ordered. UDP is faster. Pick UDP for fast-paced games.", verdict: "Uncertain", brief: long })); };
  const a = await run("TCP or UDP for a game server?", env, fetcher);
  assert.equal(a.status, 200); assert.ok([...a.json.brief].length <= 80); assert.equal(a.json.cached, undefined); n++;
  const b = await run("tcp or udp for a game server?", env, fetcher);
  assert.equal(b.status, 200); assert.equal(b.json.cached, true); assert.equal(model, 1, "a repeated message does not call the model again"); assert.equal(db.state.calls, 1); n++;
  // budget used up: a new message is refused, the same message is served from the stored reply
  db.state.calls = 48;
  const c = await run("TCP or UDP for a game server?", env, fetcher);
  assert.equal(c.status, 200); assert.equal(c.json.cached, true); n++;
  [...db.state.cache.values()][0].at -= 10 * 3600;
  const d = await run("TCP or UDP for a game server?", env, fetcher);
  assert.equal(d.status, 200); assert.equal(d.json.stale, true); n++;
  const e = await run("A brand new question", env, fetcher);
  assert.equal(e.status, 429); assert.equal(e.json.error, "daily_chat_budget"); n++;
}
{
  const db = fakeDb();
  const env = { CHAT_DB: db, MINIMAX_API_KEY: "test-key" };
  const fenced = async () => modelAnswer('```json\n{"reply":"Plain answer.","verdict":"Uncertain","brief":"Plain answer."}\n```');
  const res = await run("fenced model output", env, fenced);
  assert.equal(res.status, 200); assert.equal(res.json.reply, "Plain answer."); n++;
  const incomplete = async () => modelAnswer('{"reply":"cut', {});
  const bad = await run("model output is cut off", env, incomplete);
  assert.equal(bad.status, 502); assert.equal(bad.json.error, "model_reply_not_json"); n++;
}
{
  const env = { CHAT_DB: { withSession() { return { prepare() { throw new Error("d1 down"); } }; } }, MINIMAX_API_KEY: "test-key" };
  const res = await chat.handleChat(R("database down"), env, async () => modelAnswer("{}"));
  assert.ok(res.status >= 500); n++;   // the budget is a real gate: with no database the miner refuses, exactly as before the change
}
console.log(`chat: ${n} assertions passed`);
