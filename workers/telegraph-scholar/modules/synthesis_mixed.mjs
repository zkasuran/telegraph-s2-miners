// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// Mixed public identifiers are spellings of exact works, never user URLs to fetch.
// Preserve complete request syntax and resolve each identity through fixed APIs.
export function unwrapDoiAutolinks(list) {
  // Support the canonical DOI HTTPS subset of CommonMark autolinks, not HTML,
  // arbitrary URLs or partial matches. Keep the complete DOI and delimiters.
  return list.replace(/(^|[\s,;])<(https:\/\/doi\.org\/10\.\d{4,9}\/[a-z0-9._()/:+-]+)>(?=$|[\s,;])/gi, '$1$2');
}
export function mixedSynthesisRequest(question) {
  const kinds = [
    /\bPMIDs?\s*:?\s*[1-9]\d{0,8}\b|https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/[1-9]\d{0,8}\b/i.test(question),
    /\bPMC[1-9]\d{0,8}\b/i.test(question),
    /\b10\.\d{4,9}\//.test(question)
  ];
  if (kinds.filter(Boolean).length < 2) return null;
  let body = question;
  const answer_instructions = [];
  let cite_sources = false;
  const presentation = /[.!?;]\s*(?:please\s+)?(cite\s+(?:(?:the|your)\s+)?sources|use\s+bullet\s+points|answer\s+in\s+(?:one\s+paragraph|plain\s+text)|(?:return|provide|give)\s+(?:the\s+)?answer\s+as\s+JSON|respond\s+in\s+plain\s+text)[.!?]*$/i;
  for (let n = 0; n < 4; n++) {
    const directive = body.match(presentation);
    if (!directive) break;
    if (/^cite\s+/i.test(directive[1])) cite_sources = true;
    else answer_instructions.unshift(directive[1]);
    body = body.slice(0, directive.index + (/[.!?]/.test(body[directive.index]) ? 1 : 0)).trim();
  }
  const prefix = body.match(/^(?:(?:can|could|would)\s+you\s+)?(?:please\s+)?(?:synthesi[sz]e|summari[sz]e|review)\s+(?:the\s+)?(?:(?:research|scientific)\s+)?(?:findings|evidence|conclusions|research|studies)\s+(?:from|of|in)\s+/i);
  if (!prefix) throw new TypeError('Supply a complete findings-from-sources request; no scientific constraint is discarded.');
  body = unwrapDoiAutolinks(body.slice(prefix[0].length).replace(/[.!?]$/, '').trim());
  // Bare integers in mixed lists could be years, so require a PMID label/URL.
  // DOI is the first alternative so internal numeric text stays inside the DOI.
  const pattern = /(?:\bDOI\s*:?\s*)?(?:https?:\/\/(?:dx\.)?doi\.org\/)?(10\.\d{4,9}\/[^\s,;"<>]+)|(?:\bPMCID\s*:?\s*)?(?:https:\/\/(?:pmc\.ncbi\.nlm\.nih\.gov\/articles\/|www\.ncbi\.nlm\.nih\.gov\/pmc\/articles\/))?\b(PMC[1-9]\d{0,8})\b\/?|(?:\bPMIDs?\s*:?\s*|https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/)([1-9]\d{0,8})\b\/?/gi;
  const matches = [...body.matchAll(pattern)];
  if (matches.length < 2 || matches.length > 6) throw new TypeError('Supply two to six explicit sources; no identifier is truncated.');
  let end = 0;
  for (let i = 0; i < matches.length; i++) {
    const match = matches[i], gap = body.slice(end, match.index);
    if (i === 0 ? gap.trim() : !/^\s*(?:,\s*(?:and\s+)?|and\s+|&\s*)$/i.test(gap))
      throw new TypeError('The source list must contain only complete identifiers separated by commas or and.');
    end = match.index + match[0].length;
  }
  if (body.slice(end).trim()) throw new TypeError('Unsupported text after the source list; no requested constraint was removed.');
  const identities = matches.map(m => m[1] ? {kind:'doi',value:m[1].toLowerCase()} :
    m[2] ? {kind:'pmcid',value:m[2].toUpperCase()} : {kind:'pmid',value:m[3]});
  if (new Set(identities.map(s => s.kind+':'+s.value)).size !== identities.length)
    throw new TypeError('Each synthesis source must have a distinct identifier.');
  return {identities,operation:'explicit_mixed_primary_findings',answer_instructions,cite_sources,
    scope:'Every supplied DOI, labelled PMID or canonical NLM article URL/PMCID is resolved independently. Each must pass exact primary DOI/title/identity, unrestricted CC BY permission, intact abstract and Crossref bibliography/year checks. Distinct identifier spellings must identify distinct primary works. Source order is preserved; no substitution or inferred agreement.'};
}
