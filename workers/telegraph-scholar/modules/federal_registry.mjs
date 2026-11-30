// Independently implemented source retrieval, not rival miner code or answers.
// Federal Register metadata plus separate GPO official-edition delivery checks.
import { discoveryDates, InvalidDiscoveryRequest } from "./discovery_dates.mjs";
const API = "https://www.federalregister.gov/api/v1/documents";
const normalize = s => String(s || "").normalize("NFKC").replace(/\s+/g, " ").trim();
const letters = s => normalize(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const TYPES = { "Rule":"RULE", "Proposed Rule":"PRORULE", "Notice":"NOTICE" };

export function federalPlan(question) {
  if (!/\bfederal register\b/i.test(question)) return null;
  const exact = question.match(/\b(?:FR\s+(?:Doc\.?|document)|document(?:\s+number)?)\s*[:#]?\s*(\d{4}-\d{4,6})\b/i);
  if (exact) return { documentNumber:exact[1], count:1, requestedCount:1 };
  if (!/^(?:please\s+)?(?:find|search(?: for)?|list|locate)\b/i.test(question))
    throw new InvalidDiscoveryRequest("Supply a Federal Register document number or an explicit document search; no legal conclusion is inferred.");
  const today = new Date().toISOString().slice(0,10);
  const dated = discoveryDates(question,today);
  const words = {zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
  const m = question.match(/^(?:please\s+)?(?:find|search(?: for)?|list|locate)\s+(\d+|zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/i);
  const requestedCount = m ? words[m[1].toLowerCase()] ?? Number(m[1]) : 2;
  if (!Number.isSafeInteger(requestedCount) || requestedCount < 1) throw new InvalidDiscoveryRequest("The requested document count must be a positive safe integer.");
  const types = [];
  if (/\bfinal rules?\b/i.test(question)) types.push("Rule");
  if (/\bproposed rules?\b/i.test(question)) types.push("Proposed Rule");
  if (/\bnotices?\b/i.test(question)) types.push("Notice");
  if (types.length > 1) throw new InvalidDiscoveryRequest("Supply one document type per bounded Federal Register search.");
  if (/\b(?:not|excluding|except)\b/i.test(question))
    throw new InvalidDiscoveryRequest("Negated document filters are not supported.");
  const topicMatch = dated.topic.match(/\b(?:about|on)\s+(.+)$/i);
  const topic = normalize(topicMatch?.[1]).replace(/[?.!]+$/, "").trim();
  if (!topic || topic.length > 160 || /\b(?:effective|in force|current law|legal advice)\b/i.test(topic))
    throw new InvalidDiscoveryRequest("Supply a document-search topic after about/on; this route does not determine current legal effect.");
  return {topic, today, requestedCount, count:Math.min(3,requestedCount), type:types[0] || null,
    fromDate:dated.fromYear ? `${dated.fromYear}-01-01` : null, untilDate:dated.untilDate,
    dateConstraints:dated.constraints, order:/\b(?:latest|newest|recent)\b/i.test(question) ? "newest" : "relevance"};
}

export function officialText(prefix, text) {
  const opening = prefix.text.match(/<pre\b[^>]*>/i);
  if (!opening) return null;
  const remainder = prefix.text.slice(opening.index + opening[0].length);
  const close = remainder.search(/<\/pre>/i);
  const pre = close >= 0 ? remainder.slice(0,close) : remainder;
  const start = pre.search(/(?:^|\n)SUMMARY:\s*/);
  // Identity comes from the edition header, never a later mention of another
  // document. Access gates and incomplete headers cannot establish an identity.
  const header = start >= 0 ? pre.slice(0,start) : pre;
  const identity = header.match(/\[FR Doc No:\s*(\d{4}-\d{4,6})\]/);
  if (!/^\s*\[Federal Register Volume\s+\d+,\s+Number\s+\d+\s+\(/.test(header) || !identity) return null;
  // Require an actual following section marker. EOF or a period at the byte
  // boundary is never evidence that the agency's SUMMARY has finished.
  const summary = pre.match(/(?:^|\n)SUMMARY:\s*([\s\S]*?)(?=\n(?:DATES|ADDRESSES|FOR FURTHER INFORMATION CONTACT|SUPPLEMENTARY INFORMATION|AUTHORITY|CONTACT|EFFECTIVE DATE):)/);
  const excerpt = summary ? text(summary[1]) : null;
  return {body:text(pre), header:text(header), document_number:identity[1],
    summary:excerpt && excerpt.length <= 1800 && /[.!?]$/.test(excerpt) ? excerpt : null,
    read_scope:{retained_bytes:prefix.retained_bytes,byte_limit:prefix.byte_limit,
      response_body_complete:prefix.complete,limit_reached:prefix.limit_reached,
      summary_section_complete:!!summary,summary_character_limit:1800}};
}

export async function federalResearch(question, plan, {read,envelope,text,wholeSentences}) {
  const reads = [], sources = [], excluded = [], documents = [];
  let searchURL, candidates, total;
  if (plan.documentNumber) {
    searchURL = `${API}/${encodeURIComponent(plan.documentNumber)}.json`;
    candidates = [await read(searchURL,reads,60000)]; total = 1;
  } else {
    const query = new URLSearchParams({"conditions[term]":plan.topic, "per_page":"6", order:plan.order,
      "conditions[publication_date][lte]":plan.untilDate});
    if (plan.fromDate) query.set("conditions[publication_date][gte]",plan.fromDate);
    if (plan.type) query.set("conditions[type][]",TYPES[plan.type]);
    for (const field of ["title","document_number","publication_date","type","abstract","agencies","html_url","pdf_url"])
      query.append("fields[]",field);
    searchURL = `${API}.json?${query}`;
    const result = await read(searchURL,reads,60000);
    if (!Array.isArray(result.results) || !Number.isInteger(result.count))
      throw Object.assign(new Error("Federal Register returned no usable document search."),{reads});
    candidates = result.results; total = result.count;
  }
  sources.push(searchURL);
  for (const raw of candidates.slice(0,6)) {
    const number = raw.document_number, date = raw.publication_date, title = text(raw.title);
    if (!/^\d{4}-\d{4,6}$/.test(number || "") || !/^\d{4}-\d{2}-\d{2}$/.test(date || "") || !title ||
        plan.documentNumber && number !== plan.documentNumber || plan.type && raw.type !== plan.type ||
        !plan.documentNumber && (date > plan.untilDate || plan.fromDate && date < plan.fromDate)) {
      excluded.push({document_number:number || null,reason:"Document identity, publication date or type did not satisfy the request."}); continue;
    }
    const officialURL = `https://www.govinfo.gov/content/pkg/FR-${date}/html/${number}.htm`;
    let edition = null, verification = {status:"official_edition_unavailable",scope:"Separate GPO delivery of the same government document; not independent policy analysis."};
    try { edition = officialText(await read(officialURL,reads,300000,"text-prefix"),text); } catch (_) {}
    const body = edition?.body;
    if (body) {
      const parsedDate = new Date(date+"T12:00:00Z");
      const datePhrase = `${parsedDate.toLocaleString("en-US",{month:"long",timeZone:"UTC"})} ${parsedDate.getUTCDate()}, ${parsedDate.getUTCFullYear()}`;
      verification = {...verification,status:"checked",document_number_agrees:edition.document_number === number,
        title_agrees:letters(edition.header).includes(letters(title)),publication_date_agrees:edition.header.includes(datePhrase),
        type_agrees:edition.header.includes(raw.type === "Rule" ? "[Rules and Regulations]" : raw.type === "Proposed Rule" ? "[Proposed Rules]" : raw.type === "Notice" ? "[Notices]" : `[${raw.type}]`)};
      if (!verification.document_number_agrees || !verification.title_agrees || !verification.publication_date_agrees || !verification.type_agrees) {
        excluded.push({document_number:number,reason:"Official GPO edition identity/title/date disagreed.",source_api:officialURL}); continue;
      }
      sources.push(officialURL);
    }
    const excerpt = edition?.summary || null;
    const excerptChecked = !!excerpt;
    documents.push({title,document_number:number,publication_date:date,type:text(raw.type),
      agencies:(raw.agencies || []).map(a => text(a.name || a.raw_name)).filter(Boolean),
      summary_excerpt:excerptChecked ? excerpt : null,
      summary_scope:excerptChecked ? "Intact agency SUMMARY prose from the official GPO edition; whitespace normalized, not rewritten." : "Summary omitted because bounded official-edition text could not be established.",
      source_api:searchURL,source_url:raw.html_url || searchURL,official_edition_url:officialURL,verification,
      official_edition_read:edition?.read_scope || null});
    if (documents.length === plan.count) break;
  }
  if (!documents.length) throw Object.assign(new Error("No Federal Register documents passed the requested filters and available official-edition identity checks."),{reads});
  const first = documents[0];
  const answer = documents.map(d => `Federal Register ${d.type} ${d.document_number}, published ${d.publication_date}: "${d.title}"${d.agencies.length ? `; listed agencies ${d.agencies.join("; ")}` : ""}.` +
    (d.summary_excerpt ? ` Agency summary excerpt: ${d.summary_excerpt}` : "")).join(" ");
  const brief = `Found ${documents.length} ${documents.length === 1 ? "record" : "records"}; first is FR Doc. ${first.document_number} (${first.publication_date}).`;
  return envelope(question,{answer,brief,sources,documents,status:"federal_register_document_retrieval",
    brief_limitation:"The bounded brief identifies the first record; full document titles, agency summaries and additional records appear in the paragraph.",
    requested_count:plan.requestedCount,returned_count:documents.length,requested_count_fulfilled:documents.length >= plan.requestedCount,
    search_scope:{source_api:searchURL,topic:plan.topic || null,document_number:plan.documentNumber || null,
      from_date:plan.fromDate || null,until_date:plan.untilDate || null,date_constraints:plan.dateConstraints || [],
      document_type:plan.type || null,ordering:plan.order || "exact_document",candidate_limit:6,returned_limit:plan.count,
      index_matching_count:total,exhaustive:false},excluded_records:excluded,
    uncertainty:["Retrieved government publication records, not a determination of current legal effect or legal advice.",
      "FederalRegister.gov is a research aid; official-edition identity checks use separately fetched GPO GovInfo text.",
      ...(documents.some(d => d.verification.status !== "checked") ? ["At least one official edition could not be read; those records retain primary API metadata only."] : []),
      ...(documents.length < plan.requestedCount ? [`Requested ${plan.requestedCount} documents; the bounded search returned ${documents.length}.`] : [])]},reads,
    documents.map(d => `Federal Register ${d.document_number}, ${d.agencies.join("; ") || "originating U.S. agency"}; ${d.source_url}; official GPO edition ${d.official_edition_url}. Government metadata and verified agency SUMMARY prose (17 USC 105); no third-party attachments or images reused. Whitespace normalized, sentences selected, not rewritten.`));
}
