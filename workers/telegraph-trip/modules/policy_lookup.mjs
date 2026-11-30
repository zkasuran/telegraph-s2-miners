// Original code MIT; Purism/Arduino extracted policy text CC BY-SA 4.0.
// OLIMEX policy extraction is separately GNU FDL 1.3-or-later, not CC BY-SA.
// Framework fields are facts/process only; no licence for source prose asserted.
import {GFDL} from "./gfdl_license.mjs";
export const SOURCES = {
  pololu: {
    retailer: "Pololu",
    url: "https://www.pololu.com/ordering",
    page: "https://www.pololu.com/ordering#returns",
    semanticSha256: "c26e54813e883016f3929e660eae35e60dfce8e04c8d988daaab0ddef3ce6768",
    normalization: "pololu-complete-main-visible-v1", maxBytes: 131072,
    corroboration: {url: "https://www.pololu.com/contact",
      semanticSha256: "6a9d0dec5d5e62cc59ec97e34e05c69ecd3ab836b2c85cbab9e71e6efb399510",
      normalization: "pololu-complete-main-visible-v1", maxBytes: 131072}
  },
  system76: {
    retailer: "System76",
    url: "https://system76.com/warranty/",
    page: "https://system76.com/warranty",
    semanticSha256: "e540fe350d7b1f2e3b706ef8f30adaf3404186067bae0f04acdda41f113ed73d",
    normalization: "system76-complete-main-visible-v1", maxBytes: 131072,
    crawlDelayMs: 10000, deadlineMs: 30000,
    corroboration: {url: "https://system76.com/terms/",
      semanticSha256: "e749b3f9b49aef59a960805cee10ce685bb5461f5c047cf8c63de22884a3c11a",
      normalization: "system76-complete-main-visible-v1", maxBytes: 131072,
      crawlDelayMs: 10000}
  },
  adafruit: {
    retailer: "Adafruit",
    url: "https://www.adafruit.com/shipping",
    page: "https://www.adafruit.com/shipping",
    semanticSha256: "dd65ebd0d05225f57a1f24cb51d7c4c92fbf058c5305a3984ba87f9ae808a842",
    normalization: "adafruit-complete-main-visible-v1", maxBytes: 131072,
    corroboration: {url: "https://www.adafruit.com/terms_of_service",
      semanticSha256: "16f743d21ea978feaed3560ea9a8251871da4e2dd22d40b706a44b68a10c8363",
      normalization: "adafruit-complete-main-visible-v1", maxBytes: 131072}
  },
  sparkfun: {
    retailer: "SparkFun",
    url: "https://www.sparkfun.com/returns",
    page: "https://www.sparkfun.com/returns",
    semanticSha256: "376a88dda42c9b1f45dbf20b3dc0d6d3c15a420ea1637dd967afac334831c36e",
    normalization: "sparkfun-complete-main-visible-v1", maxBytes: 1048576,
    crawlDelayMs: 10000, deadlineMs: 30000,
    corroboration: {url: "https://www.sparkfun.com/terms",
      semanticSha256: "95e666f134c6aa6d265caa774cc7d717257c78c619bb0ad7f6c11454ac5fa228",
      normalization: "sparkfun-complete-main-visible-v1", maxBytes: 1048576,
      crawlDelayMs: 10000}
  },
  purism: {
    retailer: "Purism",
    // Exact Returns-section URLs present in the reviewed rendered article.
    // They select the existing full policy, not a new category or purchase scope.
    overviewReferences: ["https://docs.puri.sm/about/policy.html#returns",
      "https://docs.puri.sm/about/policy.html#product-return"],
    categories: [
  {
    "kind": "damaged_missing",
    "url": "https://docs.puri.sm/_sources/about/policy/damaged-missing-goods.rst.txt",
    "sha256": "9e4d475c4ec4f4cda36e3e260c9428768a7bb800a6fefe1c74b8d660d5936f54",
    "corroboration": {
      "url": "https://docs.puri.sm/about/policy/damaged-missing-goods.html",
      "sha256": "ce6ac409aa274887f094dfb974cc95be9934010d2c8aa6263389650cc0ed76be",
      "semanticSha256": "d1474d2e74e9405dfa31884ae368ab6344212b7c2b8a1c058780080b7b869202",
      "normalization": "purism-category-main-article-v1",
      "maxBytes": 131072
    }
  },
  {
    "kind": "crowdfunding",
    "url": "https://docs.puri.sm/_sources/about/policy/crowdfunding.rst.txt",
    "sha256": "3095c827c2dc39067a753fed0beb8bb48eb37c6a5bb9f751a44b1e4fdb6495e0",
    "corroboration": {
      "url": "https://docs.puri.sm/about/policy/crowdfunding.html",
      "sha256": "1d6399bc520f33d39aed775d906dbc9402b44ee6b30ae1d13adfa88e744ce6b0",
      "semanticSha256": "3355e2a2a89352b3b19b35c0fb6808de845a14473aa9fb4be2ac9a72d61abc36",
      "normalization": "purism-category-main-article-v1",
      "maxBytes": 131072
    }
  },
  {
    "kind": "awesim",
    "url": "https://docs.puri.sm/_sources/about/policy/la.rst.txt",
    "sha256": "654441f3886f4a5ac4898714ed774e1d94c6dd0998076a7917c32a54de84d481",
    "corroboration": {
      "url": "https://docs.puri.sm/about/policy/la.html",
      "sha256": "f6ba96610812b195a10c80ac2f43c4575345845b730f77e2fb69f5be15cc5b45",
      "semanticSha256": "145294c077189179f8e22851209e7f81f3e0292902f786dddd61ec25cda08289",
      "normalization": "purism-category-main-article-v1",
      "maxBytes": 131072
    }
  },
  {
    "kind": "bundle",
    "url": "https://docs.puri.sm/_sources/about/policy/l5-la-bundle.rst.txt",
    "sha256": "fe98638be3b361cca16b359438a3ec0cbb88f393a96be9b2f94df15e343e72b4",
    "corroboration": {
      "url": "https://docs.puri.sm/about/policy/l5-la-bundle.html",
      "sha256": "3656bc87d98dec44d8a8c0f3da9a217d5c90fb04bb4c343d0f1ac7159dfcce34",
      "semanticSha256": "dfa9487b12d3a065231ddc45dd200ce220dee99c908fc9e588aef02997317da5",
      "normalization": "purism-category-main-article-v1",
      "maxBytes": 131072
    }
  }
],
    url: "https://docs.puri.sm/_sources/about/policy.rst.txt",
    page: "https://docs.puri.sm/about/policy.html",
    sha256: "d3536b6ff16af1612d3aaa32c88a1b8356c7ad1a36da8d707226544974be222d",
    semanticSha256: "089c6d7204ea916b4fa870d23d25acd894eaec5aa45efa78823505b96f02f0b3",
    normalization: "purism-rst-without-toctree-v1",
    corroboration: {
      url: "https://docs.puri.sm/about/policy.html",
      sha256: "5be904b932192b0106d2a4b0e573022f5cb0d2e76a1480c30fc680bb3d7e85fd",
      semanticSha256: "c26c7d42e479302d574f323a9c857bae95a6b7161fc03f1c747b23a5c25acebe",
      normalization: "purism-main-article-v1",
      maxBytes: 131072
    }
  },
  arduino: {
    retailer: "Arduino",
    url: "https://raw.githubusercontent.com/arduino/help-center-content/main/content/Store%20Support/General%20Store/Return-an-item.md",
    page: "https://github.com/arduino/help-center-content/blob/cc201e1290c7bac687aae2479eb72b83ababc7b8/content/Store%20Support/General%20Store/Return-an-item.md",
    sha256: "1dd7fa5a02b01e8f42341183bb924f0559125a2adc1581c70a7cc0135b6c3538",
    corroboration: {
      url: "https://raw.githubusercontent.com/arduino/help-center-content/cc201e1290c7bac687aae2479eb72b83ababc7b8/content/Store%20Support/General%20Store/Return-an-item.md",
      sha256: "1dd7fa5a02b01e8f42341183bb924f0559125a2adc1581c70a7cc0135b6c3538",
      maxBytes: 32768
    },
    categories: [
      {url: "https://raw.githubusercontent.com/arduino/help-center-content/main/content/Education%20and%20Kits/Certification/Can-I-get-a-refund-for-the-exam.md",
        sha256: "631204e2b88ac1109f9b5da01b1dbdd24d2f437fa8e553ea5c1322756dc2a470",
        corroboration: {url: "https://raw.githubusercontent.com/arduino/help-center-content/cc201e1290c7bac687aae2479eb72b83ababc7b8/content/Education%20and%20Kits/Certification/Can-I-get-a-refund-for-the-exam.md",
          sha256: "631204e2b88ac1109f9b5da01b1dbdd24d2f437fa8e553ea5c1322756dc2a470"}},
      {url: "https://raw.githubusercontent.com/arduino/help-center-content/main/content/Education%20and%20Kits/Certification/Can-I-return-the-Arduino-Certification-Bundle-and-get-a-refund.md",
        sha256: "ecd06fb90b676666f7bf4358a5df6d971af31f305e1c960106d6fc77e012494e",
        corroboration: {url: "https://raw.githubusercontent.com/arduino/help-center-content/cc201e1290c7bac687aae2479eb72b83ababc7b8/content/Education%20and%20Kits/Certification/Can-I-return-the-Arduino-Certification-Bundle-and-get-a-refund.md",
          sha256: "ecd06fb90b676666f7bf4358a5df6d971af31f305e1c960106d6fc77e012494e"}}
    ]
  },
  framework: {
    retailer: "Framework",
    url: "https://knowledgebase.frame.work/en_us/what-is-the-framework-return-policy-Byhrd6uud.md",
    page: "https://knowledgebase.frame.work/en_us/what-is-the-framework-return-policy-Byhrd6uud",
    sha256: "eb43430af40daf4ee0fe1c838b97cdd027f8ee0b2e897f10b00bbf6e383be7e0",
    corroboration: {
      url: "https://knowledgebase.frame.work/llms.txt",
      semanticSha256: "33ac9099d3310483342186d1ccd246622ab3a73c2ee1df753bfdd3340a42586b",
      normalization: "framework-index-entry-local-review-v1",
      subjectUrl: "https://knowledgebase.frame.work/en_us/what-is-the-framework-return-policy-Byhrd6uud.md",
      maxBytes: 32768
    }
  },
  olimex: {
    retailer: "OLIMEX",
    overviewReferences: ["https://www.olimex.com/wiki/GTC#Returns"],
    url: "https://www.olimex.com/wiki/index.php?title=GTC&action=raw",
    page: "https://www.olimex.com/wiki/GTC",
    sha256: "312f470ae15a62cd99a1cf4dc0ac8975fc2df198ff2bad62932f8418c32d3f8a",
    corroboration: {
      url: "https://www.olimex.com/wiki/GTC",
      semanticSha256: "9923c6190d50c40dec1e812e327795e9c3065d2784202ea8b6869293ab0d7f84",
      maxBytes: 131072
    }
  }
};
// Exact reviewed document/excerpt identities, extracted from retained official sources.
const SUPPLIED_POLICY_SHA256 = {
  "purism": "541fbc22771fd63eb7201b9f871ce702efc46bd6bc8a71cb35bbbfbd09f0526f",
  "arduino": "1dd7fa5a02b01e8f42341183bb924f0559125a2adc1581c70a7cc0135b6c3538",
  "framework": "eb43430af40daf4ee0fe1c838b97cdd027f8ee0b2e897f10b00bbf6e383be7e0",
  "olimex": "a1e0840b547ad37bf0e43ffaee3c08ac583240b0e2e8bceb14ad749628e5541e"
};
const MAX_BYTES = 32768;
const TTL_MS = 15 * 60 * 1000;
const FAILURE_TTL_MS = 60 * 1000;
const cache = new WeakMap();
const DOMAINS = new Map([
  ["pololu.com", "pololu"], ["www.pololu.com", "pololu"],
  ["system76.com", "system76"], ["www.system76.com", "system76"],
  ["adafruit.com", "adafruit"], ["www.adafruit.com", "adafruit"],
  ["sparkfun.com", "sparkfun"], ["www.sparkfun.com", "sparkfun"],
  ["puri.sm", "purism"], ["docs.puri.sm", "purism"],
  ["arduino.cc", "arduino"], ["www.arduino.cc", "arduino"],
  ["store.arduino.cc", "arduino"], ["store-usa.arduino.cc", "arduino"],
  ["support.arduino.cc", "arduino"],
  ["frame.work", "framework"], ["www.frame.work", "framework"],
  ["knowledgebase.frame.work", "framework"],
  ["www.olimex.com", "olimex"], ["olimex.com", "olimex"]
]);
const NAMES = new Map([
  ["pololu corporation", "pololu"], ["pololu robotics and electronics", "pololu"],
  ["system 76", "system76"], ["system76 corporation", "system76"],
  ["adafruit industries", "adafruit"], ["adafruit industries llc", "adafruit"],
  ["sparkfun electronics", "sparkfun"],
  ["arduino store", "arduino"], ["arduino online shop", "arduino"],
  ["purism spc", "purism"], ["purism, spc", "purism"],
  ["olimex ltd", "olimex"], ["framework computer", "framework"]
]);

// Exact publisher/category names from the reviewed documents, not substring
// inference from a purchase scenario. Every alias selects the same existing
// pinned document as its URL; it never supplies a day value or eligibility.
export const CATEGORY_NAMES = new Map([
  ["purism crowdfunding campaigns", {key: "purism", index: 1}],
  ["purism crowdfunding", {key: "purism", index: 1}],
  ["purism damaged or missing goods", {key: "purism", index: 0}],
  ["purism librem awesim", {key: "purism", index: 2}],
  ["purism awesim", {key: "purism", index: 2}],
  ["purism librem simple plus", {key: "purism", index: 2}],
  ["purism simple plus", {key: "purism", index: 2}],
  ["purism librem simple", {key: "purism", index: 2}],
  ["purism simple", {key: "purism", index: 2}],
  ["purism librem 5 + awesim bundle", {key: "purism", index: 3}],
  ["arduino certification exam", {key: "arduino", index: 0}],
  ["arduino certification bundle", {key: "arduino", index: 1}]
]);
const normalizedName = value => value.trim().toLowerCase().replace(/\s+/g, " ");

export function retailerKey(value) {
  if (typeof value !== "string") return null;
  const name = normalizedName(value);
  if (Object.hasOwn(SOURCES, name)) return name;
  if (NAMES.has(name)) return NAMES.get(name);
  if (CATEGORY_NAMES.has(name)) return CATEGORY_NAMES.get(name).key;
  // The official repository URLs identify only the exact reviewed documents,
  // not arbitrary GitHub projects or paths that happen to name a retailer.
  for (const [key, source] of Object.entries(SOURCES)) {
    if (policyReference(value, source)?.kind === "category" ||
        [source.url, source.page, source.corroboration.url].includes(value.trim())) return key;
  }
  try {
    const url = new URL(name.includes("://") ? name : "https://" + name);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.port) return null;
    // Exact reviewed hostnames only; never fetch a caller-supplied URL.
    return DOMAINS.get(url.hostname) || null;
  } catch { return null; }
}

// Host identity alone is not document/category/country identity. Retain bare
// retailer/domain lookups; select exact reviewed documents. Unreviewed paths,
// query parameters and fragments must never silently become a default window.
export function policyReference(value, source) {
  const named = CATEGORY_NAMES.get(normalizedName(value));
  if (named) return SOURCES[named.key] === source
    ? {kind: "category", index: named.index, url: source.categories[named.index].url,
      selection_basis: "exact_reviewed_category_name", subject: value.trim()}
    : null;
  let url;
  try { url = new URL(value.includes("://") ? value.trim() : "https://" + value.trim()); }
  catch { return {kind: "overview"}; }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.port) return null;
  for (let i = 0; i < (source.categories || []).length; i++) {
    const category = source.categories[i];
    if ([category.url, category.corroboration.url].includes(url.href)) return {kind: "category", index: i, url: url.href};
  }
  if ([source.url, source.page, source.corroboration.url].includes(url.href)) return {kind: "overview"};
  // Do not strip arbitrary fragments: only source-observed Returns anchors on
  // exact reviewed URLs have the same overview identity. Existing whole-document
  // integrity checks include these headings; changed documents still fail closed.
  if (source.overviewReferences?.includes(url.href)) return {kind: "overview",
    selection_basis: "exact_reviewed_returns_anchor", url: url.href};
  if (url.pathname === "/" && !url.search && !url.hash) return {kind: "overview"};
  return {kind: "unreviewed_reference", url: url.href};
}

function categoryPolicy(answer, reference) {
  const facts = answer.category_policy_statements?.[reference.index];
  if (!facts) throw new Error("selected category policy absent");
  const scope = "Only the exact reviewed category document is selected. A general hardware/receipt return window is not substituted. Country-specific, historical and purchase eligibility remain unknown; publisher statements do not determine legal enforceability.";
  const statements = facts.clauses
    ? facts.clauses.map(c => facts.category + " (" + c.section + "): " + (c.parent_statement ? c.parent_statement + " " : "") + c.statement)
    : [facts.category + ": " + facts.published_statement];
  const numericWindow = Number.isInteger(facts.return_window_days) ? facts.return_window_days : null;
  const conditions = [scope, ...statements];
  // Carry the same fetched licence/attribution notice through canonical mapping.
  const reuse = answer.conditions.find(s => s.startsWith('{"source_reuse":'));
  if (reuse) conditions.push(reuse);
  const selectedSources = [...facts.sources];
  const evidenceSources = new Set([...selectedSources, ...answer.sources.slice(0, 2)]);
  const summary = answer.retailer + ": " + JSON.stringify({category: facts.category,
    return_window_days: numericWindow, starts_at: facts.starts_at || facts.date_basis || null,
    source: reference.url, window_status: numericWindow === null ? "unknown" : "published_category_window",
    purchase_eligibility: "unknown"}) + " " + statements.join(" ");
  return {retailer: answer.retailer, return_window_days: numericWindow,
    verified: numericWindow !== null, selected_category_policy_verified: true,
    window_status: numericWindow === null ? "unknown" : "published_category_window",
    ...(numericWindow === null ? {error: "category_numeric_return_window_not_established"} : {}),
    eligibility_status: "unknown", applicable_purchase_window_days: null,
    verification_scope: "selected_category_document_only", selected_reference: reference.url,
    ...(reference.subject ? {selected_subject: reference.subject, selection_basis: reference.selection_basis} : {}),
    sources: [...evidenceSources], conditions, summary, scope, category_policy: facts,
    policy_dates: answer.policy_dates, source_checks: answer.source_checks.filter(row => evidenceSources.has(row.url)),
    attribution: answer.attribution, license: answer.license, license_url: answer.license_url,
    verification_basis: "Selected exact reviewed category URL; fetched primary/revision or rendered documents agree within the same publisher. No independent corroboration or country/purchase applicability is claimed.",
    checked_at: answer.checked_at};
}

function section(text, start, end) {
  const a = text.indexOf(start), b = text.indexOf(end, a + start.length);
  if (a < 0 || b <= a) throw new Error("required policy section absent");
  return text.slice(a + start.length, b);
}

function numbered(text) {
  const blocks = [];
  for (const line of text.split("\n")) {
    if (line.startsWith("#. ")) blocks.push(line.slice(3));
    else if (/^   \S/.test(line) && blocks.length) blocks[blocks.length - 1] += " " + line.trim();
  }
  return blocks.map(s => s.replace(/:ref:`([^<`]+)(?:\s*<[^>]+>)?`/g, "$1").trim());
}

// Category policy clauses retain their source numbers, parent context and all
// continuation lines. These are publisher statements, never order eligibility.
function categoryClauses(text, start, end) {
  const blocks = [];
  for (const line of section(text, start, end).split("\n")) {
    const clause = line.match(/^\s*- (?:\*\*)?(\d+(?:\.\d+)+\.?)(?:\*\*)? (.+)$/);
    if (clause) blocks.push(clause[1] + " " + clause[2]);
    else if (/^\s+\S/.test(line) && blocks.length) blocks[blocks.length - 1] += " " + line.trim();
  }
  if (!blocks.length) throw new Error("category policy clauses missing");
  return blocks.map(s => s.replace(/:ref:`([^<`]+)(?:\s*<[^>]+>)?`/g, "$1").trim());
}

export function parsePurismCategory(text, kind) {
  if (kind === "damaged_missing") return parsePurismDamagedGoods(text);
  if (kind === "crowdfunding") {
    if (!text.startsWith(".. _crowdfunding_tos:\n") || !text.includes("Purism Crowdfunding Campaign Terms and Conditions")) throw new Error("wrong campaign policy");
    const groups = [
      ["scope", ".. _crowdfunding_tos_scope:", ".. _crowdfunding_tos_nature:"],
      ["campaign_end", ".. _crowdfunding_tos_end:", ".. _crowdfunding_tos_payment_plan:"],
      ["cancellation", ".. _crowdfunding_tos_cancellation:", ".. _crowdfunding_tos_refund:"],
      ["refund", ".. _crowdfunding_tos_refund:", ".. _crowdfunding_tos_fail:"],
      ["failure_to_materialize", ".. _crowdfunding_tos_fail:", ".. _crowdfunding_tos_xfer:"]
    ];
    const clauses = groups.flatMap(([section_name, a, b]) => categoryClauses(text, a, b).map(statement => ({section: section_name, statement})));
    if (clauses.length !== 30 || !clauses.some(c => c.statement.includes("only before the Campaign End")) ||
        !clauses.some(c => c.statement.includes("non-waivable applicable law")) ||
        !clauses.some(c => c.statement.includes("jurisdictions requiring cash settlement"))) throw new Error("campaign exceptions require review");
    return {category: "Purism crowdfunding campaigns", document_scope: "current_policy_document_only",
      return_window_days: null, date_basis: "campaign_end_and_payment_settlement", clauses};
  }
  if (!["awesim", "bundle"].includes(kind)) throw new Error("unknown Purism category");
  const prefix = kind === "awesim" ? "tos_awesim" : "tos_l5_awesim_bundle";
  if (!text.startsWith(".. _" + prefix + ":\n")) throw new Error("wrong service policy");
  const groups = [
    ["financing", "financing", "activation"], ["early_cancellation", "cancellation", "refunds"],
    ["refunds_and_rmas", "refunds", "adjustments"], ["service_adjustments", "adjustments", "transfer"],
    ["published_modifications", "liability", "agreement"]
  ];
  const clauses = groups.flatMap(([section_name, a, b]) => categoryClauses(text, ".. _" + prefix + "_" + a + ":", ".. _" + prefix + "_" + b + ":")
    .filter(statement => section_name !== "published_modifications" || statement.startsWith("9.4 "))
    .map(statement => ({section: section_name, statement})));
  if (clauses.length !== (kind === "awesim" ? 14 : 17) || !clauses.some(c => c.statement.includes("remainder of the active billing cycle")) ||
      !clauses.some(c => c.statement.includes("at least 30 days prior to the next renewal date")) ||
      !clauses.some(c => c.statement.includes("subsequent"))) throw new Error("service exceptions require review");
  return {category: kind === "awesim" ? "Librem AweSIM / SIMple Plus / SIMple service" : "Librem 5 + AweSIM bundle",
    document_scope: "current_policy_document_only", return_window_days: null,
    date_basis: "billing_cycle_and_renewal", clauses};
}

// Retain source order, nested context and even the publisher's duplicated 7.1
// labels. No statement that the publisher's liability clause overrides law is
// made. The 24-hour damage-claim clock is separate from the hardware RMA window.
export function parsePurismDamagedGoods(text) {
  if (!text.startsWith(".. _damaged_missing_goods:\n") || !text.includes("Damaged or missing goods\n")) throw new Error("wrong damage policy");
  const clauses = [];
  let section_name = "", parent = null;
  for (const line of text.split("\n")) {
    const heading = line.match(/^\d+\. (.+)$/);
    if (heading) { section_name = heading[1]; parent = null; continue; }
    const clause = line.match(/^(\s*)- (\d+(?:\.\d+)+\.?)[ ](.+)$/);
    if (!clause) continue;
    if (!section_name || (clause[1] && !parent)) throw new Error("damage clause context missing");
    const statement = clause[2] + " " + clause[3];
    const row = {section: section_name, statement,
      ...(clause[1] ? {parent_statement: parent} : {})};
    clauses.push(row);
    if (!clause[1]) parent = statement;
  }
  const reporting = clauses.filter(c => c.statement.startsWith("4.1. "));
  const match = reporting[0]?.statement.match(/must report these issues within (\d+) hours from date of delivery/);
  if (clauses.length !== 22 || reporting.length !== 1 || !match || Number(match[1]) !== 24 ||
      clauses.filter(c => c.parent_statement).length !== 5 ||
      clauses.filter(c => c.statement.startsWith("7.1. ")).length !== 2) throw new Error("damage policy requires review");
  return {category: "Purism damaged or missing goods", document_scope: "current_policy_document_only",
    return_window_days: null, date_basis: "delivery_damage_claim_deadline",
    damage_claim_deadline_hours: Number(match[1]), starts_at: "delivery",
    reporting_recipients: ["freight_carrier", "Purism"], clauses};
}

// These purchase-based warranty periods are not return windows. Preserve source
// units (one year is not an invented 365-day period), item scope, all exclusions,
// and mandatory/discretionary claim-denial parent context from the licensed page.
export function parsePurismWarranty(text) {
  const warranty = section(text, ".. _policy_hw_warranty:", ".. _product_return:");
  const periods = numbered(warranty.split(".. _warranty_exclusion:")[0]);
  const patterns = [
    /^A complimentary one \((\d+)\) (year) (new hardware product) warranty is included from date of (purchase from Purism) against (defects in materials and workmanship) when used within designed operational conditions\.$/,
    /^A complimentary ninety \((\d+)\) (day) (refurbished hardware product) warranty is included from date of (purchase from Purism) against (defects in materials and workmanship) when used within designed operational conditions\.$/,
    /^A complimentary thirty \((\d+)\) (day) (new hardware accessory and ancillary device) warranty is included from date of (purchase from Purism) against (defects in materials only)\. Ancillary products include but are not limited to: privacy filters; screen protectors; rubber feet; screw sets\.$/
  ];
  if (periods.length !== 3) throw new Error("warranty product periods require review");
  const product_periods = periods.map((statement, index) => {
    const match = statement.match(patterns[index]);
    if (!match || Number(match[1]) !== [1, 90, 30][index]) throw new Error("warranty scope or purchase anchor requires review");
    return {item_scope: match[3], duration: {value: Number(match[1]), unit: match[2]},
      starts_at: match[4], covered_defects: match[5],
      ...(index < 2 ? {designed_operational_conditions_required: true} : {
        ancillary_examples_not_exhaustive: ["privacy filters", "screen protectors", "rubber feet", "screw sets"]}),
      statement};
  });
  const exclusions = numbered(section(warranty, "Warranties do not apply to:", ".. _warranty_clause:"));
  const claim_denial_clauses = [];
  let parent = "";
  for (const line of section(warranty, ".. _warranty_clause:", "----").split("\n")) {
    const match = line.match(/^(\s*)#\. (.+)$/);
    if (!match) continue;
    if (!match[1]) parent = match[2];
    else {
      if (!parent) throw new Error("warranty denial lacks parent context");
      claim_denial_clauses.push({parent_statement: parent, statement: match[2]});
    }
  }
  if (exclusions.length !== 9 || claim_denial_clauses.length !== 6 ||
      claim_denial_clauses.filter(c => c.parent_statement === "A warranty claim will be denied if:").length !== 2 ||
      claim_denial_clauses.filter(c => c.parent_statement === "A warranty claim can be denied if:").length !== 4 ||
      claim_denial_clauses[0].statement !== "The claim is not submitted within the warranty period, no matter when the issue had occurred." ||
      claim_denial_clauses[1].statement !== "The customer does not reply within a month after communication with Purism starts.") {
    throw new Error("warranty exclusions or submission deadline require review");
  }
  return {source: SOURCES.purism.url, source_section: "Warranty", is_standard_return_window: false,
    product_periods, exclusions, claim_denial_clauses,
    claim_submission_required_within_product_warranty: true,
    issue_occurrence_within_period_does_not_replace_submission_requirement: true,
    separate_customer_reply_deadline: {value: 1, unit: "month", starts_at: "communication_with_Purism_starts"},
    purchase_eligibility: "unknown", effective_date: null, legal_enforceability: "not_assessed"};
}

export function parsePurism(text) {
  if (!text.includes("contents created by the Purism team on this website are copyleft with a `CC-by-SA 4.0 license")) {
    throw new Error("licence declaration missing");
  }
  const returns = section(text, ".. _product_return:", ".. _product_refund:");
  const general = returns.split(".. _product_return_clause:")[0];
  const matches = [...general.matchAll(/All RMAs must be requested within (\d+) calendar days from initial date of delivery\./g)];
  if (matches.length !== 1) throw new Error("RMA request deadline ambiguous");
  const conditions = numbered(general);
   // Preserve the contact instruction. Its RST substitution is resolved only
   // after the independently fetched, pinned rendered Returns section agrees.
  let parent = "";
  const denial = [];
  for (const line of section(returns, ".. _product_return_clause:", "----").split("\n")) {
    const m = line.match(/^(\s*)#\. (.+)$/);
    if (!m) continue;
    if (!m[1]) parent = m[2];
    else {
      if (!parent) throw new Error("denial clause lacks parent condition");
      denial.push(parent + " " + m[2]);
    }
  }
  if (denial.length !== 6) throw new Error("defective-return clauses require review");
  const refunds = section(text, ".. _product_refund:", ".. _cancellations:");
  const i = refunds.indexOf("The following items are non-refundable:");
  if (i < 0) throw new Error("refund exclusions missing");
  conditions.push(...denial, ...numbered(refunds.slice(0, i)),
    ...numbered(refunds.slice(i)).map(s => "The following items are non-refundable: " + s));
  const exclusions = conditions.filter(s => s.startsWith("The following items are non-refundable:"));
  const cancellations = section(text, ".. _cancellations:", ".. _policy_service:");
  const cancellation_conditions = numbered(cancellations).filter(s => !s.startsWith("For Librem AweSIM cancellation policies,"));
  if (cancellation_conditions.length !== 3 || cancellation_conditions[0] !== "Order cancellations must be provided in writing prior to shipment." ||
      cancellation_conditions[1] !== "Order cancellations must be provided in writing within 48 hours of payment." ||
      cancellation_conditions[2] !== "Anti-Interdiction Basic or Custom service charges cannot be canceled once the respective device(s) reach the assembly process.") throw new Error("cancellation policy requires review");
  conditions.push(...cancellation_conditions.map(s => "Purism order cancellations (separate from returns): " + s));
   const warranty_policy = parsePurismWarranty(text);
   return {return_window_days: Number(matches[0][1]), conditions,
     policy_supplements: {warranty_policy},
    cancellation_conditions, cancellation_deadline_hours: 48, cancellation_requires_pre_shipment: true,
    exceptions: [...exclusions, ...denial, ...cancellation_conditions.map(s => "Purism order cancellations (separate from returns): " + s)],
    summary: "Purism: " + conditions[1] + " " + exclusions.join(" ") + " " + conditions[3] + " " + cancellation_conditions.slice(0, 2).join(" "),
    scope: "Product RMA-request deadline from delivery; shipment, cancellation, warranty and refund exclusions are separate. " + exclusions.join(" ")};
}

export function parseArduino(text) {
  if (!/^id: 360014704319$/m.test(text) || !text.includes("**Arduino Return Policy:**")) throw new Error("wrong article");
  // Preserve the overview's cost statement with its "most items" qualifier.
  // It is not a promise that every product or purchase has free returns.
  const costStatements = [...text.matchAll(/^Arduino offers free returns for most items\./gm)];
  if (costStatements.length !== 1) throw new Error("return cost statement requires review");
  const return_cost_statement = costStatements[0][0];
  const about = section(text, "## About returns", "## How to return an item");
  const conditions = [...about.matchAll(/^\* (.+)$/gm)].map(m => m[1].replace(/\[([^\]]+)\]\([^)]+\)/g, "$1"));
  const match = conditions[0]?.match(/^You have (\d+) days to request a return from the date you receive it\.$/);
  if (!match || conditions.length !== 5 || !conditions.some(s => s.includes("subscriptions are not eligible"))) {
    throw new Error("return window or exclusions require review");
  }
  // Return instructions are copied only from the licensed article, preserving order.
  const procedure = section(text, "**Request a return:**", "**Return an item that hasn't been delivered yet:**");
  const return_instructions = [];
  for (const line of procedure.split("\n")) {
    const step = line.match(/^\d+\. (.+)$/);
    const detail = line.match(/^   \* (.+)$/);
    const clean = s => s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)").replace(/\*\*/g, "");
    if (step) return_instructions.push(clean(step[1]));
    else if (detail && return_instructions.length) return_instructions[return_instructions.length - 1] += " " + clean(detail[1]);
  }
  if (return_instructions.length !== 6 || !return_instructions[3].includes("return label")) throw new Error("return procedure requires review");
  // The licensed overview publishes a different procedure before delivery.
  // Keep that conditional branch distinct from the delivered-item RMA steps;
  // it does not establish a purchase's eligibility or another numeric window.
  const undeliveredHeading = "Return an item that hasn't been delivered yet:";
  const undelivered = text.split("**" + undeliveredHeading + "**");
  if (undelivered.length !== 2) throw new Error("undelivered return procedure ambiguous");
  const undeliveredStatement = undelivered[1].trim();
  if (undeliveredStatement !== "If you don't want to keep it please reject the courier and it will return automatically. We will manage the refund as soon as arrives it back.") throw new Error("undelivered return procedure requires review");
  const undelivered_return_instructions = [undeliveredStatement];
  conditions.push(undeliveredHeading + " " + undeliveredStatement);
  conditions.push(return_cost_statement);
  return {return_window_days: Number(match[1]), conditions, return_instructions,
    undelivered_return_instructions, return_cost_statement,
    exceptions: conditions.filter(s => s.includes("not eligible") || s.includes("not refundable")),
    summary: "Arduino: " + conditions.join(" "),
    scope: "Arduino Help Center return overview for direct Arduino Store purchases; return-request deadline from receipt, excluding subscriptions. Consult the linked seller conditions for the complete policy."};
}

export function parseArduinoCategory(text) {
  const title = text.match(/^---\ntitle: "([^"]+)"\nid: (\d+)\n---\n/);
  if (!title) throw new Error("category article metadata missing");
  const paragraphs = text.slice(title[0].length).trim().split(/\n\s*\n/);
  if (title[2] === "4405107918738") {
    if (paragraphs.length !== 1 || !/^Arduino Certification is individual, non-refundable, and non-transferable\. Upon purchase, you get immediate access to the exam, and no refunds are made for failed or expired attempts\.$/.test(paragraphs[0])) throw new Error("exam terms require review");
    return {article_title: title[1], article_id: title[2], category: "Arduino Certification exam",
      published_statement: paragraphs[0], document_scope: "official_repository_statement_only"};
  }
  if (title[2] !== "4405231804434" || paragraphs.length !== 2) throw new Error("wrong category article");
  const match = paragraphs[0].match(/^Yes, you can return the (Arduino Certification Bundle) within (\d+) \(thirty\) calendar days from the (purchase) date\. Please note that returns and refunds are only possible if the exam activation code has not been redeemed\.$/);
  if (!match || Number(match[2]) !== 30 || !paragraphs[1].includes("[sales conditions](https://store.arduino.cc/general-sales-conditions#right)")) throw new Error("bundle return terms require review");
  return {article_title: title[1], article_id: title[2], category: match[1],
    published_statement: paragraphs[0], return_window_days: Number(match[2]), starts_at: match[3],
    calendar_days: true, exam_activation_code_must_be_unredeemed: true,
    document_scope: "official_repository_statement_only"};
}

export function completePurismInstructions(parsed, rendered) {
  const returns = section(rendered, '<section id="returns">', '<section id="refunds">');
  const blocks = [...returns.matchAll(/<li><p>(All returned products are processed via Return Merchandise Authorization \(RMA\) prior to return shipment\.[\s\S]*?)<\/p><\/li>/g)];
  if (blocks.length !== 1) throw new Error("RMA contact instruction ambiguous");
  const block = blocks[0][1];
  const contacts = [...block.matchAll(/href="mailto:([^"<>]+)"/g)];
  if (contacts.length !== 1) throw new Error("RMA contact address ambiguous");
  const email = decodeURIComponent(contacts[0][1]);
  if (!/^[a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email)) throw new Error("RMA contact address invalid");
  if (parsed.conditions[0].split("|email_support|").length !== 2) throw new Error("RST contact instruction requires review");
  const expected = parsed.conditions[0].replace("|email_support|", email);
  const actual = block.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  if (actual !== expected) throw new Error("source changed; review needed");
  parsed.conditions[0] = actual;
  parsed.return_contact = email;
  // Source order: obtain authorization, meet both deadlines, retain packaging.
  // These are verbatim licensed clauses, not a purchase-eligibility decision.
  parsed.return_instructions = [actual, parsed.conditions[1], parsed.conditions[4]];
}

export function parseOlimex(text) {
  if (!text.includes("== GENERAL TERMS AND CONDITIONS ==") || !text.includes("All orders must be placed through our website https://www.olimex.com")) throw new Error("wrong policy document");
  const returns = section(text, "== Returns ==", "== Long Term Availability ==");
  const conditions = returns.split(/\n\s*\n/).map(s => s.trim().replace(/'''/g, "")).filter(Boolean);
  const matches = [...returns.matchAll(/Returns for any unaffected development board, programmer, tools, and cables permitted within (\d+) days from the date of receipt of merchandise\./g)];
  if (matches.length !== 1 || conditions.length !== 12 || !conditions.some(s => s.includes("10% restocking fee")) || !conditions.some(s => s.includes("ESD protective antistatic packing"))) throw new Error("return conditions require review");
  const deadline = conditions.find(s => s.startsWith("Returns for any unaffected"));
  // Refund channels are published in Payments, outside the Returns section.
  // Keep the conditional original-card clause intact rather than treating all
  // refunds as cash or extending it to non-card purchases.
  const payments = section(text, "== Payments ==", "== Shipping ==");
  const refundClauses = [...payments.matchAll(/^''REFUNDS'': (.+)$/gm)];
  if (refundClauses.length !== 1 || !refundClauses[0][1].startsWith("We will issue refunds via store credit, credit card or PayPal.") ||
      !refundClauses[0][1].endsWith("we will refund you by a credit transaction on the card used for the original purchase.")) throw new Error("refund method requires review");
  const refund_instructions = [refundClauses[0][1]];
  conditions.push(...refund_instructions);
  // International import-refusal returns have separate cost/no-refund clauses.
  // Copy both full conditional paragraphs, including the destruction outcome.
  const imports = section(text, "== Imports and duties ==", "== Warranty ==");
  const import_return_conditions = imports.split(/\n\s*\n/).map(s => s.trim())
    .filter(s => s.startsWith("If the customer refuses to pay these extra import charges,") ||
      s.startsWith("Note that as written above the courier shipment returns"));
  if (import_return_conditions.length !== 2 || !import_return_conditions[1].includes("no refund will be made")) throw new Error("import return exceptions require review");
  conditions.push(...import_return_conditions);
  // These are separately scoped publisher statements, not an extension of the
  // unaffected-product return window or a statutory-rights determination.
  // Keep the complete initial-failure context and all insured-claim steps.
  const warranty = section(text, "== Warranty ==", "== Returns ==");
  const replacement_conditions = warranty.split(/\n\s*\n/)
    .map(s => s.replace(/<br\s*\/?\s*>/gi, " ").replace(/\s+/g, " ").trim()).filter(Boolean);
  const replacementMatch = replacement_conditions[0]?.match(/Any goods to be replaced must be returned within (\d+) days\.$/);
  if (replacement_conditions.length !== 2 || !replacementMatch || Number(replacementMatch[1]) !== 7 ||
      !replacement_conditions[0].startsWith("All goods we sell are new, factory fresh and tested before enter our stock.") ||
      !replacement_conditions[1].startsWith("The warranty covers manufacturing defects and faulty components,")) throw new Error("replacement policy requires review");
  const damage = section(text, "==Broken Items during shipment==", "== Incorrect addresses ==");
  const shipment_damage_conditions = damage.split(/\n\s*\n/)
    .map(s => s.replace(/\s+/g, " ").trim()).filter(Boolean);
  if (shipment_damage_conditions.length !== 1 ||
      !shipment_damage_conditions[0].startsWith("Note: claims for broken items can be made only if your shipment was insured.") ||
      !shipment_damage_conditions[0].endsWith("We will need this claim reference to deal with insurer.")) throw new Error("shipment damage policy requires review");
  // Failed address/contact delivery is a separate published return/refund case.
  // Preserve all three paragraphs, not the courier-cost range without its
  // condition, nor the postal refund exception as a universal free-return rule.
  const incorrect_address_return_conditions = section(text, "== Incorrect addresses ==", "== Shipping options ==")
    .split(/\n\s*\n/).map(s => s.replace(/\s+/g, " ").trim()).filter(Boolean);
  if (incorrect_address_return_conditions.length !== 3 ||
      !incorrect_address_return_conditions[0].startsWith("Orders which have incorrectly filled addresses") ||
      !incorrect_address_return_conditions[0].endsWith("refund the cost of the boards without the shipping charge.") ||
      !incorrect_address_return_conditions[1].includes("the parcel to be destroyed or to be returned back") ||
      !incorrect_address_return_conditions[1].endsWith("in range EUR 80-100.") ||
      !incorrect_address_return_conditions[2].endsWith("just return the parcel.")) throw new Error("incorrect-address return policy requires review");
  conditions.push(...replacement_conditions.map(s => "OLIMEX Warranty (separate replacement conditions): " + s),
    ...shipment_damage_conditions.map(s => "OLIMEX Broken Items during shipment (publisher's insured-claim requirements): " + s),
    ...incorrect_address_return_conditions.map(s => "OLIMEX Incorrect addresses (separate failed-delivery return conditions): " + s));
  // Retain the precise source definition and exclusions as structured facts as
  // well as full clauses; bounded readers should not lose these qualifiers.
  const used = conditions.find(s => s.startsWith("OLIMEX will not accept goods"));
  const unaffected = conditions.find(s => s.startsWith("Returns of incorrect ordered items"));
  const antistatic = conditions.find(s => s.startsWith("Boards which are originally shipped"));
  if (!used || !unaffected || !antistatic) throw new Error("summary return exclusions absent");
  const restocking = unaffected.match(/Returns of incorrect ordered items are allowed subject to a (\d+)% restocking fee\./);
  const rma = conditions.find(s => s.startsWith("All returns must be authorized"));
  const contact = rma?.match(/Email (support@olimex\.com) for authorization number before shipping back any merchandise\./);
  if (!restocking || !contact || !unaffected.includes("items that have been soldered to, or have had their firmware changed") ||
      !unaffected.includes("items that have been programmed, powered up, or otherwise changed post shipment") ||
      !conditions.includes("OLIMEX will not accept goods that have clearly been used.") ||
      !conditions.some(s => s.includes("All returned merchandise must be in its original mint and clean condition")) ||
      !conditions.some(s => s.includes("All returns must include all the factory accessories")) ||
      !conditions.some(s => s.includes("Shipping and handling charges are not refundable."))) throw new Error("structured return facts require review");
  // Compact source-derived facts supplement the full conditional clauses in
  // conditions/exceptions and the GFDL document.
  // The courier case is deliberately distinct from the receipt-based window.
  const policy_facts = {return_window_days: Number(matches[0][1]), starts_at: "receipt",
    applies_to_unaffected: ["development_boards", "programmers", "tools", "cables"],
    return_requirements: ["unused", "not_powered", "not_soldered", "firmware_unchanged", "original_mint_clean_condition", "all_factory_accessories"],
    RMA_before_shipping_required: true, RMA_contact: contact[1],
    incorrectly_ordered_items_restocking_fee_percent: Number(restocking[1]),
    boards_originally_shipped_in_ESD_require_ESD_packing: true,
    original_shipping_handling_not_refundable: true, customer_pays_return_shipping: true,
    separate_incorrect_address_failed_delivery: {postal_refund: "boards_cost_excluding_original_shipping",
      postal_additional_return_fees: false, courier_return_or_destruction_possible: true},
    purchase_eligibility: "unknown"};
  conditions.push(JSON.stringify({policy_facts}));
  return {return_window_days: Number(matches[0][1]), conditions,
    refund_instructions, import_return_conditions,
    replacement_conditions, replacement_return_deadline_days: Number(replacementMatch[1]),
    replacement_deadline_date_basis: "not_explicitly_stated_in_deadline_sentence",
    shipment_damage_conditions, incorrect_address_return_conditions, policy_facts,
    exceptions: [...conditions.filter(s => /will not accept|no refund|10% restocking|will not be accepted|not refundable|void warranty/.test(s)),
      ...incorrect_address_return_conditions.map(s => "OLIMEX Incorrect addresses (separate failed-delivery return conditions): " + s)],
    summary: "OLIMEX: " + deadline + " " + conditions.find(s => s.startsWith("All returns must be authorized")) + " " + refund_instructions[0] + " " + import_return_conditions.join(" ") + " OLIMEX Warranty (separate replacement conditions): " + replacement_conditions[0] + " OLIMEX Broken Items during shipment (publisher's insured-claim requirements): " + shipment_damage_conditions[0],
    scope: "Published OLIMEX direct-shop policy for unaffected development boards, programmers, tools and cables. Incorrect-address failed delivery, import refusal and warranty replacement conditions are separately scoped publisher statements, not an extension of the receipt-based return window or a determination of statutory rights."};
}

// Framework has no identified open-content grant. Expose only factual schema
// values extracted mechanically, not the article's prose or a licensed adaptation.
export function parseFramework(text) {
  if (!text.startsWith("# What is the Framework Return Policy?\n")) throw new Error("wrong policy document");
  const updated = text.match(/\nLast updated: (\d{4}-\d{2}-\d{2}T[^\n]+)\n/);
  const body = text.split(/\nLast updated: [^\n]+\n/)[1]?.trim();
  if (!body) throw new Error("policy body missing");
  const deadline = body.match(/^You'll have (\d+) days from the date the Product was delivered to you, unless otherwise specified in the product listing\./);
  const support = body.match(/contact Framework Support through \[our support form\]\((https:\/\/frame\.work\/support#support-form)\) and be sure to include your order number\./);
  const inspection = body.match(/The service center will inspect the return within (\w+) business days\./);
  const refund = body.match(/refund to your payment method on file, and you'll receive it within (\d+)-(\d+) business days, depending on your bank\./);
  const required = ["We'll send you a return shipping label, and if necessary return packaging",
    "If there is cosmetic or functional damage, we may need to deduct a reprocessing fee",
    "We may also deduct shipping costs from the refund.",
    "Laptop/ Desktop returns will also require the memory and storage from the order to be returned."];
  if (!deadline || !support || !updated || !Number.isFinite(Date.parse(updated[1])) || inspection?.[1] !== "five" || !refund || !required.every(s => body.includes(s))) throw new Error("return conditions require review");
  const facts = {
    return_window_days: Number(deadline[1]), starts_at: "delivery", product_listing_can_override: true,
    support_form: support[1], order_number_required: true,
    return_shipping_label_provided: true, return_packaging_provided_if_needed: true,
    inspection_business_days: {five: 5}[inspection[1]],
    damage_reprocessing_fee_may_be_deducted: true, shipping_costs_may_be_deducted: true,
    refund_payment_method: "on_file", refund_business_days: {min: Number(refund[1]), max: Number(refund[2]), depends_on_bank: true},
    laptop_desktop_returns_require: ["memory_from_order", "storage_from_order"]
  };
  return {return_window_days: facts.return_window_days,
    conditions: Object.entries(facts).filter(([key]) => key !== "return_window_days").map(([key, value]) => JSON.stringify({[key]: value})),
    policy_facts: facts, summary: "Framework: " + JSON.stringify(facts),
    source_updated_at: updated[1],
    exceptions: [JSON.stringify({product_listing_can_override: facts.product_listing_can_override}),
      JSON.stringify({laptop_desktop_returns_require: facts.laptop_desktop_returns_require}),
      JSON.stringify({damage_reprocessing_fee_may_be_deducted: facts.damage_reprocessing_fee_may_be_deducted})],
    scope: "Framework Help Center overview, with product-listing exceptions; full Terms of Sale linked by the source were not independently fetched. Factual fields only, not source prose."};
}

// Only factual values are redistributed for these publishers. The entire main
// document is pinned, not just a numeric sentence: exclusions and reuse terms
// changing require review. Navigation, scripts and markup are transport details.
export function normalizeFactualMain(text, kind) {
  if (kind === "pololu-complete-main-visible-v1") {
    const blocks = [...text.matchAll(/<!-- CONTENTS_BEGIN \/(?:ordering|contact) -->([\s\S]*?)<!-- CONTENTS_END -->/g)];
    if (blocks.length !== 1) throw new Error("Pololu complete content boundary requires review");
    return normalizeOlimexMirror(blocks[0][1]);
  }
  const pattern = kind === "system76-complete-main-visible-v1"
    ? /<main\b[^>]*id="main-content"[^>]*>([\s\S]*?)<\/main>/g
    : kind === "adafruit-complete-main-visible-v1"
    ? /<div class="main-container container" id="main"[^>]*>([\s\S]*?)<footer id="siteFooter">/g
    : /<main\b[^>]*id="maincontent"[^>]*>([\s\S]*?)<\/main>/g;
  const matches = [...text.matchAll(pattern)];
  if (matches.length !== 1) throw new Error("policy main boundary requires review");
  return normalizeOlimexMirror(matches[0][1]);
}

function factualText(html) {
  const entities = {nbsp: " ", amp: "&", quot: '"', apos: "'", rsquo: "’", lsquo: "‘",
    ldquo: "“", rdquo: "”", mdash: "—", ndash: "–", lt: "<", gt: ">"};
  return html.replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (s, e) => e[0] === "#"
      ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1)))
      : entities[e.toLowerCase()] ?? s)
    .replace(/\s+/g, " ").trim();
}

export function parseAdafruit(text) {
  if (!text.includes('<h1>Shipping &amp; Returns</h1>')) throw new Error("wrong policy document");
  const body = factualText(section(text, '<h2 id="returns">Returns</h2>', '<h2 id="shipping-options"'));
  const deadline = body.match(/returns of unopened kits and products, within (\d+) days of receipt \(for international orders, (\d+) days from shipment\)/);
  const creditAfter = body.match(/Any returns after (\d+) days are in store credit only if the return is approved in advance/);
  const restock = body.match(/There is a (\d+)% re-stocking fee for orders returned valued at \$(\d+) or more/);
  const maximum = body.match(/do not accept any returns on orders that are over (\d+) months old/);
  const required = ["will not accept returns of wearable PPE (masks, shields, gloves, etc.) and thermometers that require body contact",
    "do not accept returns from AdaBox subscriptions. This applies to both items within the Box and the full Box",
    "Returns for Purchase Orders are store credit only",
    "responsible for both the return shipping costs and shipping costs from the original order unless the product arrives damaged or defective",
    "Please contact us before returning any package"];
  if (!deadline || !creditAfter || !restock || !maximum || !required.every(s => body.includes(s))) throw new Error("return conditions require review");
  const facts = {return_window_days: Number(deadline[1]), starts_at: "receipt", item_must_be_unopened: true,
    international: {return_window_days: Number(deadline[2]), starts_at: "shipment", source: SOURCES.adafruit.url},
    contact_before_return_required: true, contact_form: "https://www.adafruit.com/contact_us",
    non_returnable_categories: ["wearable_PPE", "body_contact_thermometers", "AdaBox_items_and_full_boxes"],
    late_return: {after_days: Number(creditAfter[1]), credit: "store_credit_only", advance_approval_required: true},
    purchase_order_refund_method: "store_credit_only",
    restocking_fee: {percent: Number(restock[1]), minimum_order_value_usd: Number(restock[2])},
    no_returns_if_order_age_exceeds_months: Number(maximum[1]),
    customer_pays_original_and_return_shipping_unless_arrival_damaged_or_defective: true};
  return factualPolicy("Adafruit", facts, "Domestic unopened-item receipt window only. International deadlines conflict between the two official pages; refund-credit statements have different scopes and are retained separately. No conflict resolution, jurisdiction, historical applicability or purchase eligibility is inferred.");
}

export function parseAdafruitTerms(text) {
  if (!text.includes('<h1>Terms of Service</h1>')) throw new Error("wrong terms document");
  const body = factualText(section(text, '<h2>Returning Purchased Items</h2>', '<h2>Payment</h2>'));
  const deadline = body.match(/returns of unopened kits and products, within (\d+) days of receipt \((\d+) days from shipment for international orders\)/);
  if (!deadline || !body.includes("Return shipment is the responsibility of the customer") ||
      !body.includes("All returns are credited as store credit upon receipt") || !body.includes("Please contact us before returning any package")) throw new Error("return terms require review");
  return {return_window_days: Number(deadline[1]), starts_at: "receipt", item_must_be_unopened: true,
    international: {return_window_days: Number(deadline[2]), starts_at: "shipment", source: SOURCES.adafruit.corroboration.url},
    refund_method: "all_returns_store_credit", contact_before_return_required: true,
    customer_pays_return_shipping: true};
}

// These paragraphs sit outside the old Returns-only extraction. Keep their
// source sections and modal qualifications rather than broadening a default
// unopened-item window into a promise about international fees or Raspberry Pi.
export function parseAdafruitSupplement(text, terms = false) {
  const main = factualText(normalizeFactualMain(text, "adafruit-complete-main-visible-v1"));
  const shipping = section(main, terms ? "Shipping We process orders" : "International Orders International orders", terms ? " Privacy " : " Domestic Sales Tax ");
  const unpaid = shipping.match(/If you do not pay the required brokerage fees, VAT, tariff, duty, taxes, handling fees, customs clearance charges, etc - we cannot issue any refunds\./g);
  if (unpaid?.length !== 1) throw new Error("import-fee refund exception requires review");
  const facts = {import_fee_nonpayment: {
    source: terms ? SOURCES.adafruit.corroboration.url : SOURCES.adafruit.url,
    source_section: terms ? "Shipping" : "International Orders",
    shipment_scope: terms ? "international_DDU_and_USPS_orders" : "international_orders",
    refund_denied_if_required_import_fees_unpaid: true,
    fee_categories: ["brokerage", "VAT", "tariff", "duty", "taxes", "handling", "customs_clearance"],
    legal_enforceability: "not_assessed"}};
  if (terms) {
    if (!shipping.includes("For all international DDU and USPS orders")) throw new Error("import-fee scope requires review");
    const shortage = section(main, "Purchasing a Raspberry Pi and Other Products During the Current Parts Shortage ", " Safety ");
    const matches = [...shortage.matchAll(/Due to stock limitations we may only be able to offer refunds or store credit for Pis that are (defective), (damaged) or (lost in transit)\./g)];
    if (matches.length !== 1) throw new Error("Raspberry Pi refund exception requires review");
    facts.raspberry_pi_stock_limitation = {source: SOURCES.adafruit.corroboration.url,
      source_section: "Purchasing a Raspberry Pi and Other Products During the Current Parts Shortage",
      product: "Raspberry_Pi", refund_or_store_credit_may_be_limited_to: matches[0].slice(1).map(s => s.replace(/ /g, "_")),
      published_qualification: "may_only_be_able_due_to_stock_limitations",
      effective_date: null, historical_or_purchase_applicability: "unknown"};
  }
  return facts;
}

export function parseSparkfun(text) {
  const main = normalizeFactualMain(text, "sparkfun-complete-main-visible-v1");
  const body = factualText(main);
  const deadline = body.match(/All returns must be initiated within (\d+) days of purchase\./);
  const processing = body.match(/Returns may take up to (\d+) weeks to process, not including transit times\./);
  const required = ["Unmodified or unused product in original packaging", "Product damaged in transit", "If the incorrect item was received",
    "All returns must be reviewed and authorized by Support prior to sending any Product(s) back",
    "Returns must be in original packaging and include all parts and accessories",
    "Any applicable restocking fees will be communicated to you via email",
    "Refunds, if applicable, will be applied to original payment method or store credit",
    "SparkFun will cover/refund return shipping charges if the damage is found to be related to a defective unit",
    "SparkFun does not allow returns for damage caused by misuse, modifications, improper installation",
    'Products Listed As: "Ding & Dent", "As Is", "Clearance", or "No Warranty" at time of purchase',
    "Batteries:", "SparkX Products", "DropShip Products:", "Non-Cancelable/Non-Returnable (NCNR) Products:",
    "Products Listed as Not Allowed for Return on Product Page"];
  if (!deadline || !processing || !required.every(s => body.includes(s))) throw new Error("return conditions require review");
  const facts = {return_window_days: Number(deadline[1]), starts_at: "purchase", action: "initiate_return",
    return_categories: ["unmodified_or_unused_in_original_packaging", "damaged_in_transit", "incorrect_item"],
    support_authorization_before_shipping_required: true, original_packaging_parts_accessories_required: true,
    restocking_fee_may_apply: true, fee_communicated_if_return_approved: true,
    refund_methods_if_applicable: ["original_payment_method", "store_credit"],
    processing_weeks_max: Number(processing[1]), processing_excludes_transit: true,
    defective_unit_damage_return_shipping_covered_or_refunded: true,
    prohibited_damage_causes: ["misuse", "modifications", "improper_installation", "normal_wear", "over_voltage", "ESD_damage", "improper_handling"],
    non_returnable_categories: ["all_batteries", "SparkX", "third_party_fulfilled_DropShip", "Ding_and_Dent", "As_Is", "Clearance", "No_Warranty", "NCNR", "product_page_prohibits_return"],
    damaged_or_nonfunctioning_nonreturnable_item_contact_support: true};
  if (!body.includes("wear from normal use, over-voltage, ESD damage, or improper handling") ||
      !body.includes("If a non-returnable item arrives damaged or is not functioning properly")) throw new Error("return exceptions require review");
  return factualPolicy("SparkFun", facts, "Direct SparkFun return-initiation deadline from purchase, subject to excluded categories and Support approval. The Terms of Sale separately describe exchange and warranty shipment-date clocks; no purchase-specific eligibility or legal enforceability is inferred.");
}

export function parseSparkfunTerms(text) {
  const body = factualText(normalizeFactualMain(text, "sparkfun-complete-main-visible-v1"));
  const returns = section(body, "Product Returns, Refunds & Exchanges Returns ", " Limited Warranty ");
  const deadline = returns.match(/^Returns must be initiated within (\d+) days of purchase\./);
  const exchange = returns.match(/Exchanges must be requested within (\d+) days of ship date\./);
  const credit = returns.match(/initiates credits via the original method of payment within (\d+) hours of approval/);
  const card = returns.match(/Refunds via credit card can take up to (\d+) business days to post/);
  const required = ["Only products originally shipped from SparkFun will be considered",
    "unmodified or unused and in original packaging", "product that has been damaged in transit", "if the incorrect product was received",
    "Once the Product has been shipped from SparkFun, those Products cannot be returned",
    "SparkFun does not refund the original shipping and handling", "Customer is responsible for all return freight charges",
    "reserves the right to deny the return or change the refund method to store credit"];
  if (!deadline || !exchange || !credit || !card || !required.every(s => returns.includes(s))) throw new Error("return terms require review");
  return {return_window_days: Number(deadline[1]), starts_at: "purchase", action: "initiate_return",
    originally_shipped_from_sparkfun_required: true, NCNR_nonreturnable_after_shipping: true,
    exchanges: {deadline_days: Number(exchange[1]), starts_at: "shipment", original_packaging_unused_required: true},
    original_shipping_handling_not_refunded: true, customer_pays_return_freight: true,
    credit_initiation_after_approval_hours: Number(credit[1]), card_refund_posting_business_days_max: Number(card[1]),
    older_or_not_original_condition_return_may_be_denied_or_store_credit: true};
}

export function parseSparkfunSupplement(text, terms = false) {
  const body = factualText(normalizeFactualMain(text, "sparkfun-complete-main-visible-v1"));
  if (!terms) {
    const notice = body.match(/If the product\(s\) was purchased over (\d+) days ago or has been (modified), (soldered), (damaged) or the (original state has been altered in any way), SparkFun reserves the right to deny the return\./);
    const required = ["Your return may be denied if it is received in incomplete or damaged condition.",
      "Exchanges cannot be modified to include different or additional Product(s).",
      "SparkFun is not responsible for lost returns sent via non-trackable methods.",
      "SparkFun reserves the right to refuse a return but the rationale behind the refusal will be shared."];
    if (!notice || !required.every(s => body.includes(s))) throw new Error("return discretion and shipping exception require review");
    return {return_guidelines: {source: SOURCES.sparkfun.url,
      return_denial_discretion: {purchase_age_over_days: Number(notice[1]),
        product_conditions: notice.slice(2).map(s => s.replace(/ /g, "_")),
        received_incomplete_or_damaged_may_be_denied: true, refusal_rationale_shared: true},
      exchange_different_or_additional_products_not_allowed: true,
      nontrackable_lost_return_publisher_responsibility: false,
      legal_enforceability: "not_assessed"}};
  }
  const returns = section(body, "Product Returns, Refunds & Exchanges Returns ", " Limited Warranty ");
  const warranty = section(body, " Limited Warranty ", " Limitation of Liability ");
  const deadline = warranty.match(/provided that Product\(s\) must be returned to SparkFun, along with acceptable evidence of purchase, within (\d+) days from ship date, transportation charges prepaid\./);
  const claim = warranty.match(/All warranty claims will be time-barred (\d+) months from the time of delivery of the non-conforming Product\(s\)\./);
  const required = ["Upon receipt and inspection of returned item(s), SparkFun will advise of the refund status.",
    "SparkFun will issue any applicable credit pending manufacturer confirmation of failure.",
    "SparkFun does not accept COD shipments.",
    "Because of the custom nature of NCNR orders, our standard return and cancellation policies do not apply."];
  if (!deadline || !claim || !required.every(s => returns.includes(s)) ||
      !warranty.includes("If SparkFun is found to breach this limited warranty") ||
      !warranty.includes("(at SparkFun’s election) (1) refund of Customer’s purchase price for Product(s), (2) repair of Product(s), or (3) replacement of Product(s)")) throw new Error("warranty return/refund scope requires review");
  return {terms_of_sale: {source: SOURCES.sparkfun.corroboration.url,
    refund_status_after_receipt_and_inspection: true,
    factory_warranty_or_failure_analysis_credit_pending_manufacturer_failure_confirmation: true,
    COD_return_shipments_accepted: false, NCNR_standard_return_and_cancellation_policies_apply: false},
    limited_warranty_return: {source: SOURCES.sparkfun.corroboration.url, source_section: "Limited Warranty",
      applies_if: "publisher_found_in_breach_of_limited_warranty",
      deadline_days: Number(deadline[1]), starts_at: "shipment", action: "return_product",
      acceptable_purchase_evidence_required: true, transportation_prepaid_required: true,
      remedy_selected_by_publisher: ["purchase_price_refund", "repair", "replacement"],
      separate_claim_time_bar: {months: Number(claim[1]), starts_at: "delivery_of_nonconforming_product"},
      is_standard_return_window: false, legal_enforceability: "not_assessed"}};
}

function factualPolicy(retailer, facts, scope) {
  return {return_window_days: facts.return_window_days, policy_facts: facts,
    conditions: Object.entries(facts).filter(([key]) => key !== "return_window_days").map(([key, value]) => JSON.stringify({[key]: value})),
    exceptions: [], summary: retailer + ": " + JSON.stringify(facts), scope};
}

// Current publisher facts only. The order-date clock is not a receipt clock;
// custom-product cancellation refunds do not establish return eligibility.
export function parsePololu(text) {
  if (!text.includes('<h1 id="page_title">Ordering Information</h1>')) throw new Error("wrong Pololu policy document");
  const body = factualText(normalizeFactualMain(text, "pololu-complete-main-visible-v1"));
  const standard = section(body, "Pololu return and cancellation policy for standard products ", " Pololu return and cancellation policy for SMT stencils ");
  const window = standard.match(/accept returns of new, un-opened items in their original packaging within (\d+) days of the (order) date/);
  const fee = standard.match(/return shipping and a \$(\d+) \+ (\d+)% restocking fee\./);
  const required = ["cannot accept returns of partially (or completely) assembled kits and unpackaged items",
    "The initial shipping charge is not refundable.", "obtain a return merchandise authorization (RMA) code",
    "We do not accept returns of batteries and AC adapters, customized products",
    "“Rationed”, “End-of-Life Rationing”, “Clearance”, “Special Order Only”, “Obsolete”, or “Discontinued” at the time of ordering",
    "cancel an order free of charge if we receive your cancellation request before your order is processed"];
  if (!window || !fee || !required.every(s => standard.includes(s))) throw new Error("Pololu standard conditions require review");
  const stencils = section(body, " Pololu return and cancellation policy for SMT stencils ", " Pololu return and cancellation policy for custom laser-cut parts ");
  const laser = body.split(" Pololu return and cancellation policy for custom laser-cut parts ");
  if (laser.length !== 2 || !stencils.includes("we do not accept returned stencils") ||
      !stencils.includes("prior to approving the preview file, we will refund half of the stencil price and the entire shipping charge") ||
      !stencils.includes("after approving the preview file but before the stencil ships, we will refund only the shipping charge")) throw new Error("stencil exclusions require review");
  const laserBefore = laser[1].match(/not begun processing your laser cutting job, we will refund all of the shipping charge and (\d+)% of all other charges\./);
  const laserProcessing = laser[1].match(/begun processing your laser cutting job but we have not started cutting, we will refund all of the shipping charge and (\d+)% of all other charges/);
  if (!laserBefore || !laserProcessing || !laser[1].includes("we do not accept returned laser-cut parts") ||
      !laser[1].includes("Special-ordered material charges are not refundable") ||
      !laser[1].includes("If we have started cutting your order, we will refund only the shipping cost")) throw new Error("laser-cut exclusions require review");
  const facts = {return_window_days: Number(window[1]), starts_at: window[2] + "_date",
    policy_scope: "standard_products_ordered_from_Pololu",
    return_requirements: ["new", "unopened", "original_packaging"],
    assembled_kits_or_unpackaged_items_returnable: false,
    RMA_required: true, contact_url: "https://www.pololu.com/contact",
    customer_pays_return_shipping: true,
    restocking_fee: {fixed_usd: Number(fee[1]), percent: Number(fee[2])},
    original_shipping_refundable: false,
    non_returnable_categories: ["batteries", "AC_adapters", "customized_products"],
    non_returnable_product_status_at_order: ["Rationed", "End-of-Life Rationing", "Clearance", "Special Order Only", "Obsolete", "Discontinued"],
    standard_order_cancellation_free_if_received_before_order_processed: true,
    custom_products: {SMT_stencils_returnable: false, laser_cut_parts_returnable: false,
      stencil_cancellation: {before_preview_approval: {stencil_price_refund_percent: 50, shipping_refund: "full"},
        after_preview_approval_before_shipping: {refund: "shipping_only"}},
      laser_cancellation: {before_processing: {other_charges_refund_percent: Number(laserBefore[1]), shipping_refund: "full"},
        processing_started_before_cutting: {other_charges_refund_percent: Number(laserProcessing[1]), shipping_refund: "full", special_order_material_charges_refundable: false},
        cutting_started: {refund: "shipping_only"}}}};
  const parsed = factualPolicy("Pololu", facts, "Published direct Pololu standard-product policy only: order-date window, not delivery. New unopened original-packaging items only; assembled/unpackaged goods, specified categories and at-order statuses are excluded. Custom SMT-stencil and laser-cut cancellation refunds are separate, not return windows. Product-specific, historical, jurisdiction and purchase eligibility remain unknown. Mechanically extracted factual schema only; no publisher prose.");
  parsed.exceptions = [JSON.stringify({non_returnable_categories: facts.non_returnable_categories,
    non_returnable_product_status_at_order: facts.non_returnable_product_status_at_order,
    assembled_kits_or_unpackaged_items_returnable: false, custom_products: facts.custom_products})];
  return parsed;
}

export function parsePololuContact(text) {
  if (!text.includes('<h1 id="page_title">Contact Pololu</h1>')) throw new Error("wrong Pololu contact document");
  const body = factualText(normalizeFactualMain(text, "pololu-complete-main-visible-v1"));
  const email = body.match(/Technical support and customer service[^.]*?(support@pololu\.com)/);
  if (!email || !body.includes("Pololu Corporation") || !text.includes('href="/support"')) throw new Error("Pololu contact identity requires review");
  return {publisher: "Pololu_Corporation", customer_service_email: email[1],
    customer_service_contact_url: "https://www.pololu.com/contact", numeric_window_independently_stated: false};
}

// Only facts from the publisher's distinct money-back section, not the
// fourteen-day replacement warranty or damage-reporting clocks. Source prose
// is retained in the audit evidence, not redistributed in the response.
export function parseSystem76(text) {
  const body = factualText(normalizeFactualMain(text, "system76-complete-main-visible-v1"));
  const marker = "30-Day Limited Money Back Guarantee ";
  const blocks = body.split(marker);
  if (blocks.length !== 2 || !body.includes("Return Policy for the United States")) throw new Error("money-back policy scope requires review");
  const returns = blocks[1].split(" Close ")[0];
  const deadline = returns.match(/you may return it within (\d+) days of shipment for a (\d+)% refund\./);
  const rma = returns.match(/You must ship the merchandise within five \((\d+)\) days of receiving your RMA number\./);
  const required = [
    "System76 hardware, accessories, peripherals and unopened software still in its/their original sealed packaging.",
    "Some specialized hardware is excluded and marked accordingly.",
    "Original shipping and handling fees are not refundable.",
    "A replacement fee will be assessed if scratches or damage are present on laptop or desktop.",
    "To return merchandise, you must obtain a Return Materials Authorization number.",
    "in its/their original packaging, in as-new condition along with any media, documentation, and all other items that were included in the original shipment.",
    "Return shipping and any applicable charges are the responsibility of the customer.",
    "You must also insure the return shipment or accept the risk of loss or damage during shipment."
  ];
  const support = text.match(/<a href="(\/contact\/support)"[^>]*title="System76 Support Ticket Submission"/g);
  if (!deadline || !rma || !required.every(s => returns.includes(s)) || support?.length !== 1) throw new Error("money-back conditions require review");
  const facts = {return_window_days: Number(deadline[1]), starts_at: "shipment",
    policy_scope: "published_United_States_money_back_guarantee",
    covered_categories: ["System76_hardware", "accessories", "peripherals", "unopened_software_in_original_sealed_packaging"],
    marked_specialized_hardware_excluded: true, product_refund_percent: Number(deadline[2]),
    original_shipping_handling_refundable: false,
    scratched_or_damaged_laptop_desktop_replacement_fee_assessed: true,
    RMA_required: true, support_ticket_url: "https://system76.com/contact/support",
    ship_after_RMA_days: Number(rma[1]), return_original_packaging_required: true,
    as_new_condition_required: true, all_original_media_documentation_items_required: true,
    customer_pays_return_shipping_and_applicable_charges: true,
    return_shipment_insurance_or_customer_accepts_loss_damage_risk_required: true};
  return factualPolicy("System76", facts, "Published United States money-back policy only. The 30-day return clock starts at shipment; the five-day post-RMA shipment clock is separate. Specialized marked hardware is excluded and software must be unopened in its original sealed packaging. International, historical, purchase-specific and statutory applicability remain unknown; warranty and damage-reporting clocks do not replace this return window. Factual fields only, not publisher prose.");
}

export function parseSystem76Terms(text) {
  const body = factualText(normalizeFactualMain(text, "system76-complete-main-visible-v1"));
  const returns = section(body, "Return Policy. ", " Privacy ");
  const required = ["System76 branded products purchased directly from System 76",
    "https://system76.com/warranty", "must contact us directly before you attempt to return the product",
    "must return the product to us in its original or equivalent packaging",
    "are responsible for risk of loss and shipping and handling fees for returning or exchanging product",
    "Additional fees may apply."];
  if (!required.every(s => returns.includes(s)) || !text.includes('href="https://system76.com/warranty"')) throw new Error("direct-store return reference requires review");
  return {direct_System76_branded_purchase_scope: true,
    policy_reference: "https://system76.com/warranty", prior_contact_required: true,
    original_or_equivalent_packaging_required: true,
    customer_bears_return_exchange_loss_risk_and_shipping_handling: true,
    additional_fees_may_apply: true, numeric_window_independently_stated: false};
}

// MediaWiki embeds request IDs/timings in scripts/comments. Pin all visible text,
// including the full policy and licence footer, rather than those transport values.
export function normalizeOlimexMirror(text) {
  return text.replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

// Purism's source and rendered page include site navigation. Pin the entire
// policy article (including warranties, exclusions and the reuse notice), while
// excluding only the toctree/menu rather than disabling checks on policy edits.
export function normalizePurismSource(text) {
  const menus = [...text.matchAll(/\n\.\. toctree::\n(?:[ \t]+[^\n]*\n|\n)+/g)];
  if (menus.length !== 1 || !menus[0][0].includes("   :hidden:")) throw new Error("policy navigation boundary requires review");
  return text.replace(menus[0][0], "\n");
}

export function normalizePurismRendered(text) {
  const articles = [...text.matchAll(/<article role="main">([\s\S]*?)<\/article>/g)];
  if (articles.length !== 1 || !articles[0][1].includes('<section id="returns">') ||
      !articles[0][1].includes('<section id="about-this-website">')) throw new Error("policy article boundary requires review");
  return articles[0][1];
}

export function normalizePurismCategoryRendered(text) {
  const articles = [...text.matchAll(/<article role="main">([\s\S]*?)<\/article>/g)];
  if (articles.length !== 1 || !/<section id="(?:librem-awesim|librem-5-awesim-bundle|crowdfunding|damaged-or-missing-goods)">/.test(articles[0][1])) throw new Error("category article boundary requires review");
  return articles[0][1];
}

function normalizedDocument(source, text) {
  if (source.normalization === "framework-index-entry-local-review-v1") {
    const target = "](" + source.subjectUrl + ")";
    const exact = text.split(/\r?\n/).filter(line => line.includes(target));
    if (exact.length !== 1 || !exact[0].startsWith("- [") || exact[0].split(target).length !== 2)
      throw new Error("source changed; review needed");
    return exact[0];
  }
  if (source.normalization === "pololu-complete-main-visible-v1") return normalizeFactualMain(text, source.normalization);
  if (["adafruit-complete-main-visible-v1", "sparkfun-complete-main-visible-v1", "system76-complete-main-visible-v1"].includes(source.normalization)) return normalizeFactualMain(text, source.normalization);
  if (source.normalization === "purism-rst-without-toctree-v1") return normalizePurismSource(text);
  if (source.normalization === "purism-main-article-v1") return normalizePurismRendered(text);
  if (source.normalization === "purism-category-main-article-v1") return normalizePurismCategoryRendered(text);
  if (source.normalization) throw new Error("unknown policy normalization");
  return normalizeOlimexMirror(text);
}

async function sha256(bytes) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(n => n.toString(16).padStart(2, "0")).join("");
}

async function checkedResponse(source, response) {
  if (!response.ok) throw new Error(`source_http_${response.status}`);
  const maxBytes = source.maxBytes || MAX_BYTES;
  if (!response.body || Number(response.headers.get("content-length")) > maxBytes) throw new Error("source_unavailable_or_too_large");
  const reader = response.body.getReader(), chunks = [];
  let length = 0;
  while (true) {
    const {done, value} = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > maxBytes) { await reader.cancel(); throw new Error("source too large"); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  const hash = await sha256(bytes);
  const text = new TextDecoder("utf-8", {fatal: true}).decode(bytes);
  if (source.semanticSha256) {
    const semanticHash = await sha256(new TextEncoder().encode(normalizedDocument(source, text)));
    if (semanticHash !== source.semanticSha256) throw new Error("source changed; review needed");
    return {text, hash, semanticHash, bytes};
  }
  if (hash !== source.sha256) throw new Error("source changed; review needed");
  return {text, hash, bytes};
}

// SparkFun publishes Crawl-delay: 10. Serialize origin request starts per host
// and fetch implementation in this isolate. Cache hits do not contact the host.
const originSlots = new WeakMap();
async function respectCrawlDelay(source, fetcher, signal) {
  signal.throwIfAborted();
  let slots = originSlots.get(fetcher);
  if (!slots) { slots = new Map(); originSlots.set(fetcher, slots); }
  const host = new URL(source.url).hostname;
  const at = Math.max(Date.now(), slots.get(host) || 0);
  slots.set(host, at + source.crawlDelayMs);
  const wait = at - Date.now();
  if (wait > 0) await new Promise((resolve, reject) => {
    const aborted = () => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => { signal.removeEventListener("abort", aborted); resolve(); }, wait);
    signal.addEventListener("abort", aborted, {once: true});
    if (signal.aborted) { signal.removeEventListener("abort", aborted); aborted(); }
  });
  signal.throwIfAborted();
}

async function readBytes(source, fetcher, signal, persistentCache) {
  // Cache only reviewed raw source bytes, never a generated or caller-supplied
  // answer. Bind the key to source identity, pin and normalization version.
  let cacheKey;
  if (persistentCache) {
    const identity = JSON.stringify(["origin-metadata-v2", "policy-normalization-v2", source.url,
      source.normalization || "visible-text-v1", source.semanticSha256 || source.sha256]);
    cacheKey = new Request("https://telegraph-trip.margyn.workers.dev/.well-known/policy-source/v2/" +
      await sha256(new TextEncoder().encode(identity)));
    try {
      const hit = await persistentCache.match(cacheKey);
      const fetchedAt = hit?.headers.get("x-policy-fetched-at");
      const age = Date.now() - Date.parse(fetchedAt);
      if (hit && age >= 0 && age < TTL_MS && hit.headers.get("x-policy-source") === source.url) {
        // Cache storage can supply Last-Modified when the origin supplied none.
        // Preserve the origin value (including null) separately and explicitly.
        const originModified = JSON.parse(hit.headers.get("x-policy-origin-last-modified"));
        if (!hit.headers.has("x-policy-origin-last-modified") ||
            !(originModified === null || typeof originModified === "string")) throw new Error("cache metadata missing");
        // Re-run the complete byte/visible-text check on every cache read.
        const checked = await checkedResponse(source, hit);
        return {...checked, dates: {fetched_at: fetchedAt,
          http_last_modified: originModified}};
      }
    } catch { /* Missing, corrupt or unavailable cache: verify the origin. */ }
  }
  // Workers supports manual/follow, not redirect:error. Refuse 3xx explicitly.
  if (source.crawlDelayMs) await respectCrawlDelay(source, fetcher, signal);
  const response = await fetcher(source.url, {redirect: "manual", signal,
    headers: {"User-Agent": "zkasuran-telegraph-s2-policy/13.0 (cached sequential primary-source verification)"}});
  const checked = await checkedResponse(source, response);
  // Keep the original fetch time when a source is reused. It is evidence age,
  // never a policy effective date or a purchase-date applicability claim.
  const dates = {fetched_at: new Date().toISOString(),
    http_last_modified: response.headers.get("last-modified") || null};
  if (cacheKey) {
    try {
      const headers = {"content-type": "text/plain; charset=utf-8",
        "cache-control": "public, max-age=" + TTL_MS / 1000,
        "x-policy-fetched-at": dates.fetched_at, "x-policy-source": source.url,
        "x-policy-origin-last-modified": JSON.stringify(dates.http_last_modified)};
      if (dates.http_last_modified) headers["last-modified"] = dates.http_last_modified;
      await persistentCache.put(cacheKey, new Response(checked.bytes, {headers}));
    } catch { /* The freshly verified origin remains usable if caching fails. */ }
  }
  return {...checked, dates};
}

async function read(source, fetcher, persistentCache) {
  // The single deadline includes both sequential fetches and streamed bodies.
  const signal = AbortSignal.timeout(source.deadlineMs || 8000);
  const {text, hash, dates} = await readBytes(source, fetcher, signal, persistentCache);
  const parsers = {Purism: parsePurism, Arduino: parseArduino, OLIMEX: parseOlimex, Framework: parseFramework,
    Adafruit: parseAdafruit, SparkFun: parseSparkfun, System76: parseSystem76, Pololu: parsePololu};
  const parsed = parsers[source.retailer](text);
  if (!Number.isInteger(parsed.return_window_days) || parsed.return_window_days < 0 || parsed.return_window_days > 3650) throw new Error("deadline outside canonical range");
  const mirror = await readBytes(source.corroboration, fetcher, signal, persistentCache);
  const categoryChecks = [];
  if (source.retailer === "Arduino") {
    const mirrored = parseArduino(mirror.text);
    if (mirrored.return_window_days !== parsed.return_window_days || JSON.stringify(mirrored.conditions) !== JSON.stringify(parsed.conditions)) throw new Error("source changed; review needed");
    for (const category of source.categories) {
      const primary = await readBytes(category, fetcher, signal, persistentCache);
      const revision = await readBytes(category.corroboration, fetcher, signal, persistentCache);
      const facts = parseArduinoCategory(primary.text);
      if (JSON.stringify(facts) !== JSON.stringify(parseArduinoCategory(revision.text))) throw new Error("source changed; review needed");
      categoryChecks.push({facts: {...facts, sources: [category.url, category.corroboration.url]},
        primary: {url: category.url, sha256: primary.hash, dates: primary.dates},
        revision: {url: category.corroboration.url, sha256: revision.hash, dates: revision.dates}});
    }
    parsed.category_policy_statements = categoryChecks.map(row => row.facts);
    const conditions = parsed.category_policy_statements.map(facts =>
      facts.category + " (official repository statement): " + facts.published_statement);
    parsed.conditions.push(...conditions);
    parsed.exceptions.push(...conditions);
    parsed.summary += " " + conditions.join(" ");
    parsed.scope += " Category statements from the official repository are separately retained, including a purchase-based bundle window. Live rendered category articles and statutory or purchase-specific applicability are unverified; no jurisdiction or effective date is inferred.";
   } else if (source.retailer === "Purism") {
     const rendered = mirror.text.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ");
     if (!rendered.includes(`All RMAs must be requested within ${parsed.return_window_days} calendar days from initial date of delivery.`)) throw new Error("source changed; review needed");
      completePurismInstructions(parsed, mirror.text);
      if (!parsed.cancellation_conditions.every(c => rendered.includes(c))) throw new Error("source changed; review needed");
      const warranty = parsed.policy_supplements.warranty_policy;
      const compact = s => s.replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"')
        .replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, "");
      const visible = compact(rendered);
      if (![...warranty.product_periods.map(p => p.statement), ...warranty.exclusions,
          ...warranty.claim_denial_clauses.flatMap(c => [c.parent_statement, c.statement])]
          .every(statement => visible.includes(compact(statement)))) throw new Error("source changed; review needed");
     for (const category of source.categories) {
       const primary = await readBytes(category, fetcher, signal, persistentCache);
       const rendered = await readBytes(category.corroboration, fetcher, signal, persistentCache);
       const facts = parsePurismCategory(primary.text, category.kind);
       const visible = normalizePurismCategoryRendered(rendered.text)
         .replace(/<a class="headerlink"[^>]*>[\s\S]*?<\/a>/g, "")
         .replace(/<[^>]+>/g, " ").replace(/&#39;|&#x27;/g, "'")
         .replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, " ");
       // Sphinx applies smart quotes and inline-element spacing. Normalize only
       // these rendering differences for agreement; retain source prose intact.
       const compact = s => s.replace(/\s+/g, "");
        if (!facts.clauses.every(c => compact(visible).includes(compact(c.statement)) &&
            (!c.parent_statement || compact(visible).includes(compact(c.parent_statement))))) throw new Error("source changed; review needed");
       categoryChecks.push({facts: {...facts, sources: [category.url, category.corroboration.url]},
         primary: {url: category.url, sha256: primary.hash, dates: primary.dates},
         revision: {url: category.corroboration.url, sha256: rendered.hash, semanticHash: rendered.semanticHash, dates: rendered.dates}});
     }
     parsed.category_policy_statements = categoryChecks.map(row => row.facts);
      const conditions = parsed.category_policy_statements.flatMap(facts => facts.clauses.map(c => facts.category + " (" + c.section + "): " +
        (c.parent_statement ? c.parent_statement + " " : "") + c.statement));
     parsed.conditions.push(...conditions);
     parsed.exceptions.push(...parsed.category_policy_statements.flatMap(facts => facts.clauses
        .filter(c => facts.date_basis === "delivery_damage_claim_deadline" || ["cancellation", "refund", "failure_to_materialize", "early_cancellation", "refunds_and_rmas", "service_adjustments"].includes(c.section))
        .map(c => facts.category + " (" + c.section + "): " + (c.parent_statement ? c.parent_statement + " " : "") + c.statement)));
     parsed.summary += " " + parsed.category_policy_statements.map(facts => {
        const clause = facts.clauses.find(c => c.statement.startsWith(facts.date_basis === "delivery_damage_claim_deadline" ? "4.1. " : facts.date_basis === "campaign_end_and_payment_settlement" ? "5.5." : facts.category.startsWith("Librem 5") ? "3.1 " : "3.2 "));
       if (!clause) throw new Error("category summary clause missing");
       return facts.category + ": " + clause.statement;
     }).join(" ");
      parsed.scope += " Linked crowdfunding, AweSIM-service, Librem 5 + AweSIM bundle and damaged/missing-goods statements are separately preserved. Their campaign/settlement, billing/renewal and damage-claim clocks, and order cancellation deadlines, are not the hardware delivery-based RMA window; historical purchases and jurisdiction-specific statutory rights remain unassessed. Liability/denial statements are the publisher's claims, not an independent legal enforceability determination.";
   } else if (source.retailer === "Pololu") {
     const facts = parsePololuContact(mirror.text);
     parsed.corroborating_policy_facts = facts;
     parsed.conditions.push(JSON.stringify({contact_document_facts: facts}));
     parsed.summary = source.retailer + ": " + JSON.stringify({source: source.page,
       ...parsed.policy_facts, contact_document_facts: facts, purchase_eligibility: "unknown"});
   } else if (source.retailer === "System76") {
     const facts = parseSystem76Terms(mirror.text);
     parsed.corroborating_policy_facts = facts;
     parsed.conditions.push(JSON.stringify({terms_of_sale_facts: facts}));
     parsed.summary = source.retailer + ": " + JSON.stringify({
       source: source.url, ...parsed.policy_facts, terms_of_sale_facts: facts,
       purchase_eligibility: "unknown", international_applicability: "unknown"});
   } else if (source.retailer === "Framework") {
    const line = mirror.text.split("\n").find(s => s.startsWith("- [What is the Framework Return Policy?](" + source.url + ")"));
    if (!line?.includes(`You'll have ${parsed.return_window_days} days from the date the Product was delivered to you unless otherwise specified in the product listing.`)) throw new Error("source changed; review needed");
  } else if (source.retailer === "Adafruit" || source.retailer === "SparkFun") {
    const facts = source.retailer === "Adafruit" ? parseAdafruitTerms(mirror.text) : parseSparkfunTerms(mirror.text);
    if (facts.return_window_days !== parsed.return_window_days || facts.starts_at !== parsed.policy_facts.starts_at) throw new Error("source changed; review needed");
    parsed.corroborating_policy_facts = facts;
    parsed.conditions.push(JSON.stringify({terms_of_service_facts: facts}));
    const supplementParser = source.retailer === "Adafruit" ? parseAdafruitSupplement : parseSparkfunSupplement;
    const primarySupplement = supplementParser(text), termsSupplement = supplementParser(mirror.text, true);
    parsed.policy_supplements = {...primarySupplement, ...termsSupplement};
    if (source.retailer === "Adafruit") {
      // Both pages publish the fee-nonpayment exception, with distinct shipping
      // scope. Never overwrite the international overview with the DDU/USPS one.
      parsed.policy_supplements = {shipping_policy: primarySupplement, terms_of_service: termsSupplement};
    }
    parsed.exceptions.push(JSON.stringify({policy_supplements: parsed.policy_supplements}));
    if (source.retailer === "Adafruit") {
      parsed.source_conflicts = [{field: "international.return_window_days",
        observed_values: [parsed.policy_facts.international, facts.international], resolution: "unresolved"}];
      parsed.conditions.push(JSON.stringify({source_conflicts: parsed.source_conflicts}));
    }
    parsed.summary = source.retailer + ": " + JSON.stringify({return_window_days: parsed.return_window_days,
      starts_at: parsed.policy_facts.starts_at, source: source.page,
      ...(parsed.source_conflicts ? {source_conflicts: parsed.source_conflicts} : {}),
      policy_facts: parsed.policy_facts, terms_of_service_facts: facts});
  } else {
    const rendered = mirror.text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    if (!rendered.includes(`Returns for any unaffected development board, programmer, tools, and cables permitted within ${parsed.return_window_days} days from the date of receipt of merchandise.`) || !rendered.includes("Content is available under") || !rendered.includes("GNU Free Documentation License 1.3 or later")) throw new Error("source changed; review needed");
     if (!parsed.refund_instructions.every(clause => rendered.includes(clause))) throw new Error("source changed; review needed");
     if (!parsed.import_return_conditions.every(clause => rendered.includes(clause))) throw new Error("source changed; review needed");
     if (![...parsed.replacement_conditions, ...parsed.shipment_damage_conditions, ...parsed.incorrect_address_return_conditions].every(clause => rendered.includes(clause))) throw new Error("source changed; review needed");
  }
  // Put identity, the source-derived deadline and its verification limits before
  // long condition/licence text. Preserve every value and all required notices;
  // a bounded reader should encounter the core claim and citations first.
  const answer = {retailer: source.retailer,
    return_window_days: parsed.return_window_days, verified: true,
    verification_scope: "policy_documents_only",
    eligibility_status: "unknown", applicable_purchase_window_days: null,
    sources: [source.url, source.page],
    ...(source.retailer === "OLIMEX" ? {policy_facts: parsed.policy_facts} : {}),
    summary: parsed.summary, ...parsed,
    policy_dates: {primary: dates, corroboration: mirror.dates,
      article_updated_at: parsed.source_updated_at || null, effective_date: null,
      date_scope: "Fetch time, HTTP modification and article update are not purchase-date applicability or an effective-date claim."},
    source_sha256: hash,
    attribution: `${source.retailer}, official return policy. Extracted and reformatted; no policy facts added. No endorsement implied.`,
    license: "CC BY-SA 4.0", license_url: "https://creativecommons.org/licenses/by-sa/4.0/",
    verification_basis: source.retailer === "Purism"
      ? "Fetched two official documents. Complete policy source excluding only site-navigation toctree and complete rendered main article including policy and licence content hash-checked. Both agree; same publisher, not independent numeric corroboration."
      : source.retailer === "OLIMEX"
      ? "Fetched two official documents. Primary raw text byte-checked; rendered visible text and licence content hash-checked excluding dynamic scripts/comments. Same publisher, not independent numeric corroboration."
      : "Fetched and byte-checked two official documents; both agree. Same publisher, not independent numeric corroboration.",
    source_checks: [
      {url: source.url, sha256: hash,
        ...(source.semanticSha256 ? {policy_content_sha256: source.semanticSha256, normalization: source.normalization} : {}),
        role: "current_primary"},
      {url: source.corroboration.url, sha256: mirror.hash,
        ...(mirror.semanticHash ? source.corroboration.normalization
          ? {policy_content_sha256: mirror.semanticHash, normalization: source.corroboration.normalization}
          : {visible_text_sha256: mirror.semanticHash} : {}),
        role: source.retailer === "Arduino" ? "reviewed_revision_same_publisher" : "rendered_same_publisher"}
    ],
    checked_at: new Date().toISOString()};
  if (source.retailer === "OLIMEX") {
    answer.license = "GNU FDL 1.3 or later";
    answer.license_url = "https://www.gnu.org/licenses/fdl-1.3.html";
    answer.license_text = GFDL;
    answer.original_document = {title: "GTC — GENERAL TERMS AND CONDITIONS", authors: ["Olimex", "PeteW", "LubOlimex"],
      source_url: source.url, history_url: "https://www.olimex.com/wiki/index.php?title=GTC&action=history", text};
    answer.adaptation = {title: "OLIMEX Returns — structured source excerpt", authors: ["zkasuran"], publisher: "zkasuran", year: 2026,
      copyright_notice: "Original GTC: OLIMEX wiki contributors. Structured extraction: Copyright 2026 zkasuran.",
      license_notice: "Permission is granted to copy, distribute and/or modify this document under the terms of the GNU Free Documentation License, Version 1.3 or any later version published by the Free Software Foundation; with no Invariant Sections, no Front-Cover Texts, and no Back-Cover Texts. A copy of the license is included in license_text.",
      history: [{title: "GTC — GENERAL TERMS AND CONDITIONS", authors: ["Olimex", "PeteW", "LubOlimex"], publisher: "OLIMEX wiki", url: answer.original_document.history_url},
         {title: "OLIMEX Returns — structured source excerpt", year: 2026, authors: ["zkasuran"], publisher: "zkasuran", modifications: "Extracted Returns section, the Payments refund-method paragraph, the Imports and duties conditional return paragraphs, the Warranty replacement conditions, the Broken Items during shipment insured-claim requirements and the complete Incorrect addresses failed-delivery return conditions; removed wiki emphasis/line-break markup and parsed the explicit receipt-based unaffected-product deadline and separate replacement deadline without inferring its date basis; added mechanically extracted facts for the unaffected definition, used-goods and antistatic exclusions and separately scoped failed-delivery outcomes; structured facts precede the unchanged registered summary while every extracted full clause remains in conditions; original text included unmodified."}]};
  }
  if (source.retailer === "Framework") {
    answer.license = "Unprotected factual fields only; no source-text licence asserted";
    answer.license_url = "https://www.copyright.gov/title17/92chap1.html#102";
    answer.attribution = "Framework, official Help Center. Mechanically extracted factual schema values; source prose is not redistributed. No endorsement implied.";
    answer.verification_basis = "Checked the complete official Markdown policy and the unique reviewed entry in its official machine-readable index. Both agree on the delivery-based deadline and product-listing override; other factual conditions are primary-only. Same publisher, not independent corroboration.";
    answer.source_checks[1].role = "official_index_deadline_only_same_publisher";
  }
  if (source.retailer === "System76") {
    answer.sources = [source.url, source.corroboration.url];
    answer.license = "Unprotected factual fields only; no source-text licence asserted";
    answer.license_url = "https://www.copyright.gov/title17/92chap1.html#102";
    answer.attribution = "System76, official Warranty and Returns and Terms of Sale. Mechanically extracted factual schema values only; no publisher prose or endorsement.";
    answer.verification_scope = "published_US_policy_facts_only_not_purchase_eligibility";
    answer.verification_basis = "Fetched two official documents; complete main visible policy and sale terms hash-checked. The numeric shipment-based window is primary-only. The sale terms link that policy and agree on direct branded-purchase scope, prior contact, packaging and customer freight/risk. Same publisher, not independent numeric corroboration. United States policy only; international, purchase-specific, historical and legal applicability remain unknown.";
    answer.source_checks[1].role = "terms_reference_and_return_conditions_only_same_publisher";
  }
  if (source.retailer === "Pololu") {
    answer.sources = [source.url, source.corroboration.url];
    answer.license = "Unprotected factual fields only; no source-text licence asserted";
    answer.license_url = "https://www.copyright.gov/title17/92chap1.html#102";
    answer.attribution = "Pololu Corporation, official Ordering Information and Contact pages. Mechanically extracted factual schema values only; no publisher prose or endorsement.";
    answer.verification_scope = "published_standard_product_policy_facts_only_not_purchase_eligibility";
    answer.verification_basis = "Fetched two official documents and hash-checked their complete content sections. The order-date numeric window and all return/cancellation rules are primary-only. The separate contact page establishes publisher/customer-service identity, not numerical corroboration. Same publisher; independent current-number corroboration, purchase eligibility, historical and legal applicability remain unestablished.";
    answer.source_checks[1].role = "contact_identity_only_same_publisher_not_numeric_corroboration";
  }
  if (source.retailer === "Adafruit" || source.retailer === "SparkFun") {
    answer.sources = [source.url, source.corroboration.url];
    answer.license = "Unprotected factual fields only; no source-text licence asserted";
    answer.license_url = "https://www.copyright.gov/title17/92chap1.html#102";
    answer.attribution = source.retailer + ", official policy and Terms of Sale. Mechanically extracted factual schema values only; no publisher prose or endorsement.";
    answer.verification_scope = source.retailer === "Adafruit" ? "common_domestic_policy_fact_only" : "policy_documents_only";
    answer.verification_basis = "Fetched two official documents; complete main visible text hash-checked. Both agree on the standard window and its date basis; additional fields are source-specific. Same publisher, not independent corroboration. " +
      (source.retailer === "Adafruit" ? "International deadlines conflict and remain unresolved. Refund-credit statements have different scopes and are retained separately; no additional contradiction is inferred." : "Return, exchange and warranty clocks remain separate; Support approval and excluded categories apply.");
    answer.source_checks[1].role = "terms_of_sale_same_publisher";
  }
  if (source.retailer === "Arduino") {
    for (const check of categoryChecks) {
      answer.sources.push(check.primary.url, check.revision.url);
      answer.source_checks.push({url: check.primary.url, sha256: check.primary.sha256, role: "current_repository_category"},
        {url: check.revision.url, sha256: check.revision.sha256, role: "reviewed_repository_category_revision_same_publisher"});
    }
    answer.policy_dates.categories = categoryChecks.map(check => ({article_id: check.facts.article_id,
      primary: check.primary.dates, corroboration: check.revision.dates, effective_date: null}));
    answer.verification_basis = "Fetched and byte-checked the official repository overview, both category articles and their reviewed revisions. Category statements are preserved separately from the receipt-based overview deadline. All documents are from the same publisher, not independent corroboration. Rendered category pages and purchase/jurisdiction/historical applicability remain unverified.";
  }
  if (source.retailer === "Purism") {
    for (const check of categoryChecks) {
      answer.sources.push(check.primary.url, check.revision.url);
      answer.source_checks.push({url: check.primary.url, sha256: check.primary.sha256, role: "current_category_policy"},
        {url: check.revision.url, sha256: check.revision.sha256, policy_content_sha256: check.revision.semanticHash,
          normalization: "purism-category-main-article-v1", role: "rendered_category_same_publisher"});
    }
    answer.policy_dates.categories = categoryChecks.map(check => ({category: check.facts.category,
      primary: check.primary.dates, corroboration: check.revision.dates, effective_date: null}));
     answer.verification_basis += " All four linked category documents are current-byte checked and their complete rendered main articles hash-checked; each extracted clause agrees. Main-document cancellation clauses also agree with their rendering. Campaign-end/settlement, subscription/billing, cancellation and delivery-damage clocks remain separate. No campaign end, settlement timestamp, historical effective date, legal enforceability or statutory eligibility is inferred.";
  }
  // Registered output mappings expose only the five canonical fields. Keep the
  // existing document scope, licensed instructions and verification limits in
  // that projection too; callers must not lose them when extra fields vanish.
  // Reuse reviewed strings verbatim, retain every original condition in order,
  // and avoid repeating instruction clauses already present as conditions.
   answer.conditions = [...new Set([answer.scope, ...answer.conditions,
     ...(answer.return_instructions || []), answer.verification_basis])];
   // Canonical output mappings omit all extra top-level fields. Keep the
   // existing reuse records in that projection, including the complete GFDL
   // copy/original/history rather than replacing a required copy with a URL.
   // This is source attribution, not an additional return-eligibility rule.
     if (!["Framework", "Adafruit", "SparkFun", "System76", "Pololu"].includes(source.retailer)) {
     const source_reuse = {attribution: answer.attribution,
       license: answer.license, license_url: answer.license_url};
     if (source.retailer === "OLIMEX") Object.assign(source_reuse, {
       license_text: answer.license_text, original_document: answer.original_document,
       adaptation: answer.adaptation});
     answer.conditions.push(JSON.stringify({source_reuse}));
   }
    // Append separately scoped additions after existing canonical clauses and
    // their verification limits. Preserve the previous standard-policy view;
    // never let import/warranty statements replace its window or exceptions.
    if (answer.policy_supplements) answer.conditions.push(JSON.stringify({policy_supplements: answer.policy_supplements}));
    return answer;
}

function json(value, status) {
  return new Response(JSON.stringify(value), {status, headers: {"content-type": "application/json; charset=utf-8",
    "cache-control": "no-store", "access-control-allow-origin": "*"}});
}

// Canonical retailer and registered lookup aliases may arrive together. Every
// value must independently identify the same reviewed source; extra context,
// duplicate fields and conflicting identifiers never enter the lookup path.
export function policyLookupSubject(url) {
  const params = [...url.searchParams];
  if (!params.length || !params.some(([name]) => ["question", "query", "text"].includes(name)) ||
      params.some(([name, value]) => !["retailer", "question", "query", "text"].includes(name) ||
        !value.trim() || url.searchParams.getAll(name).length !== 1)) return null;
  let matchedKey = null, matchedRetailer = null, matchedReference = null, bareRetailer = null;
  for (const [name, value] of params) {
    const subject = value.trim();
    let retailer = subject;
    if (name !== "retailer" && !retailerKey(retailer)) {
      const possessive = subject.match(/^what is (.+?)(?:'s|’s) (?:return(?: and refund)? policy|return window)\??$/i);
      const forRetailer = subject.match(/^what is the (?:return(?: and refund)? policy|return window) for (.+?)\??$/i);
      const duration = subject.match(/^how many days does ([\p{L}\p{N}][\p{L}\p{N} .+&'-]{0,127}?) allow for returns\??$/iu);
      retailer = possessive?.[1] || forRetailer?.[1] || duration?.[1] || "";
    }
    const key = retailerKey(retailer);
    if (!Object.hasOwn(SOURCES, key) ||
        (matchedKey && key !== matchedKey)) return null;
    const reference = policyReference(retailer, SOURCES[key]);
    if (!reference || reference.kind === "unreviewed_reference") return null;
    // A bare retailer field selects the merchant only, not a policy document.
    const nameOnly = normalizedName(retailer);
    if (name === "retailer" && reference.kind === "overview" && (nameOnly === key || NAMES.get(nameOnly) === key)) {
      matchedKey = key;
      bareRetailer = retailer;
      continue;
    }
    // Two aliases for one merchant may ask about different policies. Compare
    // document scope, not just merchant identity, so parameter order cannot
    // substitute a hardware window for service/exam/campaign statements.
    const identity = reference.kind + (reference.kind === "category" ? ":" + reference.index : "");
    if (matchedReference && matchedReference !== identity) return null;
    matchedReference = identity;
    matchedKey = key;
    if (!matchedRetailer || name === "retailer") matchedRetailer = retailer;
  }
  return matchedRetailer || bareRetailer;
}

// The registered policy alias previously fell through to a legacy reader that
// ignores it. Only exact, reviewed complete documents/Returns excerpts qualify
// for this source-backed document lookup. A match identifies a source, never a
// purchase or applicable locale. Fresh sources still undergo all normal checks.
export async function policyDocumentSubject(url) {
  const policies = url.searchParams.getAll("policy");
  if (policies.length !== 1 || !policies[0] || new TextEncoder().encode(policies[0]).length > MAX_BYTES) return null;
  const params = [...url.searchParams];
  if (params.some(([key]) => !["policy", "question", "query", "text"].includes(key))) return null;
  const subjects = params.filter(([key]) => key !== "policy");
  if (subjects.length > 1) return null;
  const document_sha256 = await sha256(new TextEncoder().encode(policies[0]));
  for (const [key, source] of Object.entries(SOURCES)) {
    let matches = document_sha256 === SUPPLIED_POLICY_SHA256[key] || document_sha256 === source.sha256;
    if (!matches && source.semanticSha256) {
      try {
        matches = await sha256(new TextEncoder().encode(normalizedDocument(source, policies[0]))) === source.semanticSha256;
      } catch { /* An excerpt cannot pass the complete-article normalization. */ }
    }
    if (!matches) continue;
    if (subjects.length) {
      const subjectURL = new URL("https://policy.invalid/");
      subjectURL.searchParams.set(subjects[0][0], subjects[0][1]);
      const subject = policyLookupSubject(subjectURL);
      if (retailerKey(subject) !== key || policyReference(subject, source)?.kind !== "overview") return null;
    }
    return {retailer: source.retailer, document_sha256,
      source_url: source.url, matching_basis: "exact_reviewed_policy_document_or_complete_returns_section",
      verification_scope: "document_identity_only_not_purchase_eligibility"};
  }
  return null;
}

export async function canonicalPolicy(request, fetcher = fetch, persistentCache = globalThis.caches?.default) {
  const url = new URL(request.url), path = url.pathname.replace(/\/+$/, "");
  const expanded = path === "/retailer-return-policy-v2";
  const dedicated = path === "/retailer-return-policy" || expanded;
  const original = path === "/return-policy-verify";
  if (!dedicated && !original) return null;
  const suppliedDocument = original && !url.searchParams.has("retailer") && request.method === "GET"
    ? await policyDocumentSubject(url) : null;
  const nativeRetailer = suppliedDocument?.retailer || policyLookupSubject(url);
  if (!dedicated && !url.searchParams.has("retailer") && !nativeRetailer) return null;
  // Supplied policy/scenario requests retain their registered legacy interface.
  if (!dedicated && !nativeRetailer && ["question", "query", "q", "text", "input", "content", "shipment", "description", "scenario",
    "claim", "message", "details", "sla", "window", "policy"].some(k => url.searchParams.get(k)?.trim())) return null;
  if (request.method !== "GET") return json({error: "method_not_allowed", verified: false}, 405);
  // Discovery and omitted/blank subject requests are a valid unknown result,
  // never an implicit choice of retailer or a default numeric policy window.
  // Reject duplicates and unrecognized/contextual input through the existing
  // validation below rather than treating it as a lookup with missing input.
  const inputFields = ["retailer", "question", "query", "text"];
  const params = [...url.searchParams];
  if (dedicated && params.every(([name, value]) => inputFields.includes(name) &&
      url.searchParams.getAll(name).length === 1 && !value.trim())) {
    return json({retailer: null, return_window_days: null, conditions: [],
      verified: false, sources: [], eligibility_status: "unknown",
      applicable_purchase_window_days: null, verification_scope: "no_policy_document_selected",
      error: "retailer_required",
      summary: "Insufficient information. Supply a retailer as retailer, question, query or text. No policy document or purchase eligibility has been verified."}, 200);
  }
  const values = nativeRetailer ? [nativeRetailer] : url.searchParams.getAll("retailer"), retailer = values.length === 1 ? values[0].trim() : "";
  if (!retailer || new TextEncoder().encode(retailer).length > 256) return json({error: "invalid_retailer", verified: false, sources: [], conditions: []}, 400);
  const key = retailerKey(retailer);
  // The two-retailer dedicated registration keeps its advertised scope. The
  // original policy-check route reuses OLIMEX's licensed source and Framework's
  // factual-only source projection, with every scope and rights notice intact.
   const allowed = !["framework", "adafruit", "sparkfun", "system76", "pololu"].includes(key) || expanded || original;
  const source = Object.hasOwn(SOURCES, key) && allowed && (key !== "olimex" || expanded || original) ? SOURCES[key] : null;
  if (!source) return json({retailer, verified: false, sources: [], conditions: [], error: "retailer_not_supported"}, 422);
  const reference = policyReference(retailer, source);
  if (!reference || reference.kind === "unreviewed_reference") return json({retailer: source.retailer,
    return_window_days: null, verified: false, sources: [], conditions: [], eligibility_status: "unknown",
    applicable_purchase_window_days: null, window_status: "unknown", error: "policy_reference_not_reviewed",
    summary: "Unknown. The supplied URL path, query or fragment has not been matched to a reviewed policy document. No retailer-wide window is substituted."}, 422);
  // The registered canonical schema supplies retailer only. Never silently turn
  // a contextual purchase request into a default-window answer: exclusions,
  // seller/listing overrides and date-specific rules may take precedence.
  const context = nativeRetailer ? [] : [...new Set([...url.searchParams.keys()])].filter(k => k !== "retailer" && url.searchParams.getAll(k).some(v => v.trim()));
  if (context.length) return json({retailer: source.retailer, verified: false,
    sources: [], conditions: [], eligibility_status: "unknown", applicable_purchase_window_days: null,
    error: "purchase_context_not_supported", unsupported_context_fields: context,
    detail: "This endpoint verifies retailer policy documents only. It cannot confirm a purchase-specific return window or eligibility from product, seller, jurisdiction, date, condition or supplied-policy context."}, 422);
  try {
    let entries = cache.get(fetcher);
    if (!entries) { entries = new Map(); cache.set(fetcher, entries); }
    let hit = entries.get(source.url);
    if (!hit || Date.now() - hit.at >= (hit.failed ? FAILURE_TTL_MS : TTL_MS)) {
      hit = {at: Date.now(), failed: false, promise: read(source, fetcher, persistentCache)};
      entries.set(source.url, hit);
      // Reusing a 14-minute-old edge entry must not restart a 15-minute memory
      // TTL. Expire at the oldest actual source fetch time, across both caches.
      hit.promise.then(answer => { hit.at = Math.min(
        Date.parse(answer.policy_dates.primary.fetched_at),
        Date.parse(answer.policy_dates.corroboration.fetched_at),
        ...(answer.policy_dates.categories || []).flatMap(category => [
          Date.parse(category.primary.fetched_at),
          Date.parse(category.corroboration.fetched_at)]));
      }, () => { hit.failed = true; hit.at = Date.now(); });
    }
    const answer = await hit.promise;
    if (reference.kind === "category") {
      const selected = categoryPolicy(answer, reference);
      return json(selected, selected.return_window_days === null ? 422 : 200);
    }
    if (nativeRetailer) return json({...answer,
      ...(suppliedDocument ? {supplied_policy_check: suppliedDocument,
        summary: "Insufficient information. Policy document identity verified; purchase eligibility is unassessed. Source: " + source.page + ". " + answer.summary} : {
        summary: "Insufficient information. Policy documents verified; purchase eligibility is unassessed. Source: " + source.page + ". " + answer.summary}), intent: "RETURN_POLICY_VERIFY",
      verdict: "Insufficient information", confidence: 0.2, as_of: answer.checked_at,
      assessment_scope: "Policy documents verified; purchase eligibility is unassessed. Confidence retains legacy insufficient-information metadata, not a probability of policy correctness."}, 200);
    return json(answer, 200);
  } catch (error) {
    const message = String(error.message);
    const reason = /^source_http_\d{3}$/.test(message) ? message :
      message === "source changed; review needed" ? "source_changed_review_needed" :
      message === "source_unavailable_or_too_large" || message === "source too large" ? "source_unavailable_or_too_large" :
      "source_fetch_runtime_or_parse_failure";
    return json({retailer: source.retailer, verified: false, sources: [], conditions: [], retry_after_seconds: 60,
      error: "primary_policy_unavailable_changed_or_unparseable",
      error_reason: reason}, 503);
  }
}
