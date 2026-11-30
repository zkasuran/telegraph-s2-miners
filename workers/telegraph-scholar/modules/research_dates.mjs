// Qualified single-DOI publication dates are distinct from generic/index dates.
import { publicationDates } from './publication_dates.mjs';

export function requestedDateKind(question) {
  if (/["“”]/.test(question) || (question.match(/\b10\.\d{4,9}\//g) || []).length !== 1) return null;
  const q = question.replace(/\b10\.\d{4,9}\/[^\s"<>]+/i, '__doi__').replace(/[.!?]+$/, '').trim();
  const direct = q.match(/^(?:what|which)\s+is\s+(?:the\s+)?(online|print)\s+(?:publication\s+)?date\s+(?:for|of)\s+(?:(?:the\s+)?(?:paper|study|article|work)\s+(?:with\s+)?)?(?:doi\s*:?\s*)?__doi__$/i);
  if (direct) return direct[1].toLowerCase();
  const when = q.match(/^when\s+was\s+(?:(?:the\s+)?(?:paper|study|article|work)\s+(?:with\s+)?)?(?:doi\s*:?\s*)?__doi__\s+published\s+(online|in\s+print)$/i);
  if (when) return /online/i.test(when[1]) ? 'online' : 'print';
  // Match only a complete single-field request. Qualified dates cannot be
  // silently replaced by issued/index dates merely because the wording varies.
  // Compound fields, quoted titles, historical limits and other source scopes
  // retain their existing route rather than losing unparsed constraints.
  const standalone = q.replace(/^according\s+to\s+Crossref\s*,?\s*/i, '')
    .replace(/^(?:please\s+)?(?:can|could|would)\s+you\s+(?:please\s+)?/i, '')
    .replace(/^please\s+/i, '');
  const work = '(?:(?:the\\s+)?(?:paper|study|article|work)\\s+(?:with\\s+)?)?(?:doi\\s*:?\\s*)?__doi__';
  const date = '(?:(online|print)\\s+(?:publication\\s+)?date|date\\s+of\\s+(online|print)\\s+publication)';
  const noun = standalone.match(new RegExp('^(?:(?:what|which)\\s+(?:is|was)|(?:give|provide|list|report|show)(?:\\s+me)?|tell\\s+me)\\s+(?:the\\s+)?' + date + '\\s+(?:for|of)\\s+' + work + '$', 'i'));
  if (noun) return (noun[1] || noun[2]).toLowerCase();
  const passive = standalone.match(new RegExp('^(?:when|on\\s+what\\s+date)\\s+was\\s+' + work + '\\s+published\\s+(online|in\\s+print)$', 'i'));
  if (passive) return /online/i.test(passive[1]) ? 'online' : 'print';
  const tell = standalone.match(new RegExp('^tell\\s+me\\s+when\\s+' + work + '\\s+was\\s+published\\s+(online|in\\s+print)$', 'i'));
  return tell ? /online/i.test(tell[1]) ? 'online' : 'print' : null;
}

export function dateKindAnswer(question, doi, kind, {rawCrossref, cr, oa, sources, verification, bibliographic_records, reads, envelope}) {
  const dates = cr && rawCrossref ? publicationDates('Crossref', rawCrossref) : [];
  const selected = dates.find(d => d.kind === `published-${kind}`);
  const fact = selected ? `Crossref records the ${kind} publication date as ${selected.date} (${selected.precision} precision)` :
    cr ? `Crossref does not supply a ${kind} publication date` : `The Crossref record was unavailable, so no ${kind} publication date was verified`;
  const observations = dates.map(d => `Crossref ${d.kind}: ${d.date} (${d.precision} precision)`);
  if (oa && (!cr || verification.doi_agrees && verification.title_agrees) && oa.publication_date)
    observations.push(`OpenAlex publication_date: ${oa.publication_date} (${oa.date_precision} precision; an index date, not a verified ${kind} date)`);
  const brief = selected ? `Crossref ${kind} publication: ${selected.date} (${selected.precision} precision).` :
    cr ? `Crossref does not supply ${kind === 'online' ? 'an online' : 'a print'} publication date.` :
    `No ${kind} publication date was verified; Crossref was unavailable.`;
  // Crossref recovery must not erase the other index's attributable author
  // list merely because Crossref has no authors. Reuse OpenAlex authors only for
  // an absent Crossref record or a completed DOI/title identity agreement; do
  // not claim independent author agreement where Crossref is empty.
  const useOpenAlexAuthors = !cr?.authors?.length && oa?.authors?.length &&
    (!cr || verification.doi_agrees && verification.title_agrees);
  const authors = useOpenAlexAuthors ? oa.authors : (cr || oa)?.authors;
  const authorsSource = authors?.length ? (useOpenAlexAuthors || !cr ? 'OpenAlex' : 'Crossref') : null;
  return envelope(question, {answer: `For DOI ${doi}, ${fact}.${observations.length ? ' Other reported date fields: ' + observations.join('; ') + '.' : ''}`,
    brief, title: (cr || oa)?.title, doi, sources, verification, bibliographic_records,
    authors, authors_source: authorsSource,
    authors_scope: authorsSource === 'OpenAlex' ? 'Names reported by OpenAlex for the DOI/title-matched record; Crossref author agreement is not claimed.' :
      authorsSource === 'Crossref' ? 'Names reported by Crossref; source-specific author observations remain in bibliographic_records.' : 'No author list was available from an identity-accepted source.',
    page_url: `https://doi.org/${doi}`,
    status: selected ? 'qualified_publication_date' : 'requested_date_unavailable',
    requested_date_kind: kind, requested_date: selected || null,
    publication_date_observations: dates,
    uncertainty: ['Online, print, generic publication and index dates are distinct source observations. Partial dates retain their reported precision; a missing field is not inferred from another date.']
  }, reads, [cr ? 'Crossref bibliographic metadata; its Metadata License permits caching and incorporation.' : '', oa ? 'OpenAlex metadata: CC0 1.0.' : '']);
}
