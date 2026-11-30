// Public Companies House filing-history metadata; no filing-body interpretation.
// Owner-authorized extension to telegraph-s2-filing. Same source licence as worker.mjs.
const BASE = 'https://find-and-update.company-information.service.gov.uk';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const LONG_DATE = '(\\d{1,2}) (January|February|March|April|May|June|July|August|September|October|November|December) (\\d{4})';
// Parse fixed publisher templates once, rather than constructing them per row.
const ACCOUNT_CATEGORIES = new Set(["Group of companies' accounts", 'Interim accounts', 'Full accounts',
  'Amended full accounts', 'Total exemption full accounts']);
const ACCOUNT_DATES = new Map([...ACCOUNT_CATEGORIES].map(category => [category,
  new RegExp(`^${category.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} made up to ${LONG_DATE}(?:$| )`)]));
const STATEMENT_DATE = new RegExp(`^Confirmation statement made on ${LONG_DATE} with (?:no )?updates(?:$| )`);
const encoder = new TextEncoder();
// High-volume issuers can require more than 250 index entries for one year.
// Keep sequential reads inside the existing 20-second deadline and a finite
// source-size bound; reaching either bound still returns no partial count.
const MAX_HISTORY_PAGES = 32;
// Exact non-personal category headings observed in the publisher's description
// column. Never copy the following person names, addresses or document prose.
// Unknown/new headings retain the original code/date/ID title.
const PUBLIC_CATEGORIES = new Set([
  'Appointment', "Auditor's resignation", 'Cancellation of shares.', 'Full accounts',
  'Amended full accounts', 'Total exemption full accounts', 'Second filing',
  'Certificate of re-registration from Public Limited Company to Private',
  'Certificate of reduction of issued capital', 'Confirmation statement',
  "Director's details changed", "Group of companies' accounts", 'Interim accounts',
  'Memorandum and Articles of Association', "Notice of Restriction on the Company's Articles",
  'Notification', 'Purchase of own shares.', 'Re-registration',
  'Re-registration from a public company to a private limited company',
  'Register inspection address', 'Register(s) moved', 'Registered office address changed',
  'Registration of charge', 'Replacement Filing', 'Sale or transfer of treasury shares.',
  'Satisfaction of charge', 'Statement of capital',
  'Statement of capital following an allotment of shares', 'Termination of appointment',
]);

function publicCategory(fragment) {
  const heading = /^\s*<strong>([^<>]{1,160})<\/strong>/.exec(fragment);
  if (!heading) return null;
  const category = text(heading[1]);
  return PUBLIC_CATEGORIES.has(category) ? category : null;
}

function text(fragment) {
  return fragment.replace(/<[^>]*>/g, ' ').replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (s, code) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      if (n <= 0 || n > 0x10ffff || (n >= 0xd800 && n <= 0xdfff)) throw new Error('Invalid HTML character');
      return String.fromCodePoint(n);
    }
    return {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' '}[code.toLowerCase()];
  }).replace(/\s+/g, ' ').trim();
}
// Companies House incorporation/names guidance permits PUBLIC LIMITED COMPANY
// and PLC (with or without full stops) as the same public-company suffix.
// GOV.UK private-company naming guidance also permits terminal Limited or Ltd.
// Normalize those terminal abbreviations only; PLC and LIMITED remain distinct.
// Every search candidate still requires a matching live company profile.
const nameKey = (s) => s.normalize('NFKC').toUpperCase()
  .replace(/\bPUBLIC\s+LIMITED\s+COMPANY\.?\s*$/, 'PLC')
  .replace(/\bLTD\.?\s*$/, 'LIMITED')
  .replace(/&/g, 'AND').replace(/[^A-Z0-9]/g, '');
// Abbreviations are useful aliases, but two separately registered companies can
// actually use LTD and LIMITED. Prefer a unique literal spelling verified on
// the official profiles before considering the broader abbreviation tier.
const literalNameKey = (s) => s.normalize('NFKC').toUpperCase()
  .replace(/&/g, 'AND').replace(/[^A-Z0-9]/g, '');
const stemKey = (s) => nameKey(s).replace(/(?:PLC|LIMITED|LTD)$/, '');

export function createCompaniesHouse({upstream, periodWindow, dateValue, Refusal, intent}) {
  const bad = (message) => { throw new Refusal('invalid_source', `Companies House: ${message}`); };
  const get = (url, deadline) => upstream(url, deadline, 'Companies House', 'text');

  function identity(html, number) {
    const company = /<p\b[^>]*id="company-number"[^>]*>[\s\S]*?<strong>([A-Z0-9]{8})<\/strong>/.exec(html);
    const heading = /<h1\b[^>]*>([\s\S]*?)<\/h1>/.exec(html);
    if (!company || company[1] !== number || !heading || !text(heading[1])) bad('company identity missing or mismatched.');
    const former = [...html.matchAll(/<td\b[^>]*id="previous-name-\d+"[^>]*>([\s\S]*?)<\/td>/g)].map((m) => text(m[1]));
    return {company_number: number, company_name: text(heading[1]), former_names: former};
  }

  function searchCandidates(html, entity) {
    const container = /<ul\b[^>]*id=['"]results['"][^>]*>([\s\S]*?)<\/ul>/.exec(html);
    if (!container) bad('company search results missing.');
    const rows = [...container[1].matchAll(/<li\b[^>]*class="type-company"[^>]*>([\s\S]*?)<\/li>/g)]
      .map((row) => {
        const link = /<a\b[^>]*href="\/company\/([A-Z0-9]{8})"[^>]*>([\s\S]*?)<\/a>/.exec(row[1]);
        if (!link) bad('company search identity link missing.');
        // The official search returns current names for former-name matches.
        // Read the publisher-labelled previous-name span only as a discovery
        // hint, then independently require that name on the live profile below.
        const previous = /<p\b[^>]*>\s*Matching previous names:\s*<br\s*\/?>([\s\S]*?)<\/p>/.exec(row[1]);
        const former = previous ? [...previous[1].matchAll(/<span\b[^>]*>([\s\S]*?)<\/span>/g)].map(m => text(m[1])) : [];
        return {number: link[1], name: text(link[2]), former};
      });
    // Limited/PLC candidates are only discovery candidates: each must pass a
    // current-or-former exact name check on the official profile before use.
    const candidates = rows.filter((r) => stemKey(r.name) === stemKey(entity) ||
      r.former.some(n => nameKey(n) === nameKey(entity)));
    if (candidates.length > 3) throw new Refusal('ambiguous_entity', 'Multiple UK company candidates; use Companies House: NUMBER.');
    return [...new Set(candidates.map((r) => r.number))];
  }

  async function resolve(entity, deadline) {
    const explicit = /^Companies House:\s*(.+)$/i.exec(entity);
    const query = (explicit ? explicit[1] : entity).trim();
    const number = explicit && /^[A-Z0-9]{8}$/i.test(query) ? query.toUpperCase() : null;
    const sources = [];
    let candidates;
    if (number) candidates = [number];
    else {
      const url = new URL(BASE + '/search/companies'); url.searchParams.set('q', query);
      const result = await get(url.href, deadline); sources.push(url.href);
      candidates = searchCandidates(result.data, query);
    }
    let matches = [];
    for (const candidate of candidates) {
      const url = BASE + '/company/' + candidate;
      const live = await get(url, deadline); sources.push(url);
      const id = identity(live.data, candidate);
      if (number || [id.company_name, ...id.former_names].some((n) => nameKey(n) === nameKey(query))) {
        matches.push({...id, identity_source: url, matched_name: query,
          matched_former_name: !number && nameKey(id.company_name) !== nameKey(query)});
      }
    }
    if (!number && matches.length > 1) {
      const literal = matches.filter(id => [id.company_name, ...id.former_names]
        .some(n => literalNameKey(n) === literalNameKey(query)));
      if (literal.length) matches = literal;
    }
    if (!matches.length) throw new Refusal('entity_not_found', 'No exact current or former UK company name was verified in the bounded Companies House search; supply Companies House: NUMBER.');
    if (matches.length !== 1) throw new Refusal('ambiguous_entity', 'Multiple verified UK companies match; supply Companies House: NUMBER.');
    // A former UK name can collide with a current overseas issuer. The live
    // regression control exposed exactly that case for Alibaba. For an
    // unqualified former-name request, check independent registry identity
    // before allowing the historic UK name to select a different company.
    // An explicit Companies House request already selects the regulator.
    if (!explicit && matches[0].matched_former_name) {
      const url = new URL('https://api.gleif.org/api/v1/lei-records');
      url.searchParams.set('filter[entity.legalName]', query);
      url.searchParams.set('page[size]', '10');
      const live = await upstream(url.href, deadline, 'GLEIF', 'json');
      const total = live.data?.meta?.pagination?.total, rows = live.data?.data;
      if (!Number.isInteger(total) || total < 0 || total > 10 || !Array.isArray(rows) || rows.length !== total) {
        throw new Refusal('ambiguous_entity', 'Former UK name has incomplete or multiple global registry candidates; select Companies House: NUMBER.');
      }
      const exact = rows.map(row => row?.attributes?.entity).filter(row =>
        typeof row?.legalName?.name === 'string' && nameKey(row.legalName.name) === nameKey(query));
      if (exact.some(row => row.jurisdiction !== 'GB' || row.registeredAs !== matches[0].company_number)) {
        throw new Refusal('ambiguous_entity', 'This former UK name also identifies a different registered entity in GLEIF; select Companies House: NUMBER to request this UK company.');
      }
      sources.push(url.href);
      matches[0].identity_cross_check = {source: url.href,
        result: exact.length ? 'same UK company number corroborated' : 'no exact GLEIF record; identity verified on Companies House profile',
        ...(exact.length ? {company_number: matches[0].company_number} : {})};
    }
    return {...matches[0], sources};
  }

  function page(html, id, pageNumber, source, lowerBound = null, upperBound = null) {
    const found = identity(html, id.company_number);
    if (nameKey(found.company_name) !== nameKey(id.company_name)) bad('company name changed during the read.');
    const table = /<table\b[^>]*id="fhTable"[^>]*>([\s\S]*?)<\/table>/.exec(html);
    if (!table) bad('filing-history table missing; no zero is inferred.');
    const rows = [];
    const documentPattern = new RegExp(`^/company/${id.company_number}/filing-history/([A-Za-z0-9_-]+)/document\\?format=pdf&download=0$`);
    let previous = '9999-12-31';
    for (const row of table[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)) {
      const cells = [...row[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
      if (!cells.length && /<th\b/.test(row[1])) continue;
      if (cells.length !== 4) bad('filing-history column count changed.');
      const dm = /^(\d{2}) ([A-Z][a-z]{2}) (\d{4})$/.exec(text(cells[0]));
      if (!dm || !MONTHS.includes(dm[2])) bad('invalid filing date.');
      const date = `${dm[3]}-${String(MONTHS.indexOf(dm[2]) + 1).padStart(2, '0')}-${dm[1]}`;
      dateValue(date);
      if (date > previous) bad('filing history is not newest first.');
      previous = date;
      // A valid ordered date outside either bound establishes exclusion.
      // Unavailable older or newer images must not invalidate a closed window.
      // Keep every row's date/order, page size and continuation checks intact.
      if ((lowerBound && date < lowerBound) || (upperBound && date > upperBound)) {
        rows.push({filing_date: date, outside_window: true, source});
        continue;
      }
      const form = text(cells[1]);
      // Historical codes are case-sensitive metadata: 288a/b/c and 363a/s
      // are actually published in lower case. Preserve them verbatim.
      if (!/^[A-Za-z0-9][A-Za-z0-9 /().-]{0,39}$/.test(form)) bad('invalid filing type.');
      const links = [...cells[3].matchAll(/href="([^"]+)"/g)].map((m) => text(m[1]));
      const documents = links.map((link) => ({link, match: documentPattern.exec(link)})).filter((r) => r.match);
      if (form === 'ANNOTATION' && links.length === 0) {
        rows.push({filing_date: date, form, standalone_annotation: true, source});
        continue;
      }
      // A dated registration can appear before Companies House finishes its
      // PDF processing. Require the publisher's explicit observed notice and
      // an empty document column; other missing/duplicate links still fail.
      const hint = /<div\b[^>]*class="form-hint"[^>]*>([\s\S]*?)<\/div>/.exec(cells[2]);
      const processingNotice = hint ? text(hint[1]) : '';
      const processing = documents.length === 0 && links.length === 0 && text(cells[3]) === '' &&
        /^This document is being processed and will be available in [1-9]\d{0,2} days\.$/.test(processingNotice);
      if (documents.length !== 1 && !processing) bad('exact filing document link missing or duplicated.');
      // Read only a publisher-emphasized, allowlisted non-personal category.
      const category = publicCategory(cells[2]);
      const metadata = publicMetadata(cells[2], category, date);
      let detail = '';
      if (metadata.accounts_made_up_to) detail += `; accounts made up to ${metadata.accounts_made_up_to}`;
      if (metadata.confirmation_statement_date) detail += `; statement made on ${metadata.confirmation_statement_date}`;
      for (const notice of metadata.change_notices || []) {
        detail += `; publisher notice: ${notice.kind.replace(/_/g, ' ')}`;
        if (notice.referenced_form) detail += ` ${notice.referenced_form}`;
        if (notice.referenced_filing_date) detail += `; ${notice.referenced_date_role.replace(/_/g, ' ')} ${notice.referenced_filing_date}`;
      }
      const filingId = processing ? null : documents[0].match[1];
      rows.push({filing_id: filingId, filing_date: date, form,
        ...(category ? {category} : {}),
        ...metadata,
        title: `${category ? category + ' — ' : ''}${form}; filed ${date}${processing ? '; PDF being processed' : ` (${filingId})`}${detail}`,
        url: processing ? source : BASE + documents[0].link, source,
        ...(processing ? {document_url: null, document_availability: 'processing',
          processing_notice: processingNotice, publisher_row: {page: pageNumber, row: rows.length + 1}} : {})});
    }
    if (!rows.length || rows.length > 25) bad('unexpected filing-history page size.');
    const nextAnchor = /<a\b[^>]*\bid="next-page"[^>]*>/.exec(html);
    let next = null;
    if (nextAnchor) {
      const href = /\bhref="([^"]+)"/.exec(nextAnchor[0]);
      const expected = `/company/${id.company_number}/filing-history?page=${pageNumber + 1}`;
      if (!href || text(href[1]) !== expected || rows.length !== 25) bad('unexpected next page or incomplete page.');
      next = BASE + expected;
    }
    return {rows, next};
  }

  // Extract only publisher metadata with observed, non-personal templates.
  // Filings dates are not publication timestamps. Account/statement dates are
  // separate fields and never change the requested filing-date window or count.
  // A missing marker never means the underlying document has no amendments.
  function publicMetadata(fragment, category, filingDate) {
    // Most rows need no whole-description decoding. Preserve every recognized
    // metadata path, including the plain-text Second filed prefix and annotations.
    const needsDescription = ACCOUNT_CATEGORIES.has(category) || category === 'Confirmation statement' ||
      /Second filed /.test(fragment);
    const description = needsDescription ? text(fragment) : '', result = {}, notices = [];
    const isoDate = (y, m, d) => {
      const date = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      dateValue(date); return date;
    };
    if (ACCOUNT_CATEGORIES.has(category)) {
      const match = ACCOUNT_DATES.get(category).exec(description);
      if (match) result.accounts_made_up_to = isoDate(match[3], MONTH_NAMES.indexOf(match[2]) + 1, match[1]);
    }
    if (category === 'Confirmation statement') {
      const match = STATEMENT_DATE.exec(description);
      if (match) result.confirmation_statement_date = isoDate(match[3], MONTH_NAMES.indexOf(match[2]) + 1, match[1]);
    }
    const annotations = [...fragment.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)]
      .filter(m => /<span\b[^>]*class="child-doc-type\b[^>]*>\s*ANNOTATION\s*<\/span>/.test(m[1]))
      .map(m => text(m[1]).replace(/^ANNOTATION\s+/, ''));
    for (const annotation of annotations) {
      let match = /^Replacement This document replaces the ([A-Z0-9]{1,40}) originally registered on (\d{2})\/(\d{2})\/(\d{4}) as the original contained an error\.$/.exec(annotation);
      if (match) notices.push({kind: 'replacement', referenced_form: match[1],
        referenced_filing_date: isoDate(match[4], match[3], match[2]),
        referenced_date_role: 'original_registration', basis: 'attached_publisher_annotation'});
      match = /^Replaced a replacement ([A-Z0-9]{1,40}) was registered on (\d{2})\/(\d{2})\/(\d{4}) as the original contained an error\.$/.exec(annotation);
      if (match) notices.push({kind: 'replaced', referenced_form: match[1],
        referenced_filing_date: isoDate(match[4], match[3], match[2]),
        referenced_date_role: 'replacement_registration', basis: 'attached_publisher_annotation'});
      match = /^Clarification a second filed ([A-Z0-9]{1,40}) was registered on (\d{2})\/(\d{2})\/(\d{2})\.$/.exec(annotation);
      if (match) {
        const notice = {kind: 'second_filing_registered', referenced_form: match[1], basis: 'attached_publisher_annotation'};
        // Expand the observed two-digit date only when the parent filing and
        // already-published subsequent filing bound it to this century.
        const reference = isoDate(`20${match[4]}`, match[3], match[2]);
        if (filingDate?.startsWith('20') && reference >= filingDate && reference <= new Date().toISOString().slice(0, 10)) {
          notice.referenced_filing_date = reference;
          notice.referenced_date_role = 'second_filing_registration';
        }
        notices.push(notice);
      }
    }
    if (category === 'Replacement Filing' && !notices.some(n => n.kind === 'replacement')) {
      notices.push({kind: 'replacement', basis: 'publisher_category'});
    }
    // These headings are direct publisher flags, not a document-body judgment.
    // No target document, amendment scope or materiality is inferred.
    if (category === 'Amended full accounts') notices.push({kind: 'amended_accounts', basis: 'publisher_category'});
    if (category === 'Second filing') notices.push({kind: 'second_filing', basis: 'publisher_category'});
    const second = /^Second filed ([A-Z0-9]{1,40}) - \d{2}\/\d{2}\/\d{2}(?: |$)/.exec(description);
    if (second) notices.push({kind: 'second_filing', referenced_form: second[1], basis: 'publisher_description_prefix'});
    if (notices.length) result.change_notices = notices;
    return result;
  }

  async function answer(params) {
    const entity = (params.get('entity') || '').trim(), period = (params.get('period') || '').trim();
    if (!entity || !period) throw new Refusal('missing_params', 'Supply a UK company name and period.');
    if ([entity, period].some((v) => encoder.encode(v).byteLength > 256)) throw new Refusal('input_too_large', 'Entity and period are limited to 256 UTF-8 bytes.');
    if (params.has('form')) throw new Refusal('invalid_form', 'This route counts all Companies House filing types; SEC form filters do not apply.');
    const now = new Date(), deadline = Date.now() + 20000;
    const londonToday = new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit'}).format(now);
    const window = {...periodWindow(period, now), regulator_today: londonToday,
      basis: 'Companies House filing-history date, inclusive; UTC calendar dates define rolling boundaries'};
    window.complete_requested_period = window.requested_end < londonToday;
    window.includes_current_day = window.end >= londonToday;
    const id = await resolve(entity, deadline);
    const source = BASE + '/company/' + id.company_number + '/filing-history';
    const sources = [...id.sources], records = [], seen = new Set();
    let url = source, previous = '9999-12-31', asOf, complete = false, excludedAnnotations = 0;
    for (let n = 1; n <= MAX_HISTORY_PAGES; n++) {
      const live = await get(url, deadline);
      asOf ||= live.as_of; sources.push(url);
      const parsed = page(live.data, id, n, url, window.start, window.end);
      for (const row of parsed.rows) {
        if (row.filing_date > previous || (row.filing_id && seen.has(row.filing_id))) bad('pagination shifted or duplicated a filing; retry later.');
        previous = row.filing_date;
        if (row.outside_window) continue;
        if (row.standalone_annotation) {
          if (row.filing_date >= window.start && row.filing_date <= window.end) excludedAnnotations++;
          continue;
        }
        if (row.filing_id) seen.add(row.filing_id);
        if (row.filing_date >= window.start && row.filing_date <= window.end) records.push(row);
      }
      if (previous < window.start) { complete = true; break; }
      if (!parsed.next) {
        // A full page without pagination cannot prove the requested older
        // interval is exhausted; a markup change must not become a partial total.
        if (parsed.rows.length === 25) bad('full page lacks continuation before the lower date bound; completeness cannot be verified.');
        complete = true; break;
      }
      url = parsed.next;
    }
    if (!complete) throw new Refusal('history_too_large', `More than ${MAX_HISTORY_PAGES} Companies House pages are required; narrow the window. No partial count is returned.`);
    const formCounts = {};
    for (const row of records) formCounts[row.form] = (formCounts[row.form] || 0) + 1;
    const changeRecords = records.filter(r => r.change_notices?.length);
    // Offer in-window candidates only. Neither equal form/date nor a form-code
    // prefix proves document identity; don't invent a unique amendment target.
    for (const row of changeRecords) for (const notice of row.change_notices) {
      if (!notice.referenced_filing_date) continue;
      notice.matching_in_window_document_ids = records.filter(r =>
        r.filing_id && r.filing_id !== row.filing_id && r.filing_date === notice.referenced_filing_date &&
        (r.form === notice.referenced_form ||
         (notice.kind === 'second_filing_registered' && r.form === `RP04${notice.referenced_form}`)))
        .map(r => r.filing_id);
    }
    const count = records.length;
    const processingCount = records.filter(r => r.document_availability === 'processing').length;
    let summary = `${id.company_name} (Companies House ${id.company_number}): ${count} registered filings dated ${window.start} through ${window.end}, inclusive.`;
    const reports = records.filter(r => r.accounts_made_up_to);
    if (id.matched_former_name) summary += ` The requested name ${JSON.stringify(entity)} is a verified former name of this same company; the count follows company number ${id.company_number} across name changes.`;
    if (!window.complete_requested_period) summary += ' This is the published count to date; the requested period is not finalized.';
    summary += ' Source scope: Companies House document filings only, not SEC filings, FCA announcements or all worldwide disclosures. Dates are filing dates, not reporting-period ends. Standalone registrar annotations are excluded.';
    if (processingCount) summary += ` Includes ${processingCount} dated registration${processingCount === 1 ? '' : 's'} explicitly marked by Companies House as being processed. Those PDFs and document IDs are not yet available; their URLs point to the official filing-history page, not an invented document link.`;
    if (changeRecords.length) {
      const kinds = changeRecords.some(r => r.change_notices.some(n => n.kind === 'amended_accounts'))
        ? 'replacement/second-filing/amended-accounts' : 'replacement/second-filing';
      summary += ` Explicit publisher ${kinds} notices on ${changeRecords.length} document filings in this window (not additional filings). Metadata markers only; unmarked amendments are not ruled out. The register exposes filing dates, not publication timestamps.`;
    }
    // A monitoring digest must not let repeated share transactions bury accounts
    // or publisher changes. Select a bounded, deduplicated sample from verified
    // records; the complete newest-first list remains in filings/urls/records.
    if (count) {
      const examples = [];
      const add = (row, role) => {
        if (row && !examples.some(e => e.row === row)) examples.push({row, role});
      };
      add(reports[0], 'Latest accounts');
      add(changeRecords[0], 'Latest publisher change notice');
      add(records[0], 'Latest filing');
      for (const row of records) {
        if (examples.length >= 3) break;
        if (!examples.some(e => e.row.form === row.form)) add(row, 'Latest filing of this type');
      }
      summary += `\nSelected matching filings (${examples.length} of ${count}; latest accounts, publisher change and recent filing types where present):`;
      for (const {row, role} of examples) {
        // The document ID already occurs in its official URL; don't repeat its
        // opaque representation in the readable title.
        const title = row.title.replace(` (${row.filing_id})`, '');
        summary += `\n- ${role}: ${title}; official document: ${row.url}`;
      }
      summary += `\nAll ${count} matching filing titles and official URLs are returned in newest-first order in filings, urls and records. Filing types: ${Object.entries(formCounts).map(([f, n]) => `${f}: ${n}`).join(', ')}.`;
    }
    return {status: 'ok', intent, entity, period, filing_count: count, filings: records.map((r) => r.title),
      urls: records.map((r) => r.url), summary, records, form_counts: formCounts, provider: 'Companies House',
      company_number: id.company_number, issuer: id.company_name, matched_former_name: id.matched_former_name,
       identity_source: id.identity_source, source, sources, as_of: asOf, checked_at: new Date().toISOString(), window,
       ...(id.identity_cross_check ? {identity_cross_check: id.identity_cross_check} : {}),
      source_coverage_complete: true, coverage_complete: window.complete_requested_period, returned_count: count,
      list_truncated: false, excluded_standalone_annotations: excludedAnnotations,
      ...(processingCount ? {processing_filing_count: processingCount} : {}),
      ...(changeRecords.length ? {publisher_change_notice_count: changeRecords.length} : {}),
      metadata_scope: 'Only explicitly recognized publisher index metadata; unmarked or unrecognized amendments are not ruled out. In-window form/date matches are candidate references, not asserted document identity. Filing dates have day precision; publication timestamps are unavailable from this index.',
      count_basis: 'Number of dated document filings in Companies House filing history, including registrations explicitly marked as being processed; available document IDs are deduplicated, and standalone and attached registrar annotations are not separate filings.',
      attribution: 'Source: Companies House. Contains public sector information licensed under the Open Government Licence v3.0. No endorsement.',
      licence: 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/',
      limits: `At most ${MAX_HISTORY_PAGES} pages (${MAX_HISTORY_PAGES * 25} filing entries) within 20 seconds; fails closed on missing pages, source errors or identity mismatch. Public index metadata only; personal names, addresses and filing-body content are not reproduced.`};
  }
  return {answer, identity, searchCandidates, page, publicMetadata};
}

export {text, nameKey, publicCategory};
