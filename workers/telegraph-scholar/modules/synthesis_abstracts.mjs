// Respect the publisher's abstract types and section boundaries. This module
// selects source text; it never rewrites a finding or removes a prose qualifier.
const attribute = (attrs, name) => attrs.match(new RegExp('\\b' + name + '\\s*=\\s*["\']([^"\']*)["\']', 'i'))?.[1] || '';
const ancillaryTitle = /^(?:electronic\s+)?supplementary\s+(?:information|material)|^graphical\s+abstract$|^keywords?$|^trial\s+registration$/i;

function researchSections(raw, text) {
  const spans = [], excluded = [];
  const tags = /<\/?sec\b[^>]*>/gi;
  let depth = 0, start = 0, match;
  while ((match = tags.exec(raw))) {
    if (!match[0].startsWith('</')) {
      if (depth++ === 0) start = match.index;
    } else if (--depth === 0) {
      const end = tags.lastIndex, section = raw.slice(start, end);
      const title = text(section.match(/^<sec\b[^>]*>\s*<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]);
      const attrs = section.match(/^<sec\b([^>]*)>/i)?.[1] || '';
      if (ancillaryTitle.test(title) || attribute(attrs, 'sec-type') === 'kwd-group') {
        spans.push([start, end]);
        excluded.push({title, text: text(section), reason: 'Publisher-labelled ancillary section; retained as metadata, not a scientific finding.'});
      }
    }
    if (depth < 0) return null;
  }
  if (depth !== 0) return null;
  let selected = raw;
  for (const [start, end] of spans.reverse()) selected = selected.slice(0, start) + selected.slice(end);
  return {raw: selected, excluded};
}

export function mainAbstracts(records, text) {
  const abstracts = [], excluded = [], notices = [];
  const soleExecutive = records?.length === 1 && attribute(records[0].attributes, 'abstract-type').toLowerCase() === 'executive-summary';
  for (const record of records || []) {
    const type = attribute(record.attributes, 'abstract-type').toLowerCase();
    const language = attribute(record.attributes, 'xml:lang').toLowerCase();
    if (type && !['abstract', 'main'].includes(type) && !soleExecutive || language && !['en', 'eng', 'en-us', 'en-gb'].includes(language)) {
      excluded.push({type: type || null, language: language || null, text: text(record.raw),
        reason: 'Separately typed or non-English abstract; not substituted for the main research abstract.'});
      continue;
    }
    const selected = researchSections(record.raw, text);
    if (!selected) continue;
    abstracts.push(selected.raw);
    notices.push(...selected.excluded);
  }
  return {abstracts, selection: {method: 'Publisher main/untagged English abstract, or its sole source-labelled executive summary; source-labelled ancillary sections separated without scientific paraphrase.',
    selected_role: soleExecutive ? 'sole_publisher_executive_summary' : 'main_research_abstract',
    selected_count: abstracts.length, excluded_abstracts: excluded, ancillary_sections: notices}};
}

export function carbonCaptureSubject(value, terms) {
  // "Capture carbon monoxide" was an observed false match for "carbon capture".
  // Bind this compound subject to literal carbon capture or capture of CO2;
  // a nearby carbon token in another chemical process is not sufficient.
  const stems = terms.map(w => w.replace(/s$/, ''));
  if (!stems.includes('carbon') || !stems.includes('capture')) return true;
  const normalized = String(value || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ');
  return /\bcarbon\s+capture\b/.test(normalized) ||
    /\b(?:capture|captures|captured|capturing)\b(?:\s+\w+){0,6}\s+(?:carbon\s+dioxide|co\s*2)\b/.test(normalized) ||
    /\b(?:carbon\s+dioxide|co\s*2)\b(?:\s+\w+){0,6}\s+(?:capture|captures|captured|capturing)\b/.test(normalized);
}
