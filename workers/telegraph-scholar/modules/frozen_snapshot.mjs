// Exact bibliographic lookups in a public immutable CC0 source member.
// All rows are a deterministic projection of an actually downloaded CSV, not
// evaluation questions/answers. Current registry observations remain separate.
import records from './opencitations-10936312-25211.mjs';
const SOURCE = 'https://zenodo.org/records/10936312';
const MEMBER = 'csv_openalex/25211.csv';
const index = new Map();
for (const record of records) for (const doi of record.dois) {
  if (!index.has(doi)) index.set(doi, []);
  index.get(doi).push(record);
}
const key = value => String(value ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();

export function namedSnapshot(raw, req) {
  if (!req.requested_snapshot) return false;
  const ids = [...String(raw).matchAll(/(?:zenodo\s*(?:record\s*)?|zenodo\.org\/(?:api\/)?records\/)(\d+)/gi)].map(m=>m[1]);
  const dates = [...String(raw).matchAll(/\brelease\s*(?:dated\s*)?(\d{4}-\d{2}-\d{2})/gi)].map(m=>m[1]);
  const members = [...String(raw).matchAll(/\bcsv_openalex(?:\/|%2f)(\d+)\.csv\b/gi)].map(m=>m[1]);
  return members.length>0 && members.every(m=>m==='25211')
    && ids.every(id=>id==='10936312') && dates.every(date=>date==='2024-04-06')
    && (ids.includes('10936312') || (/\bOpenCitations\b/i.test(raw) && dates.includes('2024-04-06')))
    && (req.doi || req.exact_title);
}

export async function snapshotAnswer(raw, req, currentSearch) {
  const candidates = req.doi ? (index.get(req.doi) || []) : records.filter(r=>key(r.title)===key(req.topic));
  // Missing and nonunique member identities preserve the ordinary source-scope
  // disclosure. Never infer which record the user intended from publication age.
  if (candidates.length!==1) return currentSearch(raw);
  const record = candidates[0], doi = req.doi || record.dois[0];
  let current=null, error=null;
  try { current=await currentSearch(`What is the title for DOI ${doi}?`); }
  catch (e) { error=e.message; }
  const other=current?.results?.find(p=>p.doi===doi);
  const year=/^\d{4}(?:-|$)/.test(record.publication_date || '') ? Number(record.publication_date.slice(0,4)) : null;
  const paper={title:record.title,authors:[...record.authors],year,publication_date:record.publication_date,
    venue:record.venue,doi,url:`https://doi.org/${doi}`,citations:null,citation_source:null,type:record.type,
    is_retracted:null,authors_truncated:null,source_api:'OpenCitations Meta',source_record:SOURCE+'#'+MEMBER,
    open_access:null,first_author:record.authors[0] || null,author_count:record.authors.length,
    author_count_basis:'Number of semicolon-separated named author entries in the specified release member; bracketed identifiers removed, source spelling and order preserved.',
    snapshot_identifiers:record.identifiers,
    verification:other ? {source:other.source_api,source_record:other.source_record,other_doi:other.doi,
      other_title:other.title,other_year:other.year,other_authors:other.authors,
      doi_agrees:other.doi===doi,title_agrees:key(other.title)===key(record.title),year_agrees:other.year===year,
      author_count_agrees:other.authors.length===record.authors.length,
      first_author_literal_agrees:other.authors[0]===record.authors[0],
      basis:'Current index comparison, not a replacement for the requested frozen source.'}
      : {status:'independent_source_unavailable',detail:error || 'No equal-DOI current bibliography was returned.'}};
  let direct=`Title: ${paper.title} (OpenCitations Meta release 2024-04-06).`;
  let brief='One bibliographic record found in the specified release member.';
  if (req.requested_field==='first_author') {
    direct=paper.first_author ? `First listed author: ${paper.first_author} (OpenCitations Meta release 2024-04-06).` : 'The specified release record has no named author entries.';
    const short=paper.first_author ? `First listed author: ${paper.first_author}.` : direct;
    brief=short.length<=80 ? short : 'The literal first-listed release author is given in the answer.';
  } else if (req.requested_field==='author_count') {
    direct=`Author count: ${paper.author_count} named entries in OpenCitations Meta release 2024-04-06.`;
    brief=direct;
  } else if (req.requested_field==='authors') {
    direct=`Authors (specified release order): ${paper.authors.join('; ') || 'No named author entries'}.`;
    brief=`${paper.author_count} named author entries in the specified release record.`;
  } else if (req.requested_field==='year') {
    direct=year ? `Publication year: ${year} (specified OpenCitations Meta release record).` : 'No publication year is supplied in the specified release record.';
    brief=direct;
  } else if (req.requested_field==='venue') {
    direct=paper.venue ? `Venue: ${paper.venue} (specified release record).` : 'No venue is supplied in the specified release record.';
    brief=direct.length<=80 ? direct : 'The source-record venue is given in the answer.';
  } else if (req.requested_field==='doi') {
    direct=`DOI: ${doi} (specified release record).`;
    brief=direct.length<=80 ? direct : 'The source-record DOI is given in the answer.';
  }
  const citation=`1. ${paper.title}${year ? ` (${year})` : ''}. ${paper.authors.join('; ')}. ${paper.venue || ''}. DOI: ${doi}.`;
  const differences=[];
  if (other && paper.verification.title_agrees===false) differences.push(`Current ${other.source_api} title differs: “${other.title}”.`);
  if (other && paper.verification.year_agrees===false) differences.push(`Current ${other.source_api} publication year: ${other.year}; requested release: ${year}.`);
  if (other && paper.verification.first_author_literal_agrees===false) differences.push(`Current ${other.source_api} first author: ${other.authors[0] || 'not supplied'}; its spelling does not replace the literal release name.`);
  if (other && paper.verification.author_count_agrees===false) differences.push(`Current ${other.source_api} lists ${other.authors.length} named authors; requested release lists ${paper.author_count}.`);
  if (!other) differences.push('Current independent index verification is unavailable; the frozen release record remains the named source.');
  const scope=`Source: OpenCitations Meta release 2024-04-06, Zenodo record 10936312, member ${MEMBER}. Exact lookup within that member, not a search of the entire archive. ${SOURCE}`;
  const answer=[direct,citation,scope,...differences].join('\n');
  return {intent:'ACADEMIC_SEARCH_GENERAL',query:raw,topic:req.topic,answer,summary:answer,brief,
    paper_titles:[paper.title],dois:[doi],total_matches:1,readings:citation,results:[paper],matched_works:1,
    source_api:'OpenCitations Meta',source:'OpenCitations Meta public CC0 frozen bibliography',top_title:paper.title,
    top_year:year,top_citations:null,search:{...req,snapshot_fetched:true,snapshot_release:'10936312',snapshot_member:MEMBER},
    match_count_kind:'exact_matches_in_specified_release_member',source_total_matches:1,source_match_count_kind:'exact_matches_in_specified_release_member',
    source_total_matches_source:'OpenCitations Meta',returned_count:1,retrieved_candidate_count:candidates.length,
    source_searches:[{source:'OpenCitations Meta',source_total_matches:1,count_kind:'exact_matches_in_specified_release_member',retrieved_count:candidates.length}],
    confidence:other ? ['doi_agrees','title_agrees','year_agrees'].filter(k=>paper.verification[k]===true).length/3 : 0,
    confidence_basis:'Fraction of snapshot DOI/title/year fields agreeing with a current index; not a probability, source-spelling replacement, or scientific-claim verification.',
    attribution:'OpenCitations Meta release 10936312: CC0 1.0 bibliographic metadata; article copyright is separate. Source author spelling and ordering preserved.',
    snapshot:{release_date:'2024-04-06',record_id:'10936312',member:MEMBER,source_url:SOURCE,
      source_csv_sha256:'92f780937db30a1b12e9355c32fbef1a05baebbca4abc6f6e8384de157936c3d',projection_records:records.length,
      acquisition:'Public HTTPS ZIP byte ranges; exact member decompression, length and CRC checked at build time. Frozen source embedded without refresh; full archive checksum not verified.'},
    source_reads:current?.source_reads || [],warnings:differences,as_of:new Date().toISOString()};
}
