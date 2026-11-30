// Bounded literal HTML collections. No semantic labels, inferred values or browser.
import { collectionSelection } from './collections.mjs';
const voids = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
const ignored = new Set(["script", "style", "noscript", "template"]);
const blocks = new Set(["p", "div", "section", "article", "main", "h1", "h2", "h3", "h4", "h5", "h6", "li", "tr", "dt", "dd", "pre", "blockquote", "caption", "figcaption"]);
// HTML's paragraph end tag is optional before these block starts. A literal
// stack without this rule incorrectly makes following code/lists part of a p.
const closesParagraph = new Set(["address", "article", "aside", "blockquote", "dd", "details", "dialog", "div", "dl", "dt", "fieldset", "figcaption", "figure", "footer", "form", "h1", "h2", "h3", "h4", "h5", "h6", "header", "hgroup", "hr", "li", "main", "menu", "nav", "ol", "p", "pre", "search", "section", "table", "ul"]);
const paragraphScope = new Set(["applet", "button", "caption", "html", "marquee", "object", "table", "td", "th", "template"]);
const flat = value => value.replace(/\s+/g, " ").trim();

export function htmlStructure(markup, decode) {
  const root = { tag: "", attrs: {}, children: [] }, stack = [root], nodes = [];
  function paragraphIndex() {
    for (let i = stack.length - 1; i > 0; i--) {
      if (stack[i].tag === "p") return i;
      if (paragraphScope.has(stack[i].tag)) break;
    }
    return -1;
  }
  // Cell, row and row-group end tags may be omitted. Keep their boundaries
  // inside the nearest table, so an inner table cannot close an outer cell.
  function tableIndex() {
    for (let i = stack.length - 1; i > 0; i--) if (stack[i].tag === "table") return i;
    return -1;
  }
  function closeTablePart(tags, boundary) {
    for (let i = stack.length - 1; i > boundary; i--) {
      if (tags.includes(stack[i].tag)) { stack.length = i; return; }
    }
  }
  // List-item and definition end tags are optional. A new sibling closes the
  // current item inside its own list, without escaping a nested list/table.
  function closeListPart(tags, boundaries) {
    for (let i = stack.length - 1; i > 0; i--) {
      if (tags.includes(stack[i].tag)) { stack.length = i; return; }
      if (boundaries.includes(stack[i].tag) || paragraphScope.has(stack[i].tag)) return;
    }
  }
  // HTML <?...> tokens are non-content (bogus comments, or processing
  // instructions in newer HTML). Consume through the next > or EOF;
  // entity-escaped examples remain text because decoding happens afterwards.
  const tokens = /<!--[\s\S]*?-->|<![^>]*>|<\?[^>]*(?:>|$)|<\/?[a-z][\w:-]*\b(?:[^"'<>]|"[^"]*"|'[^']*')*>|[^<]+|</gi;
  let count = 0, skipLeadingPreLF = false;
  for (const match of markup.matchAll(tokens)) {
      if (++count > 100000 || stack.length > 128) throw new Error("HTML structural limit exceeded");
      const token = match[0];
    // In RCDATA, an unescaped <? is literal data, not markup. Keep title and
    // textarea content as it was before the comment-token repair.
    if (/^<\?/.test(token) && stack.some(n => n.tag === "title" || n.tag === "textarea")) {
      stack.at(-1).children.push(decode(token));
      continue;
    }
    if (/^<[!?]/.test(token)) continue;
    if (/^<\//.test(token)) {
      skipLeadingPreLF = false;
      const tag = token.match(/^<\/([\w:-]+)/)[1].toLowerCase();
      if (tag === "p") {
        const index = paragraphIndex();
        if (index < 0) {
          // HTML tree construction inserts an empty p for an unmatched </p>.
          // Record its explicit end-tag origin rather than inventing text.
          const parent = stack.at(-1);
          const node = { tag: "p", attrs: {}, children: [], index: nodes.length, hidden: parent.hidden,
            origin: "unmatched paragraph end tag", sourceOffset: match.index };
          parent.children.push(node); nodes.push(node);
        } else stack.length = index;
        continue;
      }
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].tag === tag) { stack.length = i; break; }
        // A stray end tag inside a cell is not permission to close an ancestor
        // outside that table (e.g. an enclosing definition list).
        if (stack[i].tag === "table") break;
      }
    } else if (/^<[a-z]/i.test(token)) {
      skipLeadingPreLF = false;
      const tag = token.match(/^<([\w:-]+)/)[1].toLowerCase(), attrs = {};
      if (tag === "li") closeListPart(["li"], ["ul", "ol", "menu"]);
      else if (tag === "dt" || tag === "dd") closeListPart(["dt", "dd"], ["dl"]);
      const table = tableIndex();
      if (table > 0) {
        if (tag === "td" || tag === "th") closeTablePart(["td", "th"], table);
        else if (tag === "tr") closeTablePart(["tr"], table);
        else if (["thead", "tbody", "tfoot"].includes(tag)) {
          closeTablePart(["tr"], table);
          closeTablePart(["thead", "tbody", "tfoot"], table);
        }
      }
      if (closesParagraph.has(tag)) {
        const index = paragraphIndex();
        if (index > 0) stack.length = index;
      }
      // In HTML, a slash immediately following an unquoted attribute value is
      // part of that value (not a self-closing marker). Keep canonical URLs exact.
      const rest = token.slice(tag.length + 1).replace(/\s*>$/, "");
      for (const m of rest.matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
        const key = m[1].toLowerCase();
         if (!["__proto__", "constructor", "prototype"].includes(key)) attrs[key] = decode(m[2] ?? m[3] ?? m[4] ?? "", true);
      }
      const parent = stack.at(-1);
      const node = { tag, attrs, children: [], index: nodes.length, sourceOffset: match.index, hidden: parent.hidden || ignored.has(tag) || Object.hasOwn(attrs, "hidden") || attrs["aria-hidden"] === "true" };
      parent.children.push(node); nodes.push(node);
      if (!voids.has(tag) && !/(?:^<[\w:-]+|\s|["'])\/\s*>$/.test(token)) stack.push(node);
      // A single LF immediately after a pre start is HTML syntax, not code.
      skipLeadingPreLF = tag === "pre";
    } else {
      let value = decode(token);
      if (skipLeadingPreLF && value.startsWith("\n")) value = value.slice(1);
      skipLeadingPreLF = false;
      stack.at(-1).children.push(value);
    }
  }
  function text(node, layout = false) {
    if (typeof node === "string") return node;
    if (node.hidden) return "";
    // An explicit line break separates source text even in a flattened cell,
    // heading or paragraph. Dropping it fuses adjacent words (e.g. Unit<BR>name).
    // Preformatted selectors retain the literal break rather than losing it.
    if (node.tag === "br") return "\n";
    const value = node.children.map(c => text(c, layout)).join("");
    if (!layout) return value;
    return value + (node.tag === "td" || node.tag === "th" ? "\t" : blocks.has(node.tag) ? "\n" : "");
  }
  const visible = nodes.filter(n => !n.hidden);
  function descendants(node, tag) {
    const found = [];
    for (const child of node.children) if (typeof child === "object" && !child.hidden) {
      if (child.tag === tag) found.push(child);
      // A nested table's rows belong to that table, not the outer one.
      if (child.tag !== "table") found.push(...descendants(child, tag));
    }
    return found;
  }
  const main = visible.filter(n => n.tag === "main" || n.attrs.role === "main");
  const articles = visible.filter(n => n.tag === "article");
  const namedContent = visible.filter(n => /^(?:content|main-content|main_content|maincontent)$/i.test(n.attrs.id || "") && flat(text(n)).length >= 200);
  // Prefer explicit semantic regions. A unique content-labelled container is
  // used only when the publisher supplied no semantic main/article region.
  const region = main.length === 1 ? main[0] : articles.length === 1 ? articles[0] : !main.length && !articles.length && namedContent.length === 1 ? namedContent[0] : null;
  const boilerplate = new Set(["head", "nav", "aside", "footer"]);
  // Some publishers use DIV/SECTION rather than semantic navigation/footer
  // elements. Match complete, explicit container labels only; prose and
  // selectors still retain these nodes, and words such as "menu" in an
  // article are not grounds for removal. Do not suppress article headers.
  const boilerplateLabel = /^(?:nav|navigation|navbar|sidebar|footer|mainmenu|submenu|searchmenu|(?:article|page|site|document|content)[_-](?:nav|navigation|sidebar|footer))$/i;
  function labelledBoilerplate(node) {
    return [node.attrs.id || "", ...(node.attrs.class || "").split(/\s+/)].some(label => boilerplateLabel.test(label));
  }
  function readable(node, pre = false) {
    if (typeof node === "string") return pre ? node : node.replace(/\s+/g, " ");
    if (node.hidden || boilerplate.has(node.tag) || labelledBoilerplate(node) || ["navigation", "complementary", "contentinfo"].includes(node.attrs.role)) return "";
    if (node.tag === "br") return "\n";
    if (node.tag === "pre") return "\n" + node.children.map(c => readable(c, true)).join("") + "\n";
    const value = node.children.map(c => readable(c, pre)).join("");
    if (pre) return value;
    return value + (node.tag === "td" || node.tag === "th" ? "\t" : blocks.has(node.tag) ? "\n" : "");
  }
  const readableText = readable(region || visible.find(n => n.tag === "body") || root).trim();
  return {
    nodes: visible,
    text,
    // Use the same source-grounded readable projection as document content.
    // Re-flattening the main tree includes navigation and destroys code spaces.
    get mainText() {
      return main.length === 1 ? readableText : null;
    },
    readableText,
    contentRegion: region ? { path: `html.${region.index}.${region.tag}`, selection: main.length === 1 ? "unique main/role=main" : articles.length === 1 ? "unique article" : "unique publisher-labelled content container" } : { path: "html.body", selection: "body excluding explicit navigation, aside, footer and hidden regions" },
    field(field) {
      const name = field.toLowerCase().trim();
      if (["canonical url", "canonical_url", "canonical"].includes(name)) {
        const matches = visible.filter(n => n.tag === "link" && (n.attrs.rel || "").toLowerCase().split(/\s+/).includes("canonical") && n.attrs.href).map(n => ({ value: n.attrs.href, path: `html.${n.index}.link.@href` }));
        const values = [...new Set(matches.map(m => m.value))];
        return values.length === 1 ? matches[0] : null;
      }
      if (["html language", "html lang", "lang"].includes(name)) {
        const matches = visible.filter(n => n.tag === "html" && n.attrs.lang).map(n => ({ value: n.attrs.lang, path: `html.${n.index}.html.@lang` }));
        return matches.length === 1 ? matches[0] : null;
      }
      // Explicit publisher captions and quotations are literal collections.
      // Never infer a caption or quotation from nearby prose or punctuation.
      const collection = name.match(/^(h[1-6]|headings|pre|paragraphs|terms|definitions|listitems|captions|figcaptions|blockquotes|tables)(?=$|\.|\[)/);
      const kind = collection?.[1], suffix = collection ? name.slice(kind.length) : '';
      if (kind && kind !== 'tables') {
        const tag = ({ paragraphs: "p", terms: "dt", definitions: "dd", listitems: "li", captions: "caption", figcaptions: "figcaption", blockquotes: "blockquote" })[kind] || kind;
        const selected = visible.filter(n => kind === "headings" ? /^h[1-6]$/.test(n.tag) : n.tag === tag);
        const matches = selected.map(n => ({ value: kind === "pre" ? text(n) : flat(text(n)), path: `html.${n.index}.${n.tag}`, source_offset: n.sourceOffset,
          ...(n.origin ? { origin: n.origin } : {}) }));
        return collectionSelection(matches, suffix, `html.${kind}`);
      }
      if (kind === "tables") {
        const matches = visible.filter(n => n.tag === "table").map(n => {
          // Indexed selectors need one table, not every table on a large page.
          // Preserve DOM order and evidence, and copy values only on selection.
          let value;
          return { get value() {
            if (value) return value;
            const caption = descendants(n, "caption")[0];
            // Preserve real block and nested-cell boundaries before flattening;
            // inline spans still join without adding unsupported whitespace.
            const rows = descendants(n, "tr").map(row => row.children.filter(c => typeof c === "object" && !c.hidden && (c.tag === "th" || c.tag === "td")).map(c => flat(text(c, true)))).filter(row => row.length);
            return value = { caption: caption ? flat(text(caption)) : "", rows };
          }, path: `html.${n.index}.table` };
        });
        return collectionSelection(matches, suffix, "html.tables");
      }
      if (name === "readable text") return { value: readableText, path: this.contentRegion.path, selection: this.contentRegion.selection };
      if (name === "main text" && main.length === 1) return { value: this.mainText, path: `html.${main[0].index}.main` };
      return null;
    }
  };
}
