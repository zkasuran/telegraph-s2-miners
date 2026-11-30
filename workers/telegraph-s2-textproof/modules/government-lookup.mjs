// Verify complete source bodies, never infer authenticity from a search hit/miss.
// Only government executive orders are eligible for this public-domain reader.
const API = "https://www.federalregister.gov/api/v1/documents.json";
const POLICY = "https://www.govinfo.gov/about/policies#copyright";
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function decode(text) {
  const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
    mdash: "—", ndash: "–", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", hellip: "…" };
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, key) => {
    if (key[0] !== "#") return entities[key.toLowerCase()] ?? all;
    const cp = key[1].toLowerCase() === "x" ? parseInt(key.slice(2), 16) : parseInt(key.slice(1), 10);
    return cp > 0 && cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff) ? String.fromCodePoint(cp) : all;
  });
}

export function governmentParagraphs(html, normalize) {
  const rows = [], stack = [];
  let current = null;
  for (const token of html.matchAll(/<!--[\s\S]*?-->|<[^>]*>|[^<]+/g)) {
    const value = token[0];
    if (value.startsWith("<!--")) continue;
    if (!value.startsWith("<")) {
      if (current !== null && !stack.some(x => x.skip)) current += decode(value);
      continue;
    }
    const match = value.match(/^<\s*(\/?)\s*([a-z0-9]+)/i);
    if (!match) continue;
    const name = match[2].toLowerCase();
    if (match[1]) {
      if (name === "p" && current !== null) {
        const row = normalize(current); if (row) rows.push(row); current = null;
      }
      const i = stack.findLastIndex(x => x.name === name);
      if (i >= 0) stack.splice(i);
    } else {
      if (name === "p") current = "";
      if (name === "br" && current !== null) current += " ";
      const skip = ["script", "style", "svg", "sup"].includes(name)
        || /class\s*=\s*["'][^"']*document-markup/i.test(value);
      if (!["br", "img", "hr", "meta", "link", "input", "wbr"].includes(name) && !value.endsWith("/>")) stack.push({ name, skip });
    }
  }
  return rows;
}

export function governmentIndependent(html, normalize) {
  const pre = html.match(/<pre\b[^>]*>([\s\S]*?)<\/pre>/i);
  if (!pre) throw new Error("government_invalid_publication_body");
  return [normalize(decode(pre[1].replace(/<[^>]+>/g, "")).replace(/\[\[Page \d+\]\]/g, " "))];
}

// A second, disclosed comparison for the two government publication renderings.
// Do not replace the strict normalized match or touch words/numbers/other marks.
// Paired GPO double quotes and space-before-dot section labels are observed in
// the fetched bodies. In particular, preserve line-end hyphens and em dashes.
export function governmentRendering(text) {
  return text.replace(/\b(Section|Sec\.)\s+(\d+)\s+\./g, "$1 $2.")
    .replace(/``([^`]*?)''/g, '"$1"');
}

function allowedURL(url, host, path) {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || parsed.hostname !== host || parsed.port || parsed.username || parsed.password || !path.test(parsed.pathname)) throw new Error("government_invalid_source_url");
  return parsed.href;
}

export function governmentSearchAnchor(wanted) {
  // The ceremonial opening is shared by thousands of orders. Use the following
  // policy prose for discovery, while findMatch still checks the ENTIRE input.
  const opening = /^By the authority vested in me as President by the Constitution and the laws of the United States of America, it is hereby ordered:\s*/i;
  let discovery = wanted;
  if (opening.test(wanted)) {
    const remainder = wanted.replace(opening, "").replace(/^(?:Section|Sec\.)\s+\d+\s*\.\s*[^.!?\n]{1,80}\.\s*/i, "");
    if (remainder.length >= 80 && remainder.split(/\s+/).length >= 12) discovery = remainder;
  }
  return discovery.replace(/["“”]/g, " ").slice(0, 160).replace(/\s+\S*$/, "");
}

export async function lookupGovernment(wanted, helpers) {
  const { upstream, normalize, findMatch, rememberDocument } = helpers;
  // One bounded fallback, sharing the existing isolate cooldown/in-flight/cache.
  // Search is discovery only; the complete normalized input must occur in bodies.
  const deadline = helpers.deadline ?? Date.now() + 6500;
  const anchor = governmentSearchAnchor(wanted);
  const query = new URLSearchParams({ "conditions[term]": '"' + anchor + '"',
    "conditions[presidential_document_type]": "executive_order", per_page: "1" });
  const searchURL = API + "?" + query;
  const checked = [];
  try {
    const search = await upstream(searchURL, "json", deadline);
    if (!Number.isInteger(search.body.count) || (search.body.count > 0 && !Array.isArray(search.body.results))) throw new Error("government_invalid_search_response");
    if (search.body.count === 0) return { kind: "no_search_result", checked_candidates: checked };
    const hit = search.body.results[0];
    if (!hit || hit.type !== "Presidential Document" || !/^\d{4}-\d{4,6}$/.test(hit.document_number) || !/^\d{4}-\d{2}-\d{2}$/.test(hit.publication_date) || typeof hit.title !== "string") throw new Error("government_invalid_search_candidate");
    const number = hit.document_number;
    const datePath = hit.publication_date.replaceAll("-", "/");
    const primaryURL = allowedURL(`https://www.federalregister.gov/documents/full_text/html/${datePath}/${number}.html`, "www.federalregister.gov", /^\/documents\/full_text\/html\/\d{4}\/\d{2}\/\d{2}\/\d{4}-\d{4,6}\.html$/);
    const independentURL = allowedURL(hit.pdf_url.replace("/pdf/", "/html/").replace(/\.pdf$/, ".htm"), "www.govinfo.gov", new RegExp(`^/content/pkg/FR-${hit.publication_date}/html/${number}\\.htm$`));
    await sleep(350);
    const primary = await upstream(primaryURL, "html", deadline);
    const doc = { source_title: hit.title, source_provider: "FederalRegister.gov publication rendering",
      source_url: primaryURL, document_number: number, as_of: primary.as_of,
      paragraphs: governmentParagraphs(primary.body, normalize), independent_url: independentURL,
      independent_rendering_comparison: "Government section-label spacing and paired GPO double-quote typography only",
      independent_provider: "U.S. Government Publishing Office", license: "Public domain (U.S. government official-duty text; 17 U.S.C. 105)",
      copyright_policy: POLICY, attribution: `Office of the Federal Register / Executive Office of the President, ${hit.title}, FR Doc. ${number}` };
    let match = findMatch(doc, wanted);
    // A full rendering agreement only warrants checking the other distribution;
    // it is never sufficient to return a match. The input must occur strictly in
    // the fetched GPO body before findMatch can make GPO the quoted source.
    if (!match && !governmentRendering(normalize(doc.paragraphs.join(" "))).includes(governmentRendering(wanted))) {
      return { kind: "candidates_not_matching", checked_candidates: [{ document_number: number, url: primaryURL, full_match: false }] };
    }
    try {
      await sleep(350);
      const independent = await upstream(independentURL, "html", deadline);
      doc.independent_paragraphs = governmentIndependent(independent.body, normalize);
      doc.independent_as_of = independent.as_of;
      // findMatch indexes immutable docs; use a new object after adding a body.
      match = findMatch({ ...doc }, wanted);
    } catch (e) {
      doc.independent_error = e.name === "AbortError" ? "source_timeout" : e.message;
      match = findMatch({ ...doc }, wanted);
    }
    if (!match) return { kind: doc.independent_error ? "source_unavailable" : "candidates_not_matching",
      ...(doc.independent_error ? { detail: doc.independent_error } : {}),
      checked_candidates: [{ document_number: number, url: primaryURL, full_match: false,
        checked_source: independentURL, ...(doc.independent_error ? { independent_error: doc.independent_error } : {}) }] };
    // Cache the original two-body record: each later quotation selects its own
    // strictly matching distribution and metadata, independent of request order.
    rememberDocument({ ...doc });
    checked.push({ document_number: number, url: match.doc.source_url, full_match: true, independent_match: match.independentMatch,
      independent_rendering_match: match.independentRenderingMatch ?? null,
      ...(match.doc.independent_error ? { independent_error: match.doc.independent_error } : {}) });
    return { kind: "source_match", match, url: match.doc.source_url, as_of: match.doc.as_of, checked_candidates: checked };
  } catch (e) {
    return { kind: "source_unavailable", detail: e.name === "AbortError" ? "source_timeout" : e.message, checked_candidates: checked };
  }
}
