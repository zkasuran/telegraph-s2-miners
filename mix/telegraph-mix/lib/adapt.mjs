// Run a fetch-style handler (Request in, Response out) behind a Vercel Node function.
export async function run(handler, req, res, stripPrefix = "/api") {
  const url = new URL(req.url, "https://" + (req.headers.host || "localhost"));
  url.pathname = url.pathname.startsWith(stripPrefix) ? url.pathname.slice(stripPrefix.length) || "/" : url.pathname;
  const out = await handler(new Request(url, { method: req.method === "POST" ? "GET" : req.method }));
  res.statusCode = out.status;
  out.headers.forEach((v, k) => res.setHeader(k, v));
  res.end(await out.text());
}
