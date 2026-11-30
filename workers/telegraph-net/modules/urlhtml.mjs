// Literal HTML network declarations, including non-visible resources. No browser execution.
// Source rules: WHATWG HTML iframe/srcdoc, object/data, embed/src, forms and base.
import { parseRefresh } from "./refresh.mjs";
const rawText = new Set(["script", "style", "textarea", "title", "xmp", "iframe", "noembed", "noframes", "noscript"]);

function declarations(markup, decode) {
  const nodes = [];
  const tokens = /<!--[\s\S]*?-->|<![^>]*>|<\/?[a-z][\w:-]*\b(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi;
  let raw = null, templates = 0, count = 0;
  for (const match of markup.matchAll(tokens)) {
    if (++count > 100000) throw new Error("HTML declaration limit exceeded");
    const token = match[0];
    if (/^<!/.test(token)) continue;
    const closing = /^<\//.test(token), tag = token.match(/^<\/?([\w:-]+)/)[1].toLowerCase();
    if (raw) { if (closing && tag === raw) raw = null; continue; }
    if (tag === "template") { templates = Math.max(0, templates + (closing ? -1 : 1)); continue; }
    if (closing) continue;
    if (tag === "plaintext") break;
    if (!templates) {
      const attrs = Object.create(null);
      const rest = token.slice(tag.length + 1).replace(/\s*>$/, "");
      for (const m of rest.matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
        const key = m[1].toLowerCase();
        // HTML tokenization keeps the first duplicate attribute, not the last.
        if (!Object.hasOwn(attrs, key)) attrs[key] = decode(m[2] ?? m[3] ?? m[4] ?? "", true);
      }
      nodes.push({ tag, attrs });
    }
    // A slash does not self-close an HTML raw-text element. Do not inspect script
    // strings, textarea text, iframe fallback markup or noscript (scripting-on scope).
    if (rawText.has(tag)) raw = tag;
  }
  return nodes;
}

export function htmlDestinations(markup, documentUrl, decode) {
  const references = [], inlineDocuments = [];
  let refresh = null, limited = false, inlineBytes = 0;
  function inspect(text, inheritedBase, depth) {
    const nodes = declarations(text, decode);
    let base = inheritedBase;
    const firstBase = nodes.find(n => n.tag === "base" && Object.hasOwn(n.attrs, "href"));
    if (firstBase) { try { base = new URL(firstBase.attrs.href, inheritedBase).href; } catch { /* Retain fallback base. */ } }
    for (const node of nodes) {
      const { tag, attrs } = node;
      if (depth === 0 && !refresh && tag === "meta" && /^refresh$/i.test(attrs["http-equiv"] || "")) {
        refresh = parseRefresh(attrs.content, documentUrl, base);
      }
      if (tag === "iframe" && Object.hasOwn(attrs, "srcdoc")) {
        // srcdoc takes precedence over src, even when empty; inline URLs inherit
        // the embedding document's base. Nothing is submitted, executed or fetched.
        const bytes = new TextEncoder().encode(attrs.srcdoc).length;
        const complete = depth < 2 && inlineBytes + bytes <= 65536;
        inlineDocuments.push({ kind: "iframe", attribute: "srcdoc", depth: depth + 1,
          bytes_checked: complete ? bytes : 0, complete,
          scope: "literal form/submitter/frame/object/embed declarations only; scripts and images not scanned" });
        if (complete) { inlineBytes += bytes; inspect(attrs.srcdoc, base, depth + 1); }
        else limited = true;
        continue;
      }
      const type = (attrs.type || "").toLowerCase();
      const submitter = tag === "input" ? ["submit", "image"].includes(type) : tag === "button" &&
        (type === "submit" || (!["reset", "button"].includes(type) && !Object.hasOwn(attrs, "command") && !Object.hasOwn(attrs, "commandfor")));
      const override = submitter && Object.hasOwn(attrs, "formaction");
      const attribute = override ? "formaction" : tag === "form" ? "action" : tag === "object" ? "data" : ["iframe", "embed"].includes(tag) ? "src" : null;
      if (!attribute) continue;
      // An empty/missing form action submits to the document URL, not <base>.
      // srcdoc's document URL is about:srcdoc: it must not inherit a network
      // submission destination when its action is absent. Explicit actions still
      // use the inherited base. We observe declarations, never submit a form.
      const formDestination = tag === "form" || override;
      if (tag === "form" && /^dialog$/i.test(attrs.method || "")) continue;
      const defaulted = formDestination && (attrs[attribute] ?? "") === "";
      if (!formDestination && !attrs[attribute]) continue;
      try {
        const target = defaulted ? new URL(depth ? "about:srcdoc" : documentUrl) : new URL(attrs[attribute], base);
        if (!["http:", "https:"].includes(target.protocol)) continue;
        if (references.length >= 16) { limited = true; continue; }
        references.push({ url: target.href, kind: tag, attribute,
          ...(defaulted ? { defaulted: true, default_basis: "empty or missing action uses document URL" } : {}),
          ...(override ? { scope: "advertised submitter override; form association and browser activation not established" } : {}),
          ...(depth ? { inline_depth: depth } : {}) });
      } catch { /* Invalid/non-network declarations do not establish a threat. */ }
    }
  }
  inspect(markup, documentUrl, 0);
  return { references, refresh, inline_documents: inlineDocuments, declarations_limited: limited };
}
