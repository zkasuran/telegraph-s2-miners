// Factual reference-index projections. No inferred titles, DOI resolutions or
// complete-bibliography claims; no raw reference prose or article text is reused.
export function referencePlan(question) {
  const q = question.toLowerCase().replace(/\b(?:doi\s+)?10\.\d{4,9}\/[^\s"<>]+/g, " ");
  if (!/\b(?:references?|bibliography|referenced[_ -]works(?:[_ -]count)?)\b/.test(q)) return null;
  const crossref = /\bcrossref\b/.test(q), openalex = /\bopenalex\b/.test(q);
  const count = /\b(?:count|counts|how many|number of|compare)\b|referenced[_ -]works[_ -]count/.test(q);
  const list = /\b(?:list|show|which|identifiers?|ids?|dois?)\b/.test(q) || !count;
  const citations = /\bcitations?\b|\bcited[_ -]by[_ -]count\b|\bis[_ -]referenced[_ -]by[_ -]count\b/.test(q) ||
    /\bhow many times\b[\s\S]*\bcited\b|\b(?:how many|number of)\s+(?:(?:indexed|scholarly|other)\s+)*(?:works?|papers?|articles?)\b[\s\S]*\b(?:cite|cited|citing)\b/.test(q);
  const invalid = message => { const e = new Error(message); e.name = "InvalidResearchRequest"; throw e; };
  if (/\b(?:full|complete|exhaustive|global|across all|all indexes)\b/.test(q))
    invalid("Only source-deposited/indexed reference identifiers and counts are available, not a complete bibliography or global total.");
  if (/\b(?:since|before|after|between|during|in|as of|by|through|until)\s+(?:the\s+)?(?:year\s+)?(?:19|20)\d{2}\b/.test(q))
    invalid("Reference-index projections are current reads, not historical or date-window records.");
  if (/\b(?:how many|number of)\s+(?:distinct\s+)?(?:authors?|people|groups?)\b[\s\S]*\b(?:cite|cited|citing)\b/.test(q))
    invalid("An indexed citing-work count does not establish a count of distinct citing authors, people or groups.");
  // Leave existing Crossref-only count/metadata requests with the original route
  // after all coverage/history guards, so unsupported qualifiers cannot disappear.
  if (count && !list && !openalex && !citations) return null;
  if (/\b(?:authors?|publisher|publication date|publication year|venue|titles?|abstracts?|findings)\b/.test(q))
    invalid("This route returns reference identifiers and index counts only, not resolved titles, authors or findings.");
  if (openalex && /\bdois?\b/.test(q))
    invalid("OpenAlex referenced_works supplies OpenAlex work IDs, not reference DOIs. Request OpenAlex identifiers or Crossref reference DOIs.");
  const numbers = {zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
  const match = q.match(/\b(\d+|zero|one|two|three|four|five|six|seven|eight|nine|ten)\s+(?:(?:crossref|openalex|deposited|indexed|reference)\s+)*(?:references?|identifiers?|ids?|dois?)\b/);
  const requestedLimit = match ? numbers[match[1]] ?? Number(match[1]) : null;
  if (requestedLimit !== null && (!Number.isSafeInteger(requestedLimit) || requestedLimit < 1))
    invalid("The requested reference-identifier count must be a positive safe integer.");
  return { list, count, requestedLimit, limit:Math.min(20,requestedLimit ?? 20),
    crossref:crossref || !openalex, openalex:openalex || !crossref,
    ...(citations ? {citations:true} : {}) };
}

export async function referenceAnswer(question, doi, plan, tools) {
  const {read,envelope,text,doiKey,crRecord,oaRecord,verify,reportedCount,unique,unavailable} = tools;
  const reads = [], sources = [], warnings = [];
  const crURL = `https://api.crossref.org/works/${encodeURIComponent(doi)}`;
  const oaURL = `https://api.openalex.org/works/https://doi.org/${encodeURIComponent(doi)}`;
  let cr = null, oa = null, crRaw = null, oaRaw = null;
  try {
    const raw = (await read(crURL,reads,300000)).message;
    const p = crRecord(raw);
    if (p.doi === doi && p.title) { cr = p; crRaw = raw; sources.push(crURL); }
  } catch (_) {}
  try {
    const raw = await read(oaURL,reads,300000), p = oaRecord(raw);
    if (p.doi === doi && p.title) { oa = p; oaRaw = raw; sources.push(oaURL); }
  } catch (_) {}
  if (!cr && !oa) return unavailable(question,reads,"No exact bibliographic source record was available for the reference request.");
  const verification = cr && oa ? verify(cr,oa) : {status:"second_source_unavailable"};
  if (cr && oa && (!verification.doi_agrees || !verification.title_agrees))
    return unavailable(question,reads,"The reference source records disagree on DOI/title identity; no references were merged or substituted.");
  if (!cr || !oa) warnings.push("Only one exact bibliographic source was available; independent agreement is not asserted.");
  else if (Object.entries(verification).some(([k,v]) => /agree/.test(k) && v === false))
    warnings.push("The bibliographic sources disagree on at least one metadata field; their separate records are retained.");
  const reference_indexes = {}, facts = [], briefs = [];
  if (plan.crossref) {
    if (!crRaw) return unavailable(question,reads,"Crossref was requested but its exact record is unavailable.");
    const count = reportedCount(crRaw["reference-count"]), entries = Array.isArray(crRaw.reference) ? crRaw.reference : null;
    if (plan.count && count === null) return unavailable(question,reads,"The Crossref reference count is absent; missing data is not zero.");
    if (plan.list && !entries) return unavailable(question,reads,"Crossref omits its reference array; an absent array is not an empty bibliography.");
    const doiEntries = (entries || []).flatMap((r,i) => {
      const d = typeof r.DOI === "string" ? doiKey(r.DOI) : "";
      return /^10\.\d{4,9}\/\S+$/u.test(d) ? [{position:i + 1, doi:d}] : [];
    });
    const all = unique(doiEntries.map(r => r.doi)), returned = plan.list ? all.slice(0,plan.limit) : [];
    // Apply the caller's identifier limit to the positional projection too.
    // Count-only requests must not carry an unbounded, unrequested DOI list.
    const returnedDoiEntries = returned.map(d => doiEntries.find(r => r.doi === d));
    reference_indexes.Crossref = {source_api:crURL, reported_reference_count:count,
      returned_reference_entry_count:entries?.length ?? null, doi_entries:returnedDoiEntries,
      available_doi_entry_count:entries ? doiEntries.length : null,
      omitted_doi_entry_count:entries ? doiEntries.length - returnedDoiEntries.length : null,
      doi_entry_projection:"First deposited position per returned distinct DOI; other occurrences and unreturned identifiers are omitted.",
      available_unique_identifier_count:entries ? all.length : null, identifiers:returned,
      returned_identifier_count:returned.length, omitted_identifier_count:plan.list ? all.length - returned.length : null,
      reference_entries_without_valid_doi:entries ? entries.length - doiEntries.length : null,
      requested_identifier_count_fulfilled:plan.requestedLimit === null ? null : returned.length >= plan.requestedLimit,
      identifier_kind:"DOI", complete_bibliography:false,
      scope:"Crossref deposited reference-count and DOI-bearing entries in the fetched reference array. Not every reference has a DOI; no complete bibliography or cited-work metadata has been verified."};
    if (plan.citations) {
      const cited = reportedCount(crRaw["is-referenced-by-count"]);
      if (cited === null) return unavailable(question,reads,"Crossref omits is-referenced-by-count; missing citation data is not zero.");
      Object.assign(reference_indexes.Crossref, {reported_citation_count:cited,
        citation_field:"is-referenced-by-count", reference_field:"reference-count",
        citation_scope:"Incoming citations tracked by Crossref at source-read time; not a global total or a count of distinct citing people."});
      facts.push(`Crossref reports ${cited} indexed incoming citations (is-referenced-by-count)`);
    }
    if (plan.count) { facts.push(`Crossref reports ${count} deposited references`); briefs.push(`Crossref reports ${count} deposited references`); }
    if (plan.list) {
      facts.push(`Crossref supplies ${all.length} distinct valid reference DOIs in ${entries.length} returned reference entries; ${returned.length ? `the ${returned.length} returned identifiers are ${returned.join("; ")}` : "no DOI identifiers were returned"}${all.length > returned.length ? `; ${all.length - returned.length} additional DOI identifiers are omitted by the response limit` : ""}`);
      briefs.push(returned.length === all.length ? `Crossref supplies ${all.length} distinct reference DOIs` : `Crossref returns ${returned.length} of ${all.length} distinct reference DOIs`);
    }
  }
  if (plan.openalex) {
    if (!oaRaw) return unavailable(question,reads,"OpenAlex was requested but its exact record is unavailable.");
    const count = reportedCount(oaRaw.referenced_works_count), entries = Array.isArray(oaRaw.referenced_works) ? oaRaw.referenced_works : null;
    if (plan.count && count === null) return unavailable(question,reads,"OpenAlex omits referenced_works_count; missing data is not zero.");
    if (plan.list && !entries) return unavailable(question,reads,"OpenAlex omits referenced_works; absence is not an empty bibliography.");
    const valid = (entries || []).filter(id => typeof id === "string" && /^https:\/\/openalex\.org\/W\d+$/.test(id));
    const all = unique(valid), returned = plan.list ? all.slice(0,plan.limit) : [];
    reference_indexes.OpenAlex = {source_api:oaURL, reported_reference_count:count,
      returned_reference_entry_count:entries?.length ?? null,
      available_unique_identifier_count:entries ? all.length : null, identifiers:returned,
      returned_identifier_count:returned.length, omitted_identifier_count:plan.list ? all.length - returned.length : null,
      invalid_identifier_count:entries ? entries.length - valid.length : null,
      requested_identifier_count_fulfilled:plan.requestedLimit === null ? null : returned.length >= plan.requestedLimit,
      count_matches_returned_array:count !== null && entries ? count === entries.length : null,
      identifier_kind:"OpenAlex work ID", complete_bibliography:false,
      scope:"OpenAlex referenced_works_count and linked work IDs in the fetched referenced_works array. Index coverage differs from Crossref; counts are not additive and linked IDs do not establish a complete bibliography."};
    if (plan.citations) {
      const cited = reportedCount(oaRaw.cited_by_count);
      if (cited === null) return unavailable(question,reads,"OpenAlex omits cited_by_count; missing citation data is not zero.");
      Object.assign(reference_indexes.OpenAlex, {reported_citation_count:cited,
        citation_field:"cited_by_count", reference_field:"referenced_works_count",
        citation_scope:"Incoming citing works tracked by OpenAlex at source-read time; different index coverage from Crossref, not an additive or global total."});
      facts.push(`OpenAlex reports ${cited} indexed incoming citing works (cited_by_count)`);
    }
    if (plan.count) { facts.push(`OpenAlex reports ${count} indexed referenced works`); briefs.push(`OpenAlex reports ${count} linked works`); }
    if (plan.list) {
      facts.push(`OpenAlex supplies ${all.length} distinct valid referenced-work IDs; ${returned.length ? `the ${returned.length} returned identifiers are ${returned.join("; ")}` : "no work IDs were returned"}${all.length > returned.length ? `; ${all.length - returned.length} additional work IDs are omitted by the response limit` : ""}`);
      briefs.push(returned.length === all.length ? `OpenAlex supplies ${all.length} distinct referenced-work IDs` : `OpenAlex returns ${returned.length} of ${all.length} distinct referenced-work IDs`);
    }
    if (count !== null && entries && count !== entries.length) warnings.push("OpenAlex's reported reference count differs from the returned array length; both are retained without claiming completeness.");
  }
  const p = cr || oa;
  const sentence = plan.citations ? Object.entries(reference_indexes).map(([name,index]) => {
    const counts = `${name}: ${index.reported_citation_count} citations` +
      (plan.count ? `/${index.reported_reference_count} references` : "");
    const identifiers = plan.list ? `; ${index.returned_identifier_count} of ${index.available_unique_identifier_count} reference ${index.identifier_kind === "DOI" ? "DOIs" : "IDs"}` : "";
    return counts + identifiers;
  }).join("; ") + "." : briefs.join("; ") + ".";
  const fits = [...sentence].length <= 80 && new TextEncoder().encode(sentence).length <= 256;
  const brief = fits ? sentence : "The separate reference-index records appear in the answer.";
  const uncertainty = [...warnings,...Object.values(reference_indexes).map(index => index.scope)];
  if (plan.citations) uncertainty.push(...Object.values(reference_indexes).map(index => index.citation_scope),
    "Incoming citations and outgoing references are separate named-index measurements. No values have been summed, averaged, or treated as global totals.",
    ...(plan.list ? ["The listed identifiers are outgoing references of the requested work, not the incoming works that cite it."] : []));
  if (plan.list) uncertainty.push("Only reference identifiers are returned. Titles, authors and full reference prose have not been resolved or inferred.");
  if (plan.requestedLimit !== null && Object.values(reference_indexes).some(index => !index.requested_identifier_count_fulfilled))
    uncertainty.push(`Requested ${plan.requestedLimit} identifiers per requested index; at least one index supplies fewer within the limit. This is partial fulfillment.`);
  return envelope(question,{answer:`For "${text(p.title)}" (DOI ${doi}), ${facts.join("; ")}.`, brief,
    brief_limitation:plan.list ? "The bounded brief summarizes index coverage; the paragraph contains the returned identifiers and each index's omissions." : fits ? null : "The bounded brief omits full counts; consult the paragraph.",
    status:"reference_index_records",title:p.title,doi,sources,reference_indexes,
    requested_fields:[...(plan.count ? ["reference_counts"] : []),...(plan.list ? ["reference_identifiers"] : []),...(plan.citations ? ["citation_counts"] : [])],
    reference_request:{...plan,complete_bibliography:false}, bibliographic_records:{...(cr ? {Crossref:cr} : {}),...(oa ? {OpenAlex:oa} : {})},
    verification,uncertainty},reads,[cr ? "Crossref individual bibliographic metadata and deposited reference DOI identifiers; express metadata reuse permission. No reference prose or abstracts reproduced." : "",
      oa ? "OpenAlex metadata and referenced-work IDs: CC0 1.0." : ""]);
}
