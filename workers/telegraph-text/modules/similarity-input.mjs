// Narrow input adapter around the exact downloaded production worker.
// Do not normalize quotation marks inside the source sentences.
import original from "./worker.mjs";

const pairs = [
  ["text1", "text2"], ["a", "b"], ["s1", "s2"],
  ["sentence1", "sentence2"], ["source", "suspect"],
  ["left", "right"], ["first", "second"]
];
const textKeys = ["text", "question", "query", "q", "input", "content",
  "document", "passage", "body", "message", "prompt"];
const prefix = "(?:compare (?:the )?(?:semantic )?similarity (?:of|between)|what is (?:the )?(?:semantic )?similarity (?:of|between)|how similar(?: in meaning)? are)";
// Exactly two balanced double-curly quotations, with no nested/ambiguous quotes.
const question = new RegExp("^" + prefix + "\\s+“([^“”]+)”\\s+and\\s+“([^“”]+)”\\s*[?.]?$", "i");

export function typographicPair(q) {
  if (pairs.some(([a, b]) => q.get(a)?.trim() && q.get(b)?.trim())) return null;
  const whole = textKeys.map(key => q.get(key)?.trim()).find(Boolean);
  if (!whole) return null;
  const match = whole.match(question);
  if (!match || !match[1].trim() || !match[2].trim()) return null;
  return [match[1].trim(), match[2].trim()];
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname.replace(/\/+$/, "") === "/similarity") {
      const pair = typographicPair(url.searchParams);
      if (pair) {
        url.searchParams.set("text1", pair[0]);
        url.searchParams.set("text2", pair[1]);
        request = new Request(url, request);
      }
    }
    return original.fetch(request, env, ctx);
  }
};
