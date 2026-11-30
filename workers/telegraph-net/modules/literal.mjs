// Document-format and literal-pattern helpers. Values are always source substrings.
// XML attributes use @name; namespaces keep their prefix; no DTD/external entities.
import { collectionSelection } from './collections.mjs';
export function xmlDocument(raw, decode, htmlText) {
  if (/<!DOCTYPE|<!ENTITY/i.test(raw)) throw new Error("XML DTDs and entities are not supported");
  const tokens = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<\/?[A-Za-z_][\w:.-]*(?:[^"'<>]|"[^"]*"|'[^']*')*>|[^<]+/g;
  const stack = [{ name: "", attributes: {}, children: [], chunks: [] }];
  let count = 0, end = 0;
  const visible = [];
  for (const match of raw.matchAll(tokens)) {
    if (match.index !== end) throw new Error("Malformed XML markup");
    end = match.index + match[0].length;
    if (++count > 50000 || stack.length > 64) throw new Error("XML structural limit exceeded");
    const token = match[0], node = stack.at(-1);
    if (token.startsWith("<!--") || token.startsWith("<?")) continue;
    if (token.startsWith("<![CDATA[")) {
      const text = token.slice(9, -3);
      node.chunks.push(text);
      visible.push(htmlText(text));
    } else if (token.startsWith("</")) {
      const name = token.match(/^<\/([^\s>]+)/)?.[1];
      if (stack.length === 1 || name !== node.name) throw new Error("Mismatched XML close tag");
      stack.pop();
      stack.at(-1).children.push(node);
    } else if (token.startsWith("<")) {
      const name = token.match(/^<([^\s/>]+)/)?.[1];
      const attributes = {};
      for (const m of token.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
        if (!["__proto__", "constructor", "prototype"].includes(m[1])) attributes["@" + m[1]] = decode(m[2] ?? m[3]);
      }
      const child = { name, attributes, children: [], chunks: [] };
      if (/\/\s*>$/.test(token)) node.children.push(child); else stack.push(child);
    } else {
      const text = decode(token);
      node.chunks.push(text);
      if (text.trim()) visible.push(text.trim());
    }
  }
  if (end !== raw.length || stack.length !== 1 || stack[0].children.length !== 1 || stack[0].chunks.join("").trim()) throw new Error("Incomplete XML document");
  function value(node) {
    const text = node.chunks.join("").trim();
    if (!node.children.length && !Object.keys(node.attributes).length) return text;
    const result = { ...node.attributes };
    if (text) result._text = text;
    for (const child of node.children) {
      if (["__proto__", "constructor", "prototype"].includes(child.name)) continue;
      const next = value(child);
      if (Object.hasOwn(result, child.name)) {
        if (!Array.isArray(result[child.name])) result[child.name] = [result[child.name]];
        result[child.name].push(next);
      } else result[child.name] = next;
    }
    return result;
  }
  const document = stack[0].children[0];
  const root = value(document);
  const object = { [document.name]: root };
  const title = typeof root?.title === "string" ? root.title : typeof root?.title?._text === "string" ? root.title._text : "";
  return { root, object, title, text: visible.filter(Boolean).join("\n"), metadata: {}, format: "xml" };
}

export function unwrappedTask(text) {
  // Recognize explicit transport envelopes, not arbitrary JSON documents.
  try {
    const value = JSON.parse(text);
    const p = value?.params && typeof value.params === "object" ? value.params : value;
    if (typeof p?.content === "string" && (typeof p?.fields === "string" || Array.isArray(p?.fields))) return { content: p.content, fields: p.fields };
  } catch {}
  const m = text.match(/^(?:please\s+)?(?:extract|return|provide|pull out)\s+(?:the\s+)?([\s\S]*?)\s+from\s*(?:(?:the\s+)?following\s+|this\s+|the\s+)?(?:(?:content|text|document|page|passage|invoice|receipt|HTML|JSON|CSV)\s*)?:\s*([\s\S]+)$/i);
  if (!m) return null;
  let content = m[2];
  if (content.startsWith('"') && content.endsWith('"')) {
    try { content = JSON.parse(content); } catch { content = content.slice(1,-1); }
  } else if (content.startsWith("'") && content.endsWith("'")) content = content.slice(1,-1);
  return { content, fields: m[1] };
}

function strings(doc) {
  if (doc.format !== "json" && doc.format !== "csv") return [doc.text, ...(doc.literalAttributes || [])];
  const result = [];
  let visited = 0;
  function walk(value, depth) {
    if (++visited > 50000 || depth > 64) return;
    if (typeof value === "string") result.push(value);
    else if (value && typeof value === "object") for (const v of Object.values(value)) walk(v,depth+1);
  }
  walk(doc.object, 0);
  return result;
}

export function collectionField(doc, field) {
  // Normalize only the label, never erase an explicit index or malformed path.
  // Otherwise urls.0 silently returns all URLs and cannot fit a scalar brief.
  const selection = field.toLowerCase().trim().match(/^([a-z][a-z _-]*)([.\[].*)?$/);
  if (!selection) return null;
  const n = selection[1].replace(/[^a-z]/g, ""), suffix = selection[2] || '';
  const patterns = {
    emails: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    urls: /https?:\/\/[^\s<>"']+/gi,
    // Recognize both printed English date orders; return the exact substring.
    // A day-first date still needs its year: do not infer one from nearby text.
    dates: /\b(?:\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])|(?:0?[1-9]|[12]\d|3[01])[\/.](?:0?[1-9]|1[0-2])[\/.]\d{4}|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:,)?\s+\d{4}|(?:0?[1-9]|[12]\d|3[01])(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)(?:,)?\s+\d{4})\b/gi,
    quantities: /(?:^|[^\p{L}\p{N}])([+-]?\d+(?:[.,]\d+)?\s*(?:km|mi|cm|mm|kg|mg|ml|mL|kWh|MHz|GHz|GB|MB|°C|°F|degrees?|percent|%|hours?|minutes?|seconds?))(?=$|[^\p{L}\p{N}])/giu,
    amounts: /(?:[$€£¥]\s*\d+(?:,\d{3})*(?:\.\d+)?|\b\d+(?:,\d{3})*(?:\.\d+)?\s*(?:USD|EUR|GBP|JPY|CAD|AUD|CHF|INR)\b)/g,
    phones: /(?<![\p{L}\p{N}])(?:\+\d{1,3}[ .-]?|1[ .-])?(?:\(\d{2,4}\)|\d{2,4})[ .-]\d{3,4}[ .-]\d{3,4}(?![\p{L}\p{N}])/gu,
  };
  const key = ({ emailaddresses:"emails", emailaddress:"emails", links:"urls", websites:"urls", phonenumbers:"phones", telephones:"phones", monetaryamounts:"amounts", quantityandunits:"quantities", quantitiesandunits:"quantities" })[n] || n;
  if (!patterns[key]) return null;
  const candidates = [], seen = new Set();
  for (const [index, text] of strings(doc).entries()) for (const m of text.matchAll(patterns[key])) {
    let value = key === "quantities" ? m[1] : m[0];
    if (key === "urls") {
      value = value.replace(/[.,;!?]+$/, "");
      while (value.endsWith(")") && (value.match(/\)/g) || []).length > (value.match(/\(/g) || []).length) value = value.slice(0,-1);
    }
    if (key === "phones" && (/^\d{4}-\d{2}-\d{2}$/.test(value) || value.replace(/\D/g, "").length < 7)) continue;
    if (!seen.has(value)) { seen.add(value); candidates.push({ value, path: `${doc.format === "json" ? "json.string" : "text"}.${index}`, quote: value }); }
  }
  return collectionSelection(candidates, suffix, `literal.${key}`);
}
