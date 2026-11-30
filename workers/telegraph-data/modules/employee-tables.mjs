// Extract reported staffing from explicitly labelled annual-report tables.
// No issuer headcount constants; years, scale, columns and scopes come from HTML.
export function visibleText(html) {
  return String(html).replace(/<(script|style|ix:header)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi, ' ')
    .replace(/<span\b(?=[^>]*\btop\s*:\s*-)[^>]*>\s*\d{1,2}\s*<\/span>/gi, ' ')
    .replace(/<[^>]*>/g, ' ').replace(/&(?:nbsp|#160);/gi, ' ')
    .replace(/&amp;/g, '&').replace(/&(?:rsquo|#8217);/g, "'")
    .replace(/&#(?:x([0-9a-f]+)|(\d+));/gi, (_, x, n) => {
      const code = parseInt(x || n, x ? 16 : 10);
      return code <= 0x10ffff ? String.fromCodePoint(code) : ' ';
    }).replace(/[\u200b\ufeff]/g, '').replace(/\s+/g, ' ').trim();
}
const count = text => /^\d[\d,]*(?:\.\d+)?$/.test(text) ? Number(text.replaceAll(',', '')) : null;

export function extractTableEmployees(html, reportDate) {
  const year = reportDate?.slice(0, 4);
  if (!/^\d{4}$/.test(year || '')) return null;
  const candidates = [];
  for (const table of html.matchAll(/<table\b[^>]*>[\s\S]*?<\/table>/gi)) {
    const text = visibleText(table[0]);
    const rows = [...table[0].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(r =>
      [...r[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(c => visibleText(c[1])).filter(Boolean));
    // The SAP-style gender table explicitly labels physical headcount and FTE
    // separately. Read the first current-year HEADCOUNT column, not the FTE.
    const total = rows.find(r => /^Total employees$/i.test(r[0]));
    const years = text.match(/\b20\d{2}\b/g) || [];
    if (total && years[0] === year && /Number of Employees.*\(headcount\).*\(full.time equivalent\)/i.test(text)
        && /Gender/i.test(text) && total.length === 5 && total.slice(1).every(s => Number.isSafeInteger(count(s)))) {
      const current = count(total[1]);
      const components = rows.filter(r => /^(?:Male|Female|Other|Not reported)$/i.test(r[0]));
      if (components.length === 4 && components.every(r => r.length === 5) && components.reduce((n, r) => n + count(r[1]), 0) === current) {
        candidates.push({count: current, quote: text,
          scope: 'Consolidated company, reported employee headcount (not full-time equivalents)',
          method: 'annual_gender_table_current_year_headcount', approximate: false});
      }
    }
    // IBM explicitly separates wholly owned, less-than-wholly owned and
    // complementary staff. Keep those scopes, never add contractors to employees.
    if (years[0] === year && /\(In thousands\)/i.test(text)) {
      const owned = rows.find(r => /^IBM\/wholly owned subsidiaries$/i.test(r[0]));
      const other = rows.find(r => /^Less.than.wholly owned subsidiaries$/i.test(r[0]));
      const complementary = rows.find(r => /^Complementary\b/i.test(r[0]));
      if (owned?.length === 2 && other?.length === 2 && complementary?.length === 2 &&
          [owned, other, complementary].every(r => count(r[1]) !== null)) {
        const n = Math.round(count(owned[1]) * 1000);
        candidates.push({count: n, quote: text,
          scope: 'IBM and wholly owned subsidiaries; excludes less-than-wholly owned and complementary workforce',
          method: 'annual_workforce_table_thousands', approximate: true,
          reported_value: owned[1], reported_unit: 'thousand employees',
          separate_workforce: {less_than_wholly_owned: Math.round(count(other[1]) * 1000), complementary: Math.round(count(complementary[1]) * 1000)}});
      }
    }
  }
  return candidates.length === 1 && candidates[0].count >= 0 && candidates[0].count <= 100000000 ? candidates[0] : null;
}

export function annualExhibits(html, directory) {
  const links = [];
  // Resolve the link by its EX-13 table row rather than guessing a filename.
  for (const row of html.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)) {
    const text = visibleText(row[0]);
    if (!/^(?:\(13\)|13(?:\.\d+)?)\s/.test(text) || !/annual report/i.test(text)) continue;
    for (const link of row[0].matchAll(/href\s*=\s*["']([^"']+)["']/gi)) {
      const url = new URL(link[1], directory);
      if (url.href.startsWith(directory) && /^[\w.\-]+\.html?$/i.test(url.href.slice(directory.length))) links.push(url.href);
    }
  }
  return [...new Set(links)].slice(0, 1);
}
