// Source-preserving adapter for the calibrated route; all original modules stay intact.
import original from "./worker.mjs";

const aliases = [["text1", "text2"], ["sentence1", "sentence2"], ["a", "b"],
  ["s1", "s2"], ["source", "suspect"], ["left", "right"], ["first", "second"]];
const singles = ["text", "question", "query", "q", "input", "content", "document", "passage", "body", "message", "prompt"];
const prefix = "(?:compare (?:the )?(?:semantic )?similarity (?:of|between)|what is (?:the )?(?:semantic )?similarity (?:of|between)|how similar(?: in meaning)? are)";
const quoted = '"(?:[^"\\\\]|\\\\.)*"';
const straight = new RegExp("^" + prefix + "\\s+(" + quoted + ")\\s+and\\s+(" + quoted + ")\\s*[?.]?$", "i");
const curly = new RegExp("^" + prefix + "\\s+“([^“”]+)”\\s+and\\s+“([^“”]+)”\\s*[?.]?$", "i");

export function questionPair(params) {
  // Retain existing strict handling of explicit, incomplete, duplicate or mixed aliases.
  if (aliases.some(([a, b]) => params.has(a) || params.has(b))) return null;
  const present = singles.filter(k => params.has(k));
  if (present.length !== 1 || params.getAll(present[0]).length !== 1) return null;
  const whole = params.get(present[0]).trim();
  let pair;
  const jsonMatch = whole.match(straight);
  if (jsonMatch) {
    try { pair = [JSON.parse(jsonMatch[1]), JSON.parse(jsonMatch[2])]; }
    catch { return null; }
  } else {
    const match = whole.match(curly);
    if (!match) return null;
    pair = [match[1], match[2]];
  }
  pair = pair.map(t => t.trim());
  return pair.every(Boolean) ? pair : null;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname.replace(/\/+$/, "") === "/similarity-calibrated") {
      const pair = questionPair(url.searchParams);
      if (pair) {
        url.searchParams.set("text1", pair[0]);
        url.searchParams.set("text2", pair[1]);
        request = new Request(url, request);
      }
    }
    return original.fetch(request, env, ctx);
  }
};
