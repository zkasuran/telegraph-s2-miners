// node test/call.mjs <route> "<question>" [k=v ...]   calls the handler in process
import { URL } from "node:url";
import handler from "../api/index.js";
const [route, question, ...kv] = process.argv.slice(2);
const u = new URL("https://x.test/" + route);
if (question) u.searchParams.set("question", question);
for (const p of kv) { const i = p.indexOf("="); u.searchParams.set(p.slice(0, i), p.slice(i + 1)); }
const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = b; } };
const t = Date.now();
await handler({ url: u.pathname + u.search, headers: { "x-forwarded-for": "127.0.0.1", "user-agent": "test" } }, res);
const j = JSON.parse(res.body);
console.log(`${Date.now() - t} ms`);
console.log(JSON.stringify(j, null, 1).slice(0, 2500));
