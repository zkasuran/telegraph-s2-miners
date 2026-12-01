import { sslCheck } from "../lib/ssl.mjs";
export const config = { maxDuration: 30 };
export default async function handler(req, res) {
  let out;
  try { out = await sslCheck(new URL(req.url, "https://x.test").searchParams); }
  catch (e) { out = new Response(JSON.stringify({ status: "unavailable", verified: false, confidence: 0, error: "internal_error", message: String(e.message || e).slice(0, 200) }), { status: 200, headers: { "content-type": "application/json; charset=utf-8" } }); }
  res.statusCode = out.status;
  out.headers.forEach((v, k) => res.setHeader(k, v));
  res.end(await out.text());
}
