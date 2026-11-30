import credits from './attribution-credits.mjs';

// Only an entire closed source-and-author question is decoded. Other assertions,
// attribution clauses and prose remain under the inherited conservative parser.
export function attributionRequest(value) {
  const request = value.match(/^Is this (?:passage|quote|text) from ([^\n?"“”]{1,150}) by ([^\n?"“”]{1,100}) authentic\?\s*([\s\S]+)$/i);
  if (!request) return null;
  const quoted = request[3].match(/^(?:"([\s\S]+)"|“([\s\S]+)”|'([\s\S]+)'|‘([\s\S]+)’)$/);
  if (!quoted) return null;
  return {text: quoted.slice(1).find(part => part !== undefined), scope: 'quotation_only',
    requestKind: 'provenance', claimedWork: request[1].trim(), claimedAuthor: request[2].trim()};
}

function key(value) {
  return value.normalize('NFC').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/gu, ' ').trim();
}

function recordForWork(work) {
  const matches = credits.filter(record => [record.book_title, record.independent_book_title].some(title => key(title) === key(work)));
  return matches.length === 1 ? matches[0] : null;
}

export function requestedWorkMatches(input, doc) {
  if (!input.claimedWork || !doc.book_title) return false;
  const record = recordForWork(input.claimedWork);
  return !!record && key(record.book_title) === key(doc.book_title) &&
    key(record.author) === key(doc.publisher_recorded_author ?? '');
}

export function attributionAnswer(input, match, base) {
  if (!input.claimedWork) return base;
  const doc = match?.doc;
  const record = doc?.book_title ? recordForWork(doc.book_title) : null;
  const workMatches = !!doc && requestedWorkMatches(input, doc);
  const authorMatches = !!record && key(input.claimedAuthor) === key(record.author);
  const evidenceReady = !!match && match.independentMatch === true && !doc.independent_error &&
    !!record && record.author_credit_agrees && key(doc.publisher_recorded_author ?? '') === key(record.author);
  const supported = evidenceReady && workMatches && authorMatches;
  const status = !match ? 'passage_unverified' : !record ? 'metadata_unavailable' :
    !record.author_credit_agrees ? 'metadata_name_variance' : !workMatches ? 'work_credit_mismatch' :
    !authorMatches ? 'author_credit_mismatch' : !evidenceReady ? 'passage_corroboration_incomplete' : 'supported_work_credit';
  const attribution = {status, claimed_work: input.claimedWork, claimed_author: input.claimedAuthor,
    published_work: doc?.book_title ?? null, publisher_recorded_author: record?.author ?? null,
    independent_recorded_title: record?.independent_book_title ?? null,
    independent_recorded_author: record?.independent_author ?? null,
    independent_catalogue_name: record?.independent_catalogue_name ?? null,
    independent_name_presentation: record?.independent_name_presentation ?? null,
    source_relationship: 'Separately fetched publisher catalogues; Standard Ebooks explicitly links the Gutenberg edition. These are not independent attestations of original composition.',
    comparison: 'Exact NFC/whitespace/quote-folded publication title and author credit; linked publisher title variants only. Gutenberg surname-first names are reordered, omitting only an explicit parenthetical given-name expansion; the complete catalogue name is retained. No style, fuzzy names or inferred aliases.',
    scope: 'Occurrence in the named published work and its recorded work-author credit only; not the original speaker of quoted dialogue or submitted-copy authorship.',
    sources: record ? [
      {url: record.metadata_source, provider: 'Standard Ebooks', as_of: record.primary_as_of, sha256: record.primary_sha256},
      {url: record.independent_metadata_source, provider: 'Project Gutenberg', as_of: record.independent_as_of, sha256: record.independent_sha256}
    ] : []};
  let reason;
  if (supported) reason = `The complete passage occurs in the named work, “${doc.book_title}”. The requested work-author credit, ${input.claimedAuthor}, agrees with both fetched publication catalogues: ${record.metadata_source} and ${record.independent_metadata_source}. This verifies the named work's recorded author credit, not who wrote the submitted copy or first composed an embedded quotation.`;
  else if (status === 'author_credit_mismatch') reason = `The requested work-author credit, ${input.claimedAuthor}, differs from the recorded credit ${record.author} for “${doc.book_title}” in both fetched publication catalogues: ${record.metadata_source} and ${record.independent_metadata_source}. The passage is traceable, but the claimed attribution is not supported. A credit mismatch is not evidence of fabricated prose or proof that the named person never used these words.`;
  else if (status === 'work_credit_mismatch') reason = `The complete passage was located in “${doc.book_title}”, not verified in the requested work “${input.claimedWork}”. The checked catalogues credit ${record.author}: ${record.metadata_source} and ${record.independent_metadata_source}. This does not establish that the passage is absent from every other work.`;
  else if (status === 'metadata_name_variance') reason = `The fetched catalogues display different author-name forms (${record.author}; ${record.independent_author}); no alias or authorship identity is inferred. The requested attribution remains unverified. Checked metadata: ${record.metadata_source} and ${record.independent_metadata_source}.`;
  else reason = `The requested named-work and author attribution remains unverified (${status}); no attribution was inferred from style, source-search metadata, missing evidence or a partial passage match.`;
  const reasons = [reason, ...base.reasons.filter(value => !value.startsWith('Confidence scope:') &&
    value !== 'A quotation was located within a larger request; its surrounding attribution or assertions were not verified.' &&
    value !== 'Published-text overlap does not establish who wrote the submitted copy, whether AI reproduced it, originality, factual truth, or correct attribution; those remain unverified.')];
  reasons.push('Named-work occurrence and recorded work-author credit are the only attribution claims checked. Submitted-copy authorship, AI use, original composition, plagiarism, factual truth and any other attribution remain unverified.');
  const confidenceScope = '1: the entire named-work quotation and its requested work-author credit are supported by complete passage correspondence and the two linked publication catalogues. 0: the full named-work/author request is not supported. Not an authorship or AI probability.';
  reasons.push(`Confidence scope: ${confidenceScope}`);
  return {...base, verdict: supported ? 'Likely authentic' : 'Unverifiable', confidence: supported ? 1 : 0,
    summary: supported ? `Likely authentic as a traceable passage from “${doc.book_title}” with the recorded work-author credit ${record.author}; submitted-copy authorship remains unverified.` :
      `Unverifiable for the complete named-work/author request (${status}); ${match ? 'published-passage overlap is verified' : 'published-passage overlap is not verified'}.`,
    verified_scope: supported ? 'quotation_and_work_credit' : base.verified_scope,
    attribution, reasons, confidence_scope: confidenceScope};
}
