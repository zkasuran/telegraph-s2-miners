// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
// Derived from the downloaded telegraph-vessel deployed worker (see deployed/).
// AIS values remain provider reports, not independently verified vessel facts.
const BASE = "https://meri.digitraffic.fi/api/ais/v1";
const INTENT = "VESSEL_TELEMETRY_VERIFY_GENERAL";
const DT_USER = "telegraph-vesselwire-miner/2.53.0 (AIS verification; source attribution)";
const CREDIT = "Source: Fintraffic / digitraffic.fi, licence CC 4.0 BY (https://creativecommons.org/licenses/by/4.0/). Modified: AIS unavailable values normalized, units converted, and source-reported claims assessed.";
const KN_TO_KMH = 1.852;
const KN_TO_MPS = 1852 / 3600; // International nautical mile / seconds per hour.
const KN_TO_MPH = 1852 / 1609.344; // NIST SP 811 B.8: exact international nautical/statute miles.
const METRES_PER_FOOT = 0.3048; // Exact international foot: NIST SP 811, Appendix B.6.
const DEG_TO_RAD = Math.PI / 180; // NIST SP 811 B.8; independently checked against SciPy constants.
const FRESH_MS = 15 * 60 * 1000; // Explicit policy, not an AIS truth guarantee.
const DIRECT_METADATA_GRACE_MS = 1000;
const r1 = (n) => Math.round(n * 10) / 10;
const NAV_STATUS = {
  0: "under way using engine", 1: "at anchor", 2: "not under command",
  3: "restricted manoeuvrability", 4: "constrained by draught", 5: "moored",
  6: "aground", 7: "engaged in fishing", 8: "under way sailing",
  9: "reserved", 10: "reserved", 11: "power-driven vessel towing astern",
  12: "power-driven vessel pushing ahead or towing alongside", 13: "reserved",
  14: "AIS-SART, man overboard or EPIRB", 15: "undefined"
};
function shipTypeWord(t) {
  if (!Number.isInteger(t) || t === 0) return null;
  if (t >= 70 && t <= 79) return "cargo ship";
  if (t >= 80 && t <= 89) return "tanker";
  if (t >= 60 && t <= 69) return "passenger ship";
  if (t >= 40 && t <= 49) return "high speed craft";
  if (t >= 20 && t <= 29) return "wing in ground craft";
  const exact = {30: "fishing vessel", 31: "towing vessel", 32: "towing vessel",
    33: "dredger", 34: "dive vessel", 35: "military vessel", 36: "sailing vessel",
    37: "pleasure craft", 50: "pilot vessel", 51: "search and rescue vessel",
    52: "tug", 53: "port tender", 54: "anti-pollution vessel",
    55: "law enforcement vessel", 58: "medical transport"};
  return exact[t] || (t >= 90 && t <= 99 ? "other type of ship" : "vessel");
}
async function dtJson(path, timeoutMs = 9000, maxAttempts = 2) {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const signal = AbortSignal.timeout(timeoutMs);
    let r;
    try {
      r = await fetch(`${BASE}${path}`, {
        headers: {"Digitraffic-User": DT_USER, "User-Agent": DT_USER, accept: "application/json"}, signal
      });
    } catch (error) {
      // Fetch rejects a network error before headers as TypeError. A read-only
      // AIS GET can use the existing retry slot. Never retry a spent deadline.
      if (!(error instanceof TypeError) || signal.aborted || attempt + 1 >= maxAttempts) throw error;
      await new Promise((resolve) => setTimeout(resolve, 500));
      continue;
    }
    if ((r.status === 429 || r.status >= 500) && attempt + 1 < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      continue;
    }
    if (r.status !== 200) {
      // A partial success is not a full location or identity record.
      if (r.status > 200 && r.status < 300) void r.body?.cancel().catch(() => {});
      throw new Error(`digitraffic http ${r.status}`);
    }
    return r.json();
  }
}
const MEMO = new Map();
async function memoized(key, ttl, fn) {
  const hit = MEMO.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.promise;
  if (MEMO.size > 200) MEMO.clear();
  const entry = {at: Date.now(), promise: Promise.resolve().then(fn)};
  MEMO.set(key, entry);
  try { return await entry.promise; }
  catch (error) { if (MEMO.get(key) === entry) MEMO.delete(key); throw error; }
}
function vesselList() {
  return memoized("vessel-list", 60000, () => dtJson("/vessels", 12000));
}
function normalizeName(name) {
  return typeof name === "string" ? name.normalize("NFKC").trim().toUpperCase().replace(/\s+/g, " ") : "";
}
function metadataText(value) {
  return typeof value === "string" ? value.trim() || null : null;
}
function extractName(raw) {
  const quoted = raw.match(/["“]([^"“”]{2,40})["”]/);
  if (quoted) return quoted[1].trim();
  const named = raw.match(/\b(?:vessel|ship|mv|ms)\s+([A-Z][A-Za-z0-9 .-]{1,39})/);
  return named ? named[1].replace(/\b(is|at|doing|under|now|moving|en route|headed|going|to)\b.*$/i, "").trim() : null;
}
// Source-backed call-sign lookup. This replaces only the downloaded resolver.
function callSignFieldModifier(raw, match) {
  // In an information request, a field's source/relative clause is not its
  // value. Recognize complete grammatical phrases, never discard an arbitrary
  // token. Quoting or an explicit value delimiter always retains the constraint.
  if (!match[3] || !isInformationRequest(raw)) return false;
  const tail = String(raw).slice(match.index).replace(/^call[\s-]*sign\b\s*/i, "");
  if (/^[:=#]/.test(tail)) return false;
  // Complete field questions can place an auxiliary or participle after
  // "call sign". These words are not radio identifiers. Require an exact
  // identity-bearing grammatical clause; quotes/delimiters still constrain.
  const subject = "(?:MMSI\\s*[:#]?\\s*\\d{9}|IMO\\s*(?:number\\s*)?[:#-]?\\s*\\d{7})\\b";
  if (new RegExp(`^does\\s+${subject}\\s+(?:use|broadcast|report|have)\\s*[?.!]*$`, "i").test(tail)) return true;
  if (new RegExp(`^(?:currently\\s+)?(?:used|broadcast|reported)\\s+(?:by|for)\\s+${subject}\\s*[?.!]*$`, "i").test(tail)) return true;
  const provider = "(?:AIS|Fintraffic|Digitraffic|Portnet)\\b";
  if (new RegExp(`^(?:from|in|on|via|per|according to)\\s+${provider}`, "i").test(tail)) return true;
  if (new RegExp(`^(?:currently\\s+)?(?:reported|broadcast|recorded|listed)\\s+(?:by|in|on)\\s+${provider}`, "i").test(tail)) return true;
  if (/^(?:associated\s+with|assigned\s+to)\s+(?:MMSI\s*[:#]?\s*\d{9}|IMO\s*(?:number\s*)?[:#-]?\s*\d{7})\b/i.test(tail)) return true;
  // Accept a coordinated field list only when an actual next field follows.
  return /^(?:as well as|alongside|together with)\s+(?:(?:its|the)\s+)?(?:IMO|speed|SOG|heading|course|COG|position|location|latitude|longitude|draught|draft|length|beam|destination|ETA|ROT|RAIM|navigational status)\b/i.test(tail);
}
function sourceCallSignPredicate(raw) {
  // A complete comparison of the call-sign field is not a second vessel
  // identifier. Recognize only one explicit MMSI and the whole reported-field
  // predicate. Do not consume report absence, unknown qualifiers or compound
  // claims. The radio literal is a requested value, not an identity constraint.
  const text = String(raw || "").replace(/^\s*(?:please\s+)?(?:(?:can|could|would)\s+you\s+(?:please\s+)?)?(?:verify|check|confirm)\s+(?:(?:whether|if|that)\s+)?/i, "");
  const subject = "(?:(?:the\\s+)?(?:vessel|ship)\\s+)?MMSI\\s*[:#]?\\s*(\\d{9})\\b";
  const relation = "(not equal to|is not|equal to|equals?|is|!=|={1,2}|:)";
  const literal = '(?:"([a-z0-9]{1,7})"|\'([a-z0-9]{1,7})\'|([a-z0-9]{1,7}))';
  const tail = "(?:\\s+(?:now|currently|according to AIS))?\\s*[?.!]*\\s*$";
  const forms = [
    `^\\s*does\\s+${subject}\\s+(?:currently\\s+)?report\\s+(?:(?:a|the)\\s+)?(?:(?:reported|AIS-reported|source-reported|self-reported)\\s+)?call[\\s-]*sign\\s+(?:${relation}\\s*)?${literal}${tail}`,
    `^\\s*${subject}\\s+(?:currently\\s+)?reports\\s+(?:(?:a|the)\\s+)?(?:(?:reported|AIS-reported|source-reported|self-reported)\\s+)?call[\\s-]*sign\\s+(?:${relation}\\s*)?${literal}${tail}`,
    `^\\s*is\\s+(?:the\\s+)?(?:reported|AIS-reported|source-reported|self-reported|AIS)\\s+call[\\s-]*sign\\s+(?:for|of)\\s+${subject}\\s+${relation}\\s*${literal}${tail}`
  ];
  for (const form of forms) {
    const match = text.match(new RegExp(form, "i"));
    if (match) return {mmsi: Number(match[1]), requested: normalizeName(match[3] || match[4] || match[5]),
      negated: /^(?:not equal to|is not|!=)$/i.test(match[2] || ""), relation: match[2] || "equal",
      request_text: String(raw || "")};
  }
  return null;
}
function callSignReferences(raw) {
  if (sourceCallSignPredicate(raw)) return [];
  // A request for a call sign ("call sign for MMSI ...") is not an identifier.
  // Consume the entire token: never silently truncate a prefix or long token.
  const grammar = new Set(["for", "of", "is", "was", "are", "were", "and", "or", "not", "number", "unavailable", "unknown"]);
  const refs = [...String(raw).matchAll(/\bcall[\s-]*sign\b\s*(?:[:=#]\s*)?(?:"([^"]+)"|'([^']+)'|([^\s,;?!"'()]+))/gi)]
    .filter((m) => !callSignFieldModifier(raw, m))
    // In a requested Portnet comparison, "call sign with/against Portnet"
    // names the field and comparison source, not a vessel radio identifier.
    // Keep quoted tokens and standalone explicit identifiers as constraints.
    .filter((m) => !(m[3] && /^(?:with|against|from|in|using)$/i.test(m[3]) &&
      /^\s+Portnet\b/i.test(String(raw).slice(m.index + m[0].length)) && wantsIdentityCrossCheck(raw)))
    .map((m) => normalizeName(m[1] || m[2] || m[3].replace(/\.+$/, "")))
    .filter((s) => !grammar.has(s.toLowerCase()));
  return [...new Set(refs)];
}
function informationNameSubject(raw) {
  // A complete field-retrieval subject is an identity even without "vessel".
  // Match the whole subject; destination values, loose mentions, comparisons,
  // unknown suffixes and additional clauses are never stripped or guessed.
  const field = "(?:(?:the|latest|current|reported|AIS|source-reported|self-reported)\\s+)*(?:speed(?:\\s+over\\s+ground)?|SOG|position|location|telemetry|destination|draught|draft|dimensions|true\\s+heading|heading|course(?:\\s+over\\s+ground)?|COG|navigational\\s+status|navigation\\s+status|call[\\s-]*sign|IMO(?:\\s+number)?|length|beam|width|rate\\s+of\\s+turn|ROT)";
  const form = new RegExp(`^\\s*(?:please\\s+)?(?:what\\s+(?:is|are)|report|show|list|get|provide|retrieve|fetch)\\s+${field}\\s+(?:of|for)\\s+([^?!;]+?)\\s*[?.!]*\\s*$`, "i");
  // Identity and answer parsing must use the same anchored information-request
  // scaffolding. The original question still drives fields, time and claims;
  // only a complete information subject is matched here, never a loose mention.
  const text = informationRequestText(raw) ?? String(raw || "");
  // Treat this complete speed question like "what is the speed of". The
  // captured name still has to match the provider's full name exactly.
  const match = text.match(form) ?? /^\s*(?:please\s+)?how\s+fast\s+is\s+([^?!;]+?)\s*[?.!]*\s*$/i.exec(text);
  if (!match) return null;
  const name = match[1].trim();
  // Existing typed/quoted/introduced identity handling owns these forms.
  if (/^(?:MMSI|IMO|call[\s-]*sign|vessel|ship|MV|MS)\b|^\d|^["'“]/i.test(name)) return null;
  return name;
}
function explicitQuestionNames(raw, list) {
  // Only complete provider names introduced as identities or quoted verbatim.
  // Do not treat arbitrary prose, a name prefix or a destination as a vessel.
  const words = s => normalizeName(s).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const text = ` ${words(raw)} `;
  const quoted = [...String(raw).matchAll(/["“]([^"“”]+)["”]/g)]
    .filter(m => !String(raw).slice(0, m.index).trim() ||
      /\b(?:for|of|vessel|ship|mv|ms|is|verify|check|confirm)\s*$/i.test(String(raw).slice(0, m.index)))
    .map(m => normalizeName(m[1]));
  const introduced = list.filter(v => {
    if (words(v.name).length < 3 || !["VESSEL", "SHIP", "MV", "MS"].some(prefix => text.includes(` ${prefix} ${words(v.name)} `))) return false;
    const namePattern = normalizeName(v.name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
    // A shorter real name must not match the start of a longer unknown name.
    // Preserve punctuation and require an end, delimiter or predicate boundary.
    return new RegExp(`\\b(?:vessel|ship|mv|ms)\\s+${namePattern}(?=\\s*(?:$|[.,?!;:]|\\b(?:is|was|has|had|does|did|currently|now|at|under|doing|moving|sailing|and|or)\\b))`, "i").test(String(raw).normalize("NFKC"));
  });
  const longest = introduced.filter(v => !introduced.some(other => words(other.name).length > words(v.name).length &&
    ` ${words(other.name)} `.includes(` ${words(v.name)} `)));
  const subject = informationNameSubject(raw);
  return [...new Map([...longest, ...list.filter(v => quoted.includes(normalizeName(v.name)) ||
    subject != null && normalizeName(v.name) === normalizeName(subject))].map(v => [v.mmsi, v])).values()];
}
async function resolveMmsi(q, raw) {
  // A complete typed vessel identity is not a name lookup. Merge it with every
  // existing constraint; never extract a numeric prefix or guess a bare IMO.
  const vessel = (q.get("vessel") || q.get("name") || "").trim();
  const vesselMmsi = vessel.match(/^(?:MMSI(?:\s+number\b)?\s*[:#]?\s*)?(\d{9})$/i);
  const vesselImo = vessel.match(/^IMO\s*(?:number\s*)?[:#-]?\s*(\d{7,8})$/i);
  // Keep both parts of a complete typed identity; neither may replace the other.
  const compound = vessel.match(/^([^\s()][^()]{0,119}?)\s+\(MMSI(?:\s+number\b)?\s*[:#]?\s*(\d{9})\)$/i);
  const compoundImo = vessel.match(/^([^\s()][^()]{0,119}?)\s+\(IMO\s*(?:number\s*)?[:#-]?\s*(\d{7,8})\)$/i);
  const secondaryName = q.has("vessel") ? (q.get("name") || "").trim() : "";
  const name = vesselMmsi || vesselImo ? secondaryName : compound?.[1] ?? compoundImo?.[1] ?? vessel;
  if (secondaryName && !vesselMmsi && !vesselImo &&
      normalizeName(secondaryName) !== normalizeName(name)) return {invalid: "Conflicting vessel names"};
  const explicit = q.get("mmsi");
  if (explicit != null && !/^\d{9}$/.test(explicit.trim())) return {invalid: "mmsi must contain exactly nine digits"};
  const identifiers = [...new Set([
    ...(explicit == null ? [] : [explicit.trim()]),
    ...(vesselMmsi ? [vesselMmsi[1]] : []),
    ...(compound ? [compound[2]] : []),
    ...[...raw.matchAll(/\b(\d{9})\b/g)].map((m) => m[1])
  ])];
  // Valid but inconsistent identifiers are a clarification case, not malformed
  // HTTP input. Never prefer the query parameter or infer which vessel was meant.
  if (identifiers.length > 1) return {mmsi: null, conflictingMmsis: identifiers};
  const selected = identifiers.length ? Number(identifiers[0]) : null;
  // A typed name and a separately typed MMSI constrain the same source
  // record as a parenthesized name/MMSI pair. Do not infer this from prose.
  const separateNameMmsi = Boolean(name && !compound && !compoundImo && !vesselImo && (vesselMmsi || explicit != null));
  const typedNameMmsi = Boolean(compound || separateNameMmsi);
  const imos = [...new Set([
    ...(vesselImo ? [Number(vesselImo[1])] : []),
    ...(compoundImo ? [Number(compoundImo[2])] : []),
    ...[...raw.matchAll(/\bIMO\s*(?:number\s*)?[:#-]?\s*(\d{7,8})\b/gi)].map((m) => Number(m[1]))
  ])];
  if (imos.length > 1 || imos.some((imo) => validImo(imo) == null)) return {invalid: "Supply one seven-digit IMO with a valid checksum"};
  const callSigns = callSignReferences(raw);
  if (callSigns.length > 1) return {invalid: "One vessel call sign per request is supported"};
  const callSign = callSigns[0] || null;
  let informationName = informationNameSubject(raw);
  if (selected != null && !name && !imos.length && !callSign &&
      !informationName && (sourceCallSignPredicate(raw) || !/\b(?:vessel|ship|mv|ms)\b|["“]/i.test(raw))) return {mmsi: selected};
  if (selected == null && !name && !raw && !imos.length && !callSign) return {mmsi: null};
  const list = await vesselList();
  if (!Array.isArray(list)) throw new Error("invalid vessel metadata response");
  const unique = (rows) => [...new Map(rows.map((v) => [v.mmsi, v])).values()];
  const unresolved = (label, rows = []) => ({mmsi: null, named: label, ambiguous: rows.length > 1,
    candidates: rows.slice(0, 10).map((v) => ({mmsi: v.mmsi, name: v.name}))});
  // The canonical typed vessel field accepts an IMO without its display prefix.
  // Never infer a bare IMO from free-form text or override another constraint.
  if (q.getAll("vessel").length === 1 && !q.has("name") && !q.has("mmsi") &&
      !["question", "query", "q"].some(key => q.has(key)) &&
      /^[1-9]\d{6}$/.test(vessel) && validImo(Number(vessel)) != null) {
    const matches = unique(list.filter(v => v.imo === Number(vessel) && /^\d{9}$/.test(String(v.mmsi))));
    const named = unique(list.filter(v => normalizeName(v.name) === vessel));
    if (matches.length) {
      const candidates = unique([...matches, ...named]);
      if (candidates.length !== 1) return unresolved("IMO or vessel name " + vessel, candidates);
      return {mmsi: matches[0].mmsi, meta: matches[0]};
    }
  }
  if (informationName) {
    const subjects = unique(list.filter(v => normalizeName(v.name) === normalizeName(informationName)));
    if (subjects.length > 1 && !(typedNameMmsi && normalizeName(informationName) === normalizeName(name))) {
      return unresolved(informationName, subjects);
    }
    // This extension adds only complete exact provider-name subjects. Other
    // information grammar retains its prior resolver behavior, including units.
    if (!subjects.length) {
      informationName = null;
      if (selected != null && !name && !imos.length && !callSign &&
          (sourceCallSignPredicate(raw) || !/\b(?:vessel|ship|mv|ms)\b|["“]/i.test(raw))) return {mmsi: selected};
    }
  }
  let hits = [];
  if (imos.length) hits = unique(list.filter((v) => v.imo === imos[0]));
  if (callSign) {
    const radio = unique(list.filter((v) => normalizeName(v.callSign) === callSign));
    // The provider list is regional and self-reported. An ambiguous or absent
    // association cannot be replaced with a guessed/default vessel.
    if (radio.length !== 1) return unresolved(`call sign ${callSign}`, radio);
    if (!/^\d{9}$/.test(String(radio[0].mmsi))) return unresolved(`call sign ${callSign}`);
    if (imos.length) {
      if (!hits.length) return unresolved(`IMO ${imos[0]}`);
      if (!hits.some((v) => v.mmsi === radio[0].mmsi)) return {invalid: "Call sign conflicts with question IMO"};
    }
    hits = radio;
  }
  if ((imos.length || callSign) && hits.length) {
    // An IMO and a call sign are both identity constraints. Neither may silently
    // override a different complete provider name explicitly introduced by
    // vessel/ship/MV/MS. Match the longest known name, not a substring alias.
    const words = (s) => normalizeName(s).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    const text = ` ${words(raw)} `;
    const mentioned = list.filter((v) => words(v.name).length >= 3 &&
      ["VESSEL", "SHIP", "MV", "MS"].some((prefix) => text.includes(` ${prefix} ${words(v.name)} `)));
    const named = unique(mentioned.filter((v) => !mentioned.some((other) => words(other.name).length > words(v.name).length &&
      ` ${words(other.name)} `.includes(` ${words(v.name)} `))));
    if (named.some((v) => !hits.some((h) => h.mmsi === v.mmsi))) {
      if (callSign) return {invalid: "Explicit vessel name conflicts with call sign"};
      const describe = v => `${v.name.trim()} (MMSI ${v.mmsi}, IMO ${validImo(v.imo) ?? "unavailable"}; metadata observed ${isoTimestamp(v.timestamp) || "time unavailable"})`;
      return {invalid: `Explicit vessel name conflicts with question IMO. The fetched AIS list associates the named vessel with ${named.map(describe).join("; ")}, while IMO ${imos[0]} selects ${hits.map(describe).join("; ")}. No vessel telemetry was selected. Supply consistent identifiers for one vessel. Source: Fintraffic / digitraffic.fi (CC BY 4.0), ${BASE}/vessels. These are source-reported associations, not independent identity verification.`,
        attribution: `${CREDIT} Modified: source-reported vessel identifiers compared for consistency.`};
    }
  }
  if (name) {
    let named = unique(list.filter((v) => normalizeName(v.name) === normalizeName(name)));
    if (separateNameMmsi) {
      const records = list.filter(v => Number(v.mmsi) === selected);
      if (!records.length || records.some(v => normalizeName(v.name) !== normalizeName(name))) {
        return {invalid: "Vessel name does not establish the typed MMSI in the source metadata"};
      }
      named = named.filter(v => Number(v.mmsi) === selected);
    }
    if (compound) {
      const records = list.filter(v => String(v.mmsi) === compound[2]);
      if (!records.length || records.some(v => normalizeName(v.name) !== normalizeName(name))) return unresolved(vessel);
      named = named.filter(v => String(v.mmsi) === compound[2]);
    }
    if (compoundImo) {
      const records = list.filter(v => v.imo === imos[0]);
      if (!records.length || new Set(records.map(v => v.mmsi)).size !== 1 ||
          records.some(v => !/^\d{9}$/.test(String(v.mmsi)) || normalizeName(v.name) !== normalizeName(name))) {
        return unresolved(vessel);
      }
      named = named.filter(v => v.mmsi === records[0].mmsi);
    }
    // A YAML-extracted parameter must not silently replace a different complete
    // identity in the verbatim question. Clarify before fetching any location.
    const questionNames = explicitQuestionNames(raw, list);
    if (named.length === 1 && questionNames.some(v => v.mmsi !== named[0].mmsi &&
        (!typedNameMmsi || normalizeName(v.name) !== normalizeName(name)))) {
      return {mmsi: null, conflictingNames: {
        parameter: {name, mmsi: named[0].mmsi, metadata_observed_at: isoTimestamp(named[0].timestamp)},
        question: questionNames.map(v => ({name: v.name.trim(), mmsi: v.mmsi, metadata_observed_at: isoTimestamp(v.timestamp)})),
        source_url: `${BASE}/vessels`
      }};
    }
    if ((imos.length || callSign) && named.some((v) => !hits.some((h) => h.mmsi === v.mmsi))) return {invalid: "Vessel name conflicts with question IMO or call sign"};
    hits = named;
  } else if (!imos.length && !callSign && informationName) {
    hits = unique(list.filter(v => normalizeName(v.name) === normalizeName(informationName)));
    if (!hits.length) return unresolved(informationName);
  } else if (!imos.length && !callSign) {
    const words = (s) => normalizeName(s).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    const text = ` ${words(raw)} `;
    const named = list.filter((v) => words(v.name).length >= 3 && text.includes(` ${words(v.name)} `));
    hits = unique(named.filter((v) => !named.some((other) => words(other.name).length > words(v.name).length &&
      ` ${words(other.name)} `.includes(` ${words(v.name)} `))));
  }
  if (!hits.length && selected != null && !name && !imos.length && !callSign) return {mmsi: selected};
  if (hits.length !== 1) return unresolved(name || (callSign ? `call sign ${callSign}` : imos.length ? `IMO ${imos[0]}` : extractName(raw)), hits);
  if (selected != null && hits[0].mmsi !== selected) {
    if (informationName) {
      const parameterRecord = list.find(v => v.mmsi === selected);
      return {mmsi: null, conflictingNames: {
        parameter_kind: q.has("mmsi") ? "mmsi" : "vessel",
        parameter: {name: metadataText(parameterRecord?.name) || `MMSI ${selected}`, mmsi: selected,
          metadata_observed_at: isoTimestamp(parameterRecord?.timestamp)},
        question: hits.map(v => ({name: v.name.trim(), mmsi: v.mmsi, metadata_observed_at: isoTimestamp(v.timestamp)})),
        source_url: `${BASE}/vessels`
      }};
    }
    return {invalid: "Vessel identity conflicts with the explicit/question MMSI"};
  }
  // A consistent optional MMSI still uses its original direct metadata route.
  // The list checked identity; it must not silently replace that source record.
  if (informationName && selected != null && !name && !imos.length && !callSign &&
      !/\b(?:vessel|ship|mv|ms)\b|["“]/i.test(raw)) return {mmsi: selected};
  if (vesselMmsi && secondaryName && !raw) return {mmsi: selected};
  return {mmsi: hits[0].mmsi, meta: hits[0], ...(callSign ? {identityResolution: {
    method: "exact_provider_call_sign", call_sign: callSign, mmsi: hits[0].mmsi,
    metadata_observed_at: isoTimestamp(hits[0].timestamp), source_url: `${BASE}/vessels`,
    scope: "Unique association in the fetched regional provider list, not independently verified or worldwide identity."
  }} : {})};
}
async function answerForSelection(sel, raw, allowNewUnitConversions = true) {
  const reading = await readVessel(sel.mmsi, sel.meta, !raw.trim());
  // Resolution has already checked every supplied identity for consistency.
  // A whole retrieval for that exact source identity requests the same report
  // as the established MMSI form; it is not an unsupported vessel proposition.
  const retrieval = resolvedTelemetryRetrieval(raw, reading);
  const answer = buildAnswer(reading, retrieval ? `Report AIS vessel telemetry for MMSI ${sel.mmsi}.` : raw, true, allowNewUnitConversions);
  if (reading.locationConflict) {
    answer.location_conflict_at = reading.locationConflict;
    answer.summary += ` Conflicting Fintraffic location records at ${reading.locationConflict}; no motion or position was selected.`;
  }
  if (retrieval) answer.request_interpretation = {
    request_text: raw, kind: "complete_single_vessel_telemetry_retrieval",
    selected_mmsi: sel.mmsi, identity_source_url: reading.metadataUrl,
    scope: "Complete information request matched to the resolved source identity; no attached condition or verification claim discarded."
  };
  if (sel.identityResolution) {
    answer.identity_resolution = sel.identityResolution;
    answer.summary += ` Identity lookup: source-reported call sign ${sel.identityResolution.call_sign} maps to MMSI ${sel.mmsi} in ${sel.identityResolution.source_url}; metadata observed ${sel.identityResolution.metadata_observed_at || "time unavailable"}. This association is not independent identity verification.`;
  }
  return wantsIdentityCrossCheck(raw) ? crossCheckIdentity(answer, raw) : answer;
}
function resolvedTelemetryRetrieval(raw, v) {
  // Keep already-supported information requests byte-compatible. Only these
  // complete retrieval commands need the source-backed identity extension.
  if (isInformationRequest(raw)) return false;
  const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  const identities = [];
  if (validImo(v.imo) != null) identities.push(`IMO\\s*(?:number\\s*)?[:#-]?\\s*${v.imo}`);
  if (v.callSign) identities.push(`call[\\s-]*sign\\s*(?:[:=#]\\s*)?${escape(v.callSign)}`);
  if (v.name) {
    const name = escape(v.name);
    identities.push(`(?:(?:vessel|ship|MV|MS)\\s+)?(?:${name}|"${name}"|'${name}'|“${name}”)`);
  }
  if (!identities.length) return false;
  const command = "(?:get|provide|retrieve|fetch)\\s+(?:(?:me|us)\\s+with\\s+)?";
  const modifiers = "(?:(?:the|latest|current|reported|self-reported|source-reported|AIS)\\s+)*";
  return new RegExp(`^\\s*(?:please\\s+)?(?:(?:can|could|would)\\s+you\\s+(?:please\\s+)?)?${command}${modifiers}(?:vessel|ship)\\s+telemetry\\s+(?:for|of)\\s+(?:${identities.join("|")})\\s*[?.!]*\\s*$`, "i").test(String(raw || ""));
}
function wantsIdentityCrossCheck(raw) {
  const s = String(raw || "").toLowerCase();
  return /\bportnet\b/.test(s) && /\b(?:identity|identifiers?|imo|call[\s-]*sign)\b/.test(s) &&
    /\b(?:cross[\s-]*check|compar(?:e|ison)|agree|match|check|verify)\b/.test(s);
}
async function portnetIdentity(mmsi) {
  return memoized(`portnet-identity:${mmsi}`, 60000, async () => {
    const sourceUrl = `https://meri.digitraffic.fi/api/port-call/v1/vessel-details?mmsi=${mmsi}`;
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await fetch(sourceUrl, {
        headers: {"Digitraffic-User": DT_USER, "User-Agent": DT_USER, accept: "application/json"},
        signal: AbortSignal.timeout(7000)
      });
      if ((response.status === 429 || response.status >= 500) && attempt === 0) {
        await new Promise(resolve => setTimeout(resolve, 500));
        continue;
      }
      if (!response.ok) throw new Error(`Portnet HTTP ${response.status}`);
      const records = await response.json();
      if (!Array.isArray(records)) throw new Error("invalid Portnet vessel-details response");
      return {records, retrievedAt: new Date().toISOString(), sourceUrl};
    }
  });
}
async function crossCheckIdentity(answer, raw) {
  // Portnet and AIS are separate source systems delivered by the same provider.
  // This comparison neither upgrades their timestamps nor verifies telemetry.
  const sourceUrl = `https://meri.digitraffic.fi/api/port-call/v1/vessel-details?mmsi=${answer.mmsi}`;
  const scope = "Static source records only: Portnet and AIS are separate upstream systems served by Fintraffic. Text differences alone do not establish different vessels. Record agreement does not independently verify current identity, position, motion, ownership or any other claim in the question.";
  const result = {status: "unavailable", comparison_scope: "static source records only",
    requested_mmsi: answer.mmsi, source_url: sourceUrl,
    ais_source_url: answer.metadata_source_url || `${BASE}/vessels/${answer.mmsi}`,
    ais_metadata_observed_at: answer.metadata_observed_at || null,
    comparisons: [], scope};
  try {
    const fetched = await portnetIdentity(answer.mmsi);
    result.retrieved_at = fetched.retrievedAt;
    result.returned_record_count = fetched.records.length;
    const matches = fetched.records.filter(row => row && row.mmsi === answer.mmsi);
    result.matching_record_count = matches.length;
    if (matches.length !== 1) {
      result.status = matches.length ? "ambiguous" : "not_found";
      result.detail = matches.length ? "More than one Portnet record has the requested MMSI; no record was selected." : "No exact requested-MMSI record was returned; no identity was inferred.";
    } else if (matches[0].dataSource !== "Portnet") {
      result.detail = "The returned record does not identify its dataSource as Portnet; no separate-source comparison was inferred.";
    } else {
      const row = matches[0];
      const text = value => typeof value === "string" && value.trim() ? value.trim() : null;
      const stamp = text(row.updateTimestamp);
      result.portnet_record = {vessel_id: row.vesselId ?? null, mmsi: row.mmsi,
        name: text(row.name), imo: validImo(row.imoLloyds), raw_imo: row.imoLloyds ?? null,
        call_sign: text(row.radioCallSign), call_sign_type: text(row.radioCallSignType),
        updated_at: stamp && Number.isFinite(Date.parse(stamp)) ? new Date(stamp).toISOString() : null,
        data_source: row.dataSource};
      result.portnet_record_age_seconds = result.portnet_record.updated_at
        ? (Date.now() - Date.parse(result.portnet_record.updated_at)) / 1000 : null;
      const fields = [
        ["name", answer.vessel_name || null, result.portnet_record.name, true],
        ["imo", answer.imo ?? null, result.portnet_record.imo, false],
        ["call_sign", answer.call_sign || null,
          row.radioCallSignType === "REAL" ? result.portnet_record.call_sign : null, true]
      ];
      result.comparisons = fields.map(([field, ais, portnet, normalize]) => ({field, ais, portnet,
        result: ais == null || portnet == null ? "unavailable"
          : (normalize ? normalizeName(ais) === normalizeName(portnet) : ais === portnet) ? "match" : "mismatch",
        rule: normalize ? "case/Unicode/whitespace-normalized exact equality" : "valid-checksum seven-digit IMO equality"}));
      result.status = "compared";
      const known = result.comparisons.filter(c => c.result !== "unavailable");
      result.agreement = known.some(c => c.result === "mismatch") ? "disagreement"
        : known.length === fields.length ? "all_compared_fields_match" : "incomplete";
    }
  } catch (error) {
    result.detail = String(error).slice(0, 180);
  }
  answer.identity_cross_check = result;
  answer.attribution += " Modified: requested AIS and Portnet static identity records compared.";
  if (result.status === "compared") {
    const comparison = result.comparisons.map(c => `${c.field}: AIS ${c.ais ?? "unavailable"}, Portnet ${c.portnet ?? "unavailable"} (${c.result})`).join("; ");
    const informationSummary = isInformationRequest(String(raw || "").toLowerCase()) ? answer.summary : null;
    // A report about source agreement is not a verdict on arbitrary predicates.
    answer.verdict = "Reported";
    answer.claim = null;
    answer.summary = `MMSI ${answer.mmsi}: static identity record comparison. ${comparison}. AIS metadata observed ${result.ais_metadata_observed_at || "time unavailable"}; Portnet record last updated ${result.portnet_record.updated_at || "time unavailable"}, retrieved ${result.retrieved_at}. ${scope} Evidence: Fintraffic / digitraffic.fi (CC BY 4.0), ${result.ais_source_url}; ${sourceUrl}.`;
    if (informationSummary) {
      // Answer both parts. Keep all requested AIS information and its provenance;
      // describe the static comparison once, without replacing that information.
      answer.summary = `MMSI ${answer.mmsi}: static AIS/Portnet identity comparison. ${comparison}. AIS metadata observed ${result.ais_metadata_observed_at || "time unavailable"}; Portnet updated ${result.portnet_record.updated_at || "time unavailable"}, retrieved ${result.retrieved_at}. Separate source systems, same provider; agreement does not independently verify current identity, telemetry or other claims. Text differences alone do not establish different vessels. Sources: ${result.ais_source_url}; ${sourceUrl}. ${informationSummary}`;
    }
  } else {
    answer.summary += ` Requested Portnet identity comparison ${result.status}: ${result.detail} ${scope} Source: ${sourceUrl}.`;
  }
  return answer;
}

function finiteRange(n, lo, hi) {
  return Number.isFinite(n) && n >= lo && n <= hi ? n : null;
}
function isoTimestamp(n) {
  if (!Number.isFinite(n) || n <= 0) return null;
  const d = new Date(n);
  return Number.isFinite(d.getTime()) ? d.toISOString() : null;
}
function usableLocationTime(value, now) {
  // The provider supplies integer epoch milliseconds. The existing freshness
  // policy tolerates at most one minute of clock skew, not arbitrary futures.
  return Number.isSafeInteger(value) && value > 0 && value <= now + 60000;
}
function sameLocationReport(a, b) {
  const coordinates = f => f.geometry?.type === "Point" ? f.geometry.coordinates : null;
  const x = coordinates(a), y = coordinates(b);
  if ((x?.[0] ?? null) !== (y?.[0] ?? null) || (x?.[1] ?? null) !== (y?.[1] ?? null)) return false;
  return ["sog", "cog", "heading", "navStat", "rot", "timestamp", "posAcc", "raim"].every(key =>
    (a.properties[key] ?? null) === (b.properties[key] ?? null));
}
function latestLocation(previous, sample) {
  const time = sample.properties.timestampExternal;
  if (!previous || time > previous.time) return {time, sample, tied: 1, conflict: false};
  if (time === previous.time) {
    previous.tied++;
    previous.conflict ||= !sameLocationReport(previous.sample, sample);
  }
  return previous;
}
function reportedEta(packed) {
  // Digitraffic documents the AIS 20-bit MMDDHHMM layout. It contains no year.
  if (!Number.isInteger(packed) || packed < 0 || packed > 0xfffff) return null;
  const month = (packed >>> 16) & 15, day = (packed >>> 11) & 31;
  const hour = (packed >>> 6) & 31, minute = packed & 63;
  const out = {month: month >= 1 && month <= 12 ? month : null,
    day: day >= 1 && day <= 31 ? day : null,
    hour: hour <= 23 ? hour : null, minute: minute <= 59 ? minute : null,
    year: null, time_zone: "UTC"};
  if (out.month != null && out.day != null && out.day > [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][out.month - 1]) out.day = null;
  out.complete = [out.month, out.day, out.hour, out.minute].every((n) => n != null);
  if ([out.month, out.day, out.hour, out.minute].every((n) => n == null)) return null;
  const part = (n) => n == null ? "unavailable" : String(n).padStart(2, "0");
  out.text = `month ${part(out.month)}, day ${part(out.day)}, ${part(out.hour)}:${part(out.minute)} UTC (year not transmitted)`;
  return out;
}
function reportedDimension(a, b, saturation) {
  // AIS reports distances from the position reference point in metres.
  // Zero is unavailable; maximum encodings are lower bounds, not exact values.
  if (![a, b].every((n) => Number.isInteger(n) && n > 0 && n <= saturation)) return {value: null, atLeast: null};
  return a === saturation || b === saturation ? {value: null, atLeast: a + b} : {value: a + b, atLeast: null};
}
function reportedTurn(code) {
  // Provider and independent GPSD agree on the signed nonlinear sensor code.
  // They disagree on the numeric meaning of +/-127: do not turn that special
  // qualitative code into an exact rate or an uncorroborated numeric bound.
  if (!Number.isInteger(code) || code < -128 || code > 127 || code === -128) {
    return {degreesPerMinute: null, direction: null, encoding: "unavailable",
      text: `rate of turn unavailable (raw AIS ROT ${code ?? "unavailable"})`};
  }
  const direction = code > 0 ? "right" : code < 0 ? "left" : "not turning";
  if (Math.abs(code) === 127) return {degreesPerMinute: null, direction, encoding: "qualitative_special",
    text: `reported turning ${direction} (special AIS ROT code ${code}); numeric rate unavailable because provider and independent protocol documentation disagree on this special code's threshold`};
  const rate = Math.sign(code) * (Math.abs(code) / 4.733) ** 2;
  return {degreesPerMinute: rate, direction, encoding: "sensor_encoded",
    text: `reported rate of turn approximately ${Number(rate.toFixed(3))} degrees/minute (${direction}; raw AIS ROT ${code}; quantized sensor-code decoding, not an independent motion measurement)`};
}
function reportedUtcSecond(code) {
  if (!Number.isInteger(code) || code < 0 || code > 63) return {second: null, mode: "unavailable"};
  return code < 60 ? {second: code, mode: "UTC second available"} : {second: null,
    mode: {60: "timestamp unavailable", 61: "manual input", 62: "dead reckoning", 63: "positioning system inoperative"}[code]};
}
function reportedPositionFix(code) {
  // Fintraffic VesselMetadataJsonV1.posType and GPSD Table 10 agree.
  // This static AIS field describes a reported device type, not a working fix,
  // satellite count, positioning accuracy, or independent telemetry evidence.
  if (!Number.isInteger(code) || code < 0 || code > 15) return {code: null, type: null};
  const types = {0: "undefined", 1: "GPS", 2: "GLONASS", 3: "combined GPS/GLONASS",
    4: "Loran-C", 5: "Chayka", 6: "integrated navigation system", 7: "surveyed",
    8: "Galileo", 15: "internal GNSS"};
  return {code, type: types[code] || "not used (reserved)"};
}
function asksPositionFixType(question) {
  return /\b(?:postype|epfd|(?:electronic\s+)?position[\s-]+fixing[\s-]+device(?:\s+type)?)\b/i.test(question);
}
function agreesLocationIdentity(feature) {
  const outer = feature?.mmsi, nested = feature?.properties?.mmsi;
  // Preserve the existing single-field handling, but a feature carrying both
  // identifiers must not attach the other vessel's motion to this one.
  return outer === undefined || nested === undefined || Number.isInteger(outer) && outer === nested;
}
function locationFor(mmsi) {
  return memoized(`location:${mmsi}`, 10000, async () => {
    const loc = await dtJson(`/locations?mmsi=${mmsi}`);
    if (!Array.isArray(loc.features)) throw new Error("invalid AIS locations response");
    const now = Date.now();
    let observation;
    for (const sample of loc.features) {
      const time = sample?.properties?.timestampExternal;
      if (!agreesLocationIdentity(sample) || Number(sample?.properties?.mmsi ?? sample?.mmsi) !== mmsi || !usableLocationTime(time, now)) continue;
      observation = latestLocation(observation, sample);
    }
    return observation;
  });
}
function metadataForMmsi(mmsi, location) {
  return memoized(`metadata-result:${mmsi}`, 10000, async () => {
    const url = `${BASE}/vessels/${mmsi}`;
    try {
      const record = await memoized(`metadata:${mmsi}`, 60000, () => dtJson(`/vessels/${mmsi}`, 7000));
      return {record, url, error: null};
    } catch (error) {
      // Don't query the wider list on a failed location request. Preserve the
      // actual fallback source and timestamp if it supplies one exact match.
      await location;
      try {
        const list = await memoized("vessel-list", 60000, () => dtJson("/vessels", 3000, 1));
        const matches = Array.isArray(list) ? list.filter(v => Number(v.mmsi) === mmsi) : [];
        if (matches.length === 1) return {record: matches[0], url: `${BASE}/vessels`, error: null};
      } catch (_) { /* Retain the original failure; missing data stays unknown. */ }
      return {record: null, url, error: String(error)};
    }
  });
}
async function readVessel(mmsi, meta, bareIdentity = false) {
  // Share the location by MMSI, not the joined reading. A name/IMO/call-sign
  // lookup carries specific list evidence that a cached direct lookup must not replace.
  const location = locationFor(mmsi);
  const metadata = meta ? {record: meta, url: `${BASE}/vessels`, error: null} : metadataForMmsi(mmsi, location);
  let observation, result;
  if (bareIdentity && !meta) {
    // The location and metadata calls already run in parallel. A bare MMSI
    // with a usable speed need not wait out the metadata provider's deadline.
    void metadata.catch(() => {});
    observation = await location;
    const speed = observation?.sample?.properties?.sog;
    const now = Date.now(), time = observation?.time;
    if (!observation?.conflict && finiteRange(speed, 0, 102.2) !== null &&
        usableLocationTime(time, now) && now + DIRECT_METADATA_GRACE_MS - time <= FRESH_MS) {
      let timer;
      try {
        const limit = new Promise(resolve => {
          timer = setTimeout(() => resolve({record: null, url: `${BASE}/vessels/${mmsi}`,
            error: "Optional metadata wait exceeded"}), DIRECT_METADATA_GRACE_MS);
        });
        result = await Promise.race([metadata, limit]);
      } finally {
        clearTimeout(timer);
      }
    } else result = await metadata;
  } else {
    [observation, result] = await Promise.all([location, metadata]);
  }
  let {record, url, error} = result;
  if (record && Number(record.mmsi) !== mmsi) { record = null; error = "metadata identity mismatch"; }
  const sample = observation?.conflict ? undefined : observation?.sample;
  const reading = readingFromReport(mmsi, sample, record, url, error, `${BASE}/locations?mmsi=${mmsi}`);
  if (observation?.conflict) reading.locationConflict = isoTimestamp(observation.time);
  return reading;
}
function readingFromReport(mmsi, f, md, metadataUrl, metadataError, sourceUrl) {
    const p = f?.properties || {};
    const coords = f?.geometry?.type === "Point" ? f.geometry.coordinates : [];
    const sog = finiteRange(p.sog, 0, 102.2);
    const cog = Number.isFinite(p.cog) && p.cog >= 0 && p.cog < 360 ? p.cog : null;
    const heading = Number.isInteger(p.heading) ? finiteRange(p.heading, 0, 359) : null;
    const navStat = Number.isInteger(p.navStat) ? finiteRange(p.navStat, 0, 15) : null;
    const draught = md && Number.isInteger(md.draught) ? finiteRange(md.draught, 1, 254) : null;
    const length = reportedDimension(md?.referencePointA, md?.referencePointB, 511);
    const beam = reportedDimension(md?.referencePointC, md?.referencePointD, 63);
    // Bad optional voyage metadata does not invalidate an independent location report.
    const metadataTextErrors = ["name", "destination", "callSign"].filter(key => md?.[key] != null && typeof md[key] !== "string");
    return {mmsi, inCoverage: !!f, metadataAvailable: !!md, lat: finiteRange(coords?.[1], -90, 90),
      lon: finiteRange(coords?.[0], -180, 180), sog, cog, heading, navStat,
      at: isoTimestamp(p.timestampExternal), name: metadataText(md?.name),
      shipType: md?.shipType ?? null, destination: metadataText(md?.destination),
      imo: md?.imo || null, draughtM: draught == null ? null : draught / 10,
      draughtAtLeastM: md?.draught === 255 ? 25.5 : null,
      callSign: metadataText(md?.callSign), eta: reportedEta(md?.eta),
      lengthM: length.value, lengthAtLeastM: length.atLeast,
      beamM: beam.value, beamAtLeastM: beam.atLeast,
      metadataAt: isoTimestamp(md?.timestamp), metadataError, metadataTextErrors,
      raw: {sog: p.sog ?? null, cog: p.cog ?? null, heading: p.heading ?? null,
        navStat: p.navStat ?? null, rot: p.rot ?? null, timestamp: p.timestamp ?? null,
        posAcc: p.posAcc ?? null, raim: p.raim ?? null,
        imo: md?.imo ?? null, draught: md?.draught ?? null,
        eta: md?.eta ?? null, callSign: typeof md?.callSign === "string" ? md.callSign : null, shipType: md?.shipType ?? null,
        posType: md?.posType ?? null,
        referencePointA: md?.referencePointA ?? null, referencePointB: md?.referencePointB ?? null,
        referencePointC: md?.referencePointC ?? null, referencePointD: md?.referencePointD ?? null},
      turn: reportedTurn(p.rot), aisTimestamp: reportedUtcSecond(p.timestamp),
      positionFix: reportedPositionFix(md?.posType),
      positionAccuracy: typeof p.posAcc === "boolean" ? p.posAcc : null,
      raim: typeof p.raim === "boolean" ? p.raim : null,
      sourceUrl, metadataUrl};
}
function claimResult(supported, text, evidence, extra = {}) {
  return {verdict: supported == null ? "Unverifiable" : supported ? "Confirmed" : "Contradicted",
    text, reason: evidence, scope: "Fintraffic AIS report only", ...extra};
}
function informationRequestText(raw) {
  const text = String(raw || "").toLowerCase();
  const startsReport = s => {
    if (/^\s*(?:please\s+)?(?:what|where|when|who|how|show|report|give|list|tell)\b/.test(s)) return true;
    // Retrieval commands name information, not propositions to verify. Require
    // a supported report object so "provide proof/evidence that ..." and other
    // verification requests cannot become successful information reports.
    const retrieval = s.match(/^\s*(?:please\s+)?(?:get|provide|retrieve|fetch)\s+(?:(?:me|us)\s+with\s+)?(.+)$/);
    if (!retrieval) return false;
    // Vessel/ship modifies telemetry, not a proposition. Match the entire
    // identity-bearing retrieval so proof, extra predicates and time/location
    // constraints cannot be discarded by this information-only branch.
    if (/^(?:(?:the|latest|current|reported|self-reported|source-reported|ais)\s+)*(?:vessel|ship)\s+telemetry\s+(?:for|of)\s+(?:mmsi\s*[:#]?\s*)?\d{9}\s*[?.!]*\s*$/.test(retrieval[1])) return true;
    return /^(?:(?:the|latest|current|reported|self-reported|source-reported|ais)\s+)*(?:telemetry|position|location|coordinates|latitude|longitude|lat|lon|lng|speed|sog|stw|course|cog|true heading|heading|navigational status|navigation status|status|navstat|call[\s-]*sign|imo|ship type|vessel type|draught|draft|length|beam|width|dimensions|destination|eta|estimated arrival|estimated time of arrival|rate of turn|turn rate|rot|position accuracy|posacc|raim|utc second|epfs|positioning system|postype|epfd|(?:electronic\s+)?position[\s-]+fixing[\s-]+device(?:\s+type)?)\b/.test(retrieval[1]) || /^(?:the\s+)?(?:age|timestamp|freshness)\s+of\s+(?:(?:the|latest|current|reported|ais|provider)\s+)*(?:position|location|observation|metadata|telemetry|record|report|data)\b/.test(retrieval[1]);
  };
  if (startsReport(text)) return text;
  // Only anchored, non-negated request scaffolding is removed. A modal request
  // to verify a proposition remains a proposition; "confirm" cannot make it
  // true. After stripping, an explicit information verb/question is mandatory.
  let rest = text.replace(/^\s*(?:please\s+)?(?:can|could|would)\s+you\s+(?:please\s+)?/, "");
  if (startsReport(rest)) return rest;
  rest = rest.replace(/^\s*(?:please\s+)?(?:verify|check|confirm)\s+(?:(?:whether|if|that)\s+)?/, "");
  return startsReport(rest) ? rest : null;
}
function isInformationRequest(s) {
  return informationRequestText(s) != null;
}
function isWholeQualitativeClaim(s, match, v) {
  // A source status/direction/speed flag cannot establish an attached place,
  // time, condition or magnitude. Consume both sides of the predicate instead
  // of accepting a recognized phrase anywhere in a larger proposition.
  let before = s.slice(0, match.index).trim();
  const after = s.slice(match.index + match[0].length).trim();
  if (!/^(?:(?:now|currently|according to ais)\s*)?[?.!]*$/.test(after)) return false;
  before = before.replace(/\bmmsi\s*[:#]?\s*\d{9}\b/g, " ")
    .replace(/\bimo\s*(?:number\s*)?[:#-]?\s*\d{7}\b/g, " ")
    .replace(/\b\d{9}\b/g, " ");
  const erase = (text, token) => {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return text.replace(new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`, "gu"), "$1 ");
  };
  if (v.callSign) {
    before = erase(before, `call sign ${v.callSign.toLowerCase()}`);
    before = erase(before, `call-sign ${v.callSign.toLowerCase()}`);
  }
  if (v.name) before = erase(before, v.name.toLowerCase());
  before = before.replace(/["“”]/g, " ").replace(/(^|\s)'|'(?=\s|$)/g, "$1 ")
    .replace(/\s+/g, " ").trim();
  // Negation scope is checked by each existing predicate handler. Keeping it
  // here allows contractions without turning unrecognized qualifiers into facts.
  return !before || /^(?:(?:isn't|isn’t|isnt|is|not|the|vessel|ship|mv|ms|ais|reported|reporting|currently|now|has|a|an|of|status|navigational|navigation)\s*)+$/.test(before);
}
function unsupportedQualitativeClaim(raw, evidence) {
  return claimResult(null, raw,
    `${evidence} The complete claim "${raw}" is not established: an AIS field does not verify additional time, location, magnitude or other conditions; the full claim was not verified.`,
    {comparison_kind: "unsupported_qualified_predicate"});
}
function explicitNavClaim(s, raw, v) {
  // AIS navigational status is a distinct self-reported enum, not inferred from
  // SOG. In particular, "not under command" is status 2, not a negated motion.
  const patterns = [
    [0, /\bunder\s*way using engine\b/],
    [2, /\bnot under command\b/],
    [3, /\brestricted man(?:oeuvr|oeuver|euver)ability\b/],
    [4, /\bconstrained by draught\b/],
    [6, /\baground\b/],
    [7, /\bengaged in fishing\b/],
    [8, /\bunder\s*way sailing\b/]
  ];
  const hits = patterns.flatMap(([code, pattern]) => {
    const m = s.match(pattern);
    return m ? [{code, match: m[0], index: m.index}] : [];
  });
  if (!hits.length) return null;
  if (hits.length !== 1 || /\d+(?:\.\d+)?\s*(?:knots?|kn|kts|km\/h|kmh|kph|m\/s|mph)\b/.test(normalizeSpeedUnits(s))) {
    return claimResult(null, raw, "Multiple status or speed predicates require separate requests.");
  }
  const hit = hits[0];
  if (!isWholeQualitativeClaim(s, {index: hit.index, 0: hit.match}, v)) return unsupportedQualitativeClaim(raw,
    `Source-reported AIS navigational status: ${NAV_STATUS[v.navStat] || "unavailable"} (code ${v.navStat ?? "unavailable"}).`);
  const outside = s.slice(0, hit.index) + s.slice(hit.index + hit.match.length);
  const negatives = [...outside.matchAll(/\b(?:not|never|isn't|isnt|isn’t|doesn't|doesnt|doesn’t)\b/g)];
  const negated = /\b(?:not|isn't|isnt|isn’t)\s*$/.test(s.slice(0, hit.index));
  if (negatives.length > 1 || (negatives.length && !negated)) {
    return claimResult(null, raw, "The scope of the navigational-status negation is unsupported.");
  }
  const known = v.navStat != null && ![9, 10, 13, 15].includes(v.navStat);
  const matches = known ? v.navStat === hit.code : null;
  return claimResult(matches == null ? null : negated ? !matches : matches, raw,
    `Self-reported AIS navigational status: ${NAV_STATUS[v.navStat] || "unavailable"} (code ${v.navStat ?? "unavailable"}); compared with ${NAV_STATUS[hit.code]} (code ${hit.code})${negated ? " under explicit negation" : ""}. Speed alone does not establish this status.`,
    {observed_status_code: v.navStat, requested_status_code: hit.code, negated});
}
function explicitNavCodeClaim(s, raw, v) {
  // Compare an explicit reported enum code, including reserved/default codes,
  // without treating the code as independently observed vessel behavior.
  const hits = [...s.matchAll(/\b(?:ais\s+)?(?:navstat|(?:navigational|navigation|nav)\s+status)(?:\s+code)?\s*(?:(?:is|equals?|of|:|=)\s*)?(?:(not)\s+)?(?:code\s+)?([+-]?\d+(?:\.\d+)?)\b/g)];
  if (!hits.length) return null;
  if (hits.length !== 1 || !isWholeQualitativeClaim(s, hits[0], v)) {
    return unsupportedQualitativeClaim(raw,
      `Source-reported AIS navigational status: ${NAV_STATUS[v.navStat] || "unavailable"} (code ${v.navStat ?? "unavailable"}).`);
  }
  const hit = hits[0], requested = Number(hit[2]);
  if (/^[+-]/.test(hit[2]) || !Number.isInteger(requested) || requested < 0 || requested > 15) {
    return claimResult(null, raw, "AIS navigational status codes must be unsigned integers from 0 through 15; no corrected or guessed code was substituted.");
  }
  const before = s.slice(0, hit.index);
  const negatives = [...s.matchAll(/\b(?:not|never|isn't|isnt|isn’t|doesn't|doesnt|doesn’t)\b/g)];
  const negated = Boolean(hit[1]) || /\b(?:not|isn't|isnt|isn’t)\s*$/.test(before);
  if (negatives.length > 1 || (negatives.length && !negated)) {
    return claimResult(null, raw, "The scope of the navigational-status-code negation is unsupported.");
  }
  const known = Number.isInteger(v.navStat) && v.navStat >= 0 && v.navStat <= 15;
  const supported = known ? (negated ? v.navStat !== requested : v.navStat === requested) : null;
  return claimResult(supported, raw,
    `Source-reported AIS navigational status code ${v.navStat ?? "unavailable"} (${NAV_STATUS[v.navStat] || "unavailable"}); compared with ${negated ? "not " : ""}code ${requested} (${NAV_STATUS[requested] || "reserved"}). This compares only the reported code, not independently verified vessel behavior; speed does not establish this status.`,
    {comparison_kind: "reported_navigation_status_code", observed_status_code: v.navStat,
      requested_status_code: requested, negated});
}
function explicitTurnClaim(s, raw, v) {
  // Compare only the source-reported ROT direction. Do not infer a turn from
  // heading/COG, or a numeric threshold from quantized/special ROT encodings.
  const hits = [...s.matchAll(/\bturning(?:\s+(left|right|to port|to starboard))?\b/g)];
  if (!hits.length) return null;
  if (hits.length !== 1) return claimResult(null, raw, "Multiple turn predicates require separate requests.");
  const hit = hits[0];
  if (!isWholeQualitativeClaim(s, hit, v)) return unsupportedQualitativeClaim(raw,
    `Source AIS ${v.turn.text}; this encoded report does not independently establish physical motion.`);
  const before = s.slice(0, hit.index);
  const after = s.slice(hit.index + hit[0].length).replace(/[?.!]+$/, "").trim();
  const outside = before + " " + after;
  const negatives = [...outside.matchAll(/\b(?:not|never|isn't|isnt|isn’t|doesn't|doesnt|doesn’t)\b/g)];
  const negated = /\b(?:not|isn't|isnt|isn’t)\s*$/.test(before);
  if (negatives.length > 1 || (negatives.length && !negated)) {
    return claimResult(null, raw, "The scope of the turn-direction negation is unsupported.");
  }
  // Unsupported qualifiers (rate, magnitude, location, or multiple dimensions)
  // must not disappear into an apparently verified direction-only proposition.
  if (!/^(?:|now|currently|according to ais)$/.test(after) ||
      /\b(?:fast|quickly|slowly|sharply|hard|degrees|radians|rate|speed|heading|course|moving|stationary|stopped|idle|moored|anchored|berthed|docked)\b/.test(before) ||
      /\d/.test(before.replace(/\b\d{7,9}\b/g, ""))) {
    return claimResult(null, raw, "Only a single reported turn-direction predicate is supported; turn rates, magnitudes and other qualifiers require separate requests.");
  }
  const wanted = {left: "left", right: "right", "to port": "left", "to starboard": "right"}[hit[1]] || "turning";
  const observed = v.turn.direction;
  const matches = observed == null ? null : wanted === "turning" ? observed !== "not turning" : observed === wanted;
  return claimResult(matches == null ? null : negated ? !matches : matches, raw,
    `Source AIS ROT code ${v.raw.rot ?? "unavailable"} reports ${observed || "turn direction unavailable"}; compared with ${negated ? "not " : ""}${wanted}. This assesses the source's quantized direction report only, not independently verified vessel motion; zero ROT is a zero encoded report, not proof of exactly zero physical turn rate.`,
    {comparison_kind: "reported_turn_direction", observed_direction: observed,
      requested_direction: wanted, raw_rot_code: v.raw.rot, negated});
}
function explicitBearingClaim(s, raw, v) {
  // Heading is bow orientation; COG is track over ground. Never substitute one
  // for the other, or interpret an angular difference as a measured turn rate.
  const fields = [...s.matchAll(/\b(true heading|heading|course over ground|course|cog)\b/g)];
  if (!fields.length || !/(?:\bdegrees?\b|°)/.test(s)) return null;
  const refuse = () => claimResult(null, raw,
    "Use one heading or course-over-ground equality in degrees; unsupported qualifiers, inequalities and additional predicates are not assessed.");
  if (fields.length !== 1) return refuse();
  const field = fields[0];
  let before = s.slice(0, field.index).trim();
  const suffix = s.slice(field.index + field[0].length).trim();
  const match = suffix.match(/^(?:(?:is|of|at|equals|equal to)\s+)?(not\s+)?(?:(about|around|roughly|approximately)\s+)?(\d+(?:\.\d+)?)\s*(?:degrees?\b|°)(?:\s+(?:now|currently|according to ais))?\s*[?.!]*$/);
  if (!match) return refuse();
  const prefixNegation = /\b(?:not|isn't|isnt|isn’t)$/.test(before);
  if (prefixNegation) before = before.replace(/\b(?:not|isn't|isnt|isn’t)$/, "").trim();
  const negatives = [...s.matchAll(/\b(?:not|never|isn't|isnt|isn’t|doesn't|doesnt|doesn’t)\b/g)];
  if (negatives.length > 1 || (negatives.length && !prefixNegation && !match[1])) return refuse();
  // Check the whole remaining subject, not just a numeric fragment. Only the
  // already-resolved provider identity and ordinary grammatical scaffolding may
  // precede the predicate; location/time/speed qualifiers must not disappear.
  before = before.replace(/\b(?:mmsi\s*[:#]?\s*)?\d{9}\b/g, " ")
    .replace(/\bimo\s*(?:number\s*)?[:#-]?\s*\d{7}\b/g, " ");
  if (v.name) before = before.split(v.name.toLowerCase()).join(" ");
  if (v.callSign) {
    const token = v.callSign.toLowerCase();
    before = before.split(`call sign ${token}`).join(" ").split(`call-sign ${token}`).join(" ");
  }
  before = before.replace(/['"“”]/g, " ").replace(/\s+/g, " ").trim();
  if (before && !/^(?:(?:is|the|vessel|ship|mv|ms|ais|reported|reporting|has|a|an|of)\s*)+$/.test(before)) return refuse();
  const target = Number(match[3]);
  if (!Number.isFinite(target) || target < 0 || target >= 360) return refuse();
  const heading = /heading/.test(field[1]);
  const observed = heading ? v.heading : v.cog;
  const label = heading ? "true heading" : "course over ground";
  const tolerance = match[2] ? 1 : 0; // Declared comparison policy, not sensor accuracy.
  const delta = observed == null ? null : Math.abs(observed - target);
  const distance = delta == null ? null : Math.min(delta, 360 - delta);
  const negated = prefixNegation || Boolean(match[1]);
  const matches = distance == null ? null : distance <= tolerance + 1e-9;
  return claimResult(matches == null ? null : negated ? !matches : matches, raw,
    observed == null ? `Source AIS ${label} is unavailable; no bearing comparison is supported.`
      : `Source AIS ${label} is ${observed} degrees; requested ${negated ? "not " : ""}${match[2] ? "approximately " : ""}${target} degrees. Circular angular difference ${Number(distance.toFixed(6))} degrees; ${tolerance ? "approximate-match policy: within 1 degree, not an accuracy guarantee" : "exact equality of the encoded report"}. True heading and course over ground are distinct; neither is an independently verified bearing.`,
    {comparison_kind: "reported_bearing", field: heading ? "heading_deg" : "course_over_ground_degrees",
      observed_value: observed, threshold: target, unit: "degrees", angular_difference_degrees: distance,
      tolerance_degrees: tolerance, negated});
}
function isWholeSogClaim(s, match, v) {
  // A matching number is not enough: SOG cannot establish speed through water,
  // wind speed, a historical speed, or an extra location/motion constraint.
  // Preserve the existing positive SOG comparisons, but consume the whole claim.
  let subject = s.slice(0, match.index).trim();
  const tail = s.slice(match.index + match[0].length).trim();
  if (!/^(?:(?:now|currently|according to ais)\s*)?[?.!]*$/.test(tail)) return false;
  subject = subject.replace(/\bmmsi\s*[:#]?\s*\d{9}\b/g, " ")
    .replace(/\bimo\s*(?:number\s*)?[:#-]?\s*\d{7}\b/g, " ")
    .replace(/\b\d{9}\b/g, " ");
  // Only already-resolved, complete source identity tokens may be removed.
  const erase = (text, token) => {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return text.replace(new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`, "gu"), "$1 ");
  };
  if (v.callSign) {
    subject = erase(subject, `call sign ${v.callSign.toLowerCase()}`);
    subject = erase(subject, `call-sign ${v.callSign.toLowerCase()}`);
  }
  if (v.name) subject = erase(subject, v.name.toLowerCase());
  subject = subject.replace(/['"“”]/g, " ").replace(/\s+/g, " ").trim();
  return !subject || /^(?:(?:is|the|vessel|ship|mv|ms|ais|reported|reporting|has|a|an|of|doing|moving|travelling|traveling|sailing|steaming|making|at|speed|over ground|sog|current|currently|now)\s*)+$/.test(subject);
}
function explicitCoordinateClaim(s, raw, v) {
  const field = s.match(/\b(?:latitude|longitude)\b/);
  if (!field) return null;
  const refuse = () => claimResult(null, raw,
    "Use one explicit latitude/longitude equality in decimal degrees. Proximity, historical positions, ambiguous negation, and additional conditions are not assessed.");
  let before = s.slice(0, field.index).trim();
  // Negation applies to the entire coordinate predicate, including a pair.
  const negated = /\b(?:not|isn't|isnt|isn’t)\s+(?:at\s*)?$/.test(before);
  if (negated) before = before.replace(/\b(?:not|isn't|isnt|isn’t)\s*(?=at\s*$|$)/, "").trim();
  before = before.replace(/\bmmsi\s*[:#]?\s*\d{9}\b/g, " ")
    .replace(/\bimo\s*(?:number\s*)?[:#-]?\s*\d{7}\b/g, " ")
    .replace(/\b\d{9}\b/g, " ");
  const erase = (text, token) => {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return text.replace(new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`, "gu"), "$1 ");
  };
  if (v.callSign) {
    before = erase(before, `call sign ${v.callSign.toLowerCase()}`);
    before = erase(before, `call-sign ${v.callSign.toLowerCase()}`);
  }
  if (v.name) before = erase(before, v.name.toLowerCase());
  before = before.replace(/['"“”]/g, " ").replace(/\s+/g, " ").trim();
  if (before && !/^(?:(?:is|the|vessel|ship|mv|ms|ais|reported|reporting|has|a|an|of|at|position|located)\s*)+$/.test(before)) return refuse();
  const atom = "(latitude|longitude)\\s+(?:(?:is|of|at|equals|equal to)\\s+)?([+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+))\\s*(?:(?:degrees?|°)\\s*)?(north|south|east|west|[nsew])?";
  const match = s.slice(field.index).match(new RegExp(`^${atom}(?:\\s*(?:,|and)\\s*${atom})?(?:\\s+(?:now|currently|according to ais))?\\s*[?.!]*$`));
  if (!match || (match[4] && match[4] === match[1])) return refuse();
  const comparisons = [];
  for (const offset of match[4] ? [1, 4] : [1]) {
    const axis = match[offset], encoded = match[offset + 1], hemisphere = match[offset + 2];
    const latitude = axis === "latitude";
    let value = Number(encoded);
    if (!Number.isFinite(value) || Math.abs(value) > (latitude ? 90 : 180)) return refuse();
    if (hemisphere) {
      // Signed decimal and hemisphere notation must not conflict or double-negate.
      if (/^[+-]/.test(encoded) || !(latitude ? /^(?:n|north|s|south)$/ : /^(?:e|east|w|west)$/).test(hemisphere)) return refuse();
      if (/^(?:s|south|w|west)$/.test(hemisphere)) value = -value;
    }
    const observed = latitude ? v.lat : v.lon;
    comparisons.push({field: axis, observed, requested: value,
      matches: observed == null ? null : observed === value});
  }
  // Unknown coordinates never support a pair or its negation.
  const known = comparisons.every((c) => c.matches != null);
  const matches = known ? comparisons.every((c) => c.matches) : null;
  return claimResult(matches == null ? null : negated ? !matches : matches, raw,
    `Source AIS ${comparisons.map((c) => `${c.field} ${c.observed ?? "unavailable"} degrees; requested ${c.requested} degrees`).join("; ")}. ${negated ? "Negation applies to the complete coordinate predicate. " : ""}Exact equality of the encoded decimal-degree report only; no proximity, position-accuracy, or independent location verification is inferred.`,
    {comparison_kind: "reported_coordinates", comparisons, negated, unit: "decimal degrees", tolerance_degrees: 0});
}
function explicitDraughtClaim(s, raw, v) {
  if (!/\b(?:draught|draft)\b/.test(s)) return null;
  const refuse = () => claimResult(null, raw,
    "This predicate is not supported by the available AIS comparison rules; no verification was inferred.");
  // Remove only the already-resolved complete identity; never remove unknown
  // qualifiers or arbitrary numbers. Draft is voyage metadata, not air draft.
  let text = s.replace(/\bmmsi\s*[:#]?\s*\d{9}\b/g, " ")
    .replace(/\bimo\s*(?:number\s*)?[:#-]?\s*\d{7}\b/g, " ")
    .replace(/\b\d{9}\b/g, " ");
  const erase = (token) => {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    text = text.replace(new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`, "gu"), "$1 ");
  };
  if (v.name) erase(v.name.toLowerCase());
  if (v.callSign) {
    erase(`call sign ${v.callSign.toLowerCase()}`);
    erase(`call-sign ${v.callSign.toLowerCase()}`);
  }
  text = text.replace(/['"“”]/g, " ").replace(/\bais-reported\b/g, "ais reported")
    .replace(/\s+/g, " ").trim();
  const field = text.match(/\b(?:draught|draft)\b/);
  if (!field || [...text.matchAll(/\b(?:draught|draft)\b/g)].length !== 1) return refuse();
  const before = text.slice(0, field.index).trim();
  if (before && !/^(?:(?:is|the|vessel|ship|mv|ms|ais|reported|reporting|has|a|an|of|current|currently|now)\s*)+$/.test(before)) return refuse();
  const suffix = text.slice(field.index + field[0].length).trim();
  const match = suffix.match(/^(?:(?:of|the|vessel|ship)\s+)*(?:(?:is|of|at|equals|equal to)\s+)?(not\s+)?(?:(over|above|more than|greater than|under|below|less than|at least|at most)\s+)?(\d+(?:\.\d+)?|\.\d+)\s*(metres?|meters?|m|centimetres?|centimeters?|cm)(?:\s+(?:now|currently|according to ais))?\s*[?.!]*$/);
  if (!match || (match[1] && [...text.matchAll(/\bnot\b/g)].length !== 1)) return refuse();
  const requested = Number(match[3]), factor = /^(?:cm|cent)/.test(match[4]) ? 0.01 : 1;
  const threshold = requested * factor;
  if (!Number.isFinite(threshold) || threshold < 0) return refuse();
  const comparison = /^(?:over|above|more than|greater than)$/.test(match[2] || "") ? "over"
    : /^(?:under|below|less than)$/.test(match[2] || "") ? "below" : match[2] || "equal";
  const observed = v.draughtM, lower = v.draughtAtLeastM;
  let supported = null;
  if (observed != null) {
    supported = comparison === "over" ? observed > threshold : comparison === "below" ? observed < threshold
      : comparison === "at least" ? observed >= threshold : comparison === "at most" ? observed <= threshold
      : Math.abs(observed - threshold) <= 1e-9; // Unit-conversion arithmetic only; no sensor tolerance.
  } else if (lower != null) {
    // A saturated encoding is a lower bound, never an invented point value.
    supported = comparison === "over" ? lower > threshold ? true : null
      : comparison === "below" ? lower >= threshold ? false : null
      : comparison === "at least" ? lower >= threshold ? true : null
      : comparison === "at most" ? lower > threshold ? false : null
      : lower > threshold ? false : null;
  }
  const negated = Boolean(match[1]);
  const reading = observed != null ? `${observed} m` : lower != null ? `${lower} m or greater (saturated encoding)` : "unavailable";
  return claimResult(supported == null ? null : negated ? !supported : supported, raw,
    `Self-reported AIS draught is ${reading}; requested ${negated ? "not " : ""}${comparison} ${requested} ${match[4]} (${Number(threshold.toFixed(9))} m). Compared with the encoded voyage-metadata report only, not independently measured underwater draft, air draft, depth or clearance. Equality uses the reported decimetre value, not an accuracy guarantee.`,
    {comparison_kind: "reported_draught", source_field: "draught", scope: "Fintraffic AIS voyage metadata only",
      observed_value: observed, observed_at_least_value: lower, threshold: requested,
      threshold_metres: threshold, unit: match[4], comparison, negated});
}
function verifyClaim(raw, v) {
  // Request scaffolding is not part of the vessel proposition. Remove at most
  // one anchored verification instruction; keep the entire remaining predicate
  // for the existing scope, negation, compound and freshness checks. "Confirm"
  // requests a check, never a positive result. Retain both texts for auditability.
  const text = String(raw || "");
  const reportedQuestion = reportedPredicateQuestion(text, v);
  if (reportedQuestion) {
    const claim = verifyProposition(reportedQuestion, v);
    return claim ? {...claim, request_text: text, assessed_text: text, normalized_assessed_text: reportedQuestion,
      request_interpretation: "Positive question about a reported AIS field; original predicate and constraints retained."} : null;
  }
  const prefix = text.match(/^\s*(?:please\s+)?(?:(?:can|could|would)\s+you\s+(?:please\s+)?)?(?:verify|check|confirm)\s+(?:(?:whether|if|that)\s+)?/i);
  if (prefix) {
    const proposition = text.slice(prefix[0].length);
    if (proposition.trim() && !isInformationRequest(proposition.toLowerCase())) {
      const claim = verifyProposition(proposition, v);
      return claim ? {...claim, request_text: text, assessed_text: proposition} : null;
    }
  }
  return verifyProposition(raw, v);
}
function reportedPredicateQuestion(raw, v) {
  // "Does <identity> report <field predicate>?" asks the same source-field
  // comparison as "<identity> <field predicate>". Match an entire resolved
  // identity, never arbitrary prose. Leave the complete object to the existing
  // comparison grammar, including its time/place/negation/compound checks.
  // "Does not report" is about absence of a report, not a negated value.
  const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  const identities = [`(?:MMSI\\s*[:#]?\\s*)?${v.mmsi}`];
  if (validImo(v.imo) != null) identities.push(`IMO\\s*(?:number\\s*)?[:#-]?\\s*${v.imo}`);
  if (v.name) {
    const name = escape(v.name);
    identities.push(`(?:${name}|"${name}"|'${name}'|“${name}”)`);
  }
  if (v.callSign) identities.push(`call[\\s-]*sign\\s*(?:[:=#]\\s*)?${escape(v.callSign)}`);
  const question = String(raw || "").match(new RegExp(`^\\s*does\\s+(?:(?:the\\s+)?(?:vessel|ship|MV|MS)\\s+)?(?:${identities.join("|")})\\s+(?:currently\\s+)?(?:report\\s+|have\\s+(?=(?:an?\\s+)?(?:reported|AIS[ -]reported|source-reported|self-reported)\\b))(.+?)\\s*$`, "i"));
  if (!question) return null;
  const object = question[1];
  // Only named source fields select this extension. Proof/physical-behaviour
  // objects remain unsupported. Hyphenated modifiers are ordinary grammar;
  // they do not upgrade a report into an independently verified measurement.
  const fieldObject = object.replace(/\b(?:AIS|source|self)-reported\b/gi, "reported");
  if (!/^(?:an?\s+)?(?:(?:AIS|reported|current)\s+)*(?:speed over ground|SOG|true heading|heading|course over ground|COG|navigational status|navigation status|navstat|RAIM flag|receiver autonomous integrity monitoring flag|position accuracy flag|posAcc flag|latitude|longitude|draught|draft|destination|length|beam|width)\b/i.test(fieldObject)) return null;
  return `MMSI ${v.mmsi} ${fieldObject}`;
}
function normalizeSpeedUnits(text) {
  // Normalize only a numeric speed's spelled-out SI unit. This is grammar,
  // not a new reading or a change to the subject, comparator or negation.
  // Keep the full text for the existing whole-proposition checks below.
  return text.replace(/(\d+(?:\.\d+)?)\s*(met(?:re|er)s?(?:\s+per\s+|\s*\/\s*)seconds?|kilomet(?:re|er)s?(?:\s+per\s+|\s*\/\s*)hours?|(?:statute\s+)?miles?(?:\s+per\s+|\s*\/\s*)hours?)\b/g,
    (_, value, unit) => `${value} ${unit.startsWith("kilo") ? "km/h" : /mile/.test(unit) ? "mph" : "m/s"}`);
}
function explicitDestinationTextClaim(s, raw, v) {
  // AIS destination is a 20-character free-text report, not a port/route proof.
  // Quotes delimit the entire literal, including separators and words such as
  // AND. Bare code-like strings can contain the real source's <> and / markers.
  // Whole-proposition checking keeps extra predicates, dates and places outside
  // a quoted literal from being silently discarded. No substring port match.
  const match = s.match(/\bdestination(?:\s+(?:is\s+(not\s+)?|equals\s+|matches\s+)|\s*:\s*)(?:"([^"\r\n]{1,20})"|'([^'\r\n]{1,20})'|([a-z0-9][a-z0-9<>\/_-]{0,19}))(?=\s*(?:$|[?.!]|\b(?:now|currently|according to ais)\b))/);
  if (!match || !isWholeQualitativeClaim(s, match, v)) return null;
  if (/\b(?:not|never|isn't|isnt|isn’t|doesn't|doesnt|doesn’t)\b/.test(s.slice(0, match.index))) return null;
  const want = normalizeName(match[2] || match[3] || match[4]);
  const observed = normalizeName(v.destination);
  const negated = Boolean(match[1]);
  const supported = observed ? (negated ? observed !== want : observed === want) : null;
  return claimResult(supported, raw,
    `Self-reported AIS destination text is ${v.destination ? JSON.stringify(v.destination) : "unavailable"}; requested ${negated ? "non-match" : "match"} to ${JSON.stringify(want)}. Only exact normalized text ${negated ? "inequality" : "equality"} is assessed (case and whitespace normalized), not a verified port, route, location or arrival.`,
    {comparison_kind: "reported_destination", source_field: "destination",
      scope: "Fintraffic AIS voyage metadata only", observed_value: v.destination || null,
      requested_value: want, comparison: negated ? "not equal" : "equal", negated});
}
function explicitSogRelationClaim(s, raw, v) {
  // Recognize one complete relation over an explicitly named AIS SOG field.
  // "or equal" and "does not exceed" belong to this relation, not arbitrary
  // compound/negated propositions. Both subject and entire suffix must match.
  // Ordinary existing speed forms stay on their unchanged comparison path.
  const text = normalizeSpeedUnits(s);
  const fields = [...text.matchAll(/\b(?:speed over ground|sog)\b/g)];
  if (fields.length !== 1) return null;
  const field = fields[0];
  if (!isWholeSogClaim(text, {index: field.index, 0: text.slice(field.index)}, v)) return null;
  const suffix = text.slice(field.index + field[0].length).trim();
  const match = suffix.match(/^(?:(?:is|of)\s+)?(>=|<=|>|<|≥|≤|greater than or equal to|less than or equal to|exceeds|does not exceed|not greater than|not less than)\s*(\d+(?:\.\d+)?)\s*(knots?|kn|kts|km\/h|kmh|kph|m\/s|mph)\b(?:\s+(?:now|currently|according to ais))?\s*[?.!]*$/);
  if (!match) return null;
  const relation = match[1], threshold = Number(match[2]), unit = match[3];
  if (!Number.isFinite(threshold) || threshold < 0) return null;
  const operator = /^(?:>|exceeds)$/.test(relation) ? ">"
    : relation === "<" ? "<"
    : /^(?:>=|≥|greater than or equal to|not less than)$/.test(relation) ? ">=" : "<=";
  const factor = /^(?:km|kph)/.test(unit) ? KN_TO_KMH
    : unit === "m/s" ? KN_TO_MPS : unit === "mph" ? KN_TO_MPH : 1;
  const observed = v.sog == null ? null : v.sog * factor;
  const lower = v.sogLowerBound == null ? null : v.sogLowerBound * factor;
  let supported = null;
  if (observed != null) {
    supported = operator === ">" ? observed > threshold : operator === "<" ? observed < threshold
      : operator === ">=" ? observed >= threshold : observed <= threshold;
  } else if (lower != null) {
    // Quantized saturation is [lower, infinity). Confirm/contradict only when
    // the relation has the same truth value throughout that interval.
    supported = operator === ">" ? lower > threshold ? true : null
      : operator === "<" ? lower >= threshold ? false : null
      : operator === ">=" ? lower >= threshold ? true : null
      : lower > threshold ? false : null;
  }
  const reading = observed != null ? `${Number(observed.toFixed(6))} ${unit}`
    : lower != null ? `at least ${Number(lower.toFixed(6))} ${unit} (saturated encoding; actual speed unknown)`
    : "unavailable";
  return claimResult(supported, raw,
    `Source-reported AIS speed over ground is ${reading}; requested SOG ${operator} ${threshold} ${unit} (${relation}). ${supported == null ? "The source does not determine this relation." : supported ? "This relation is supported by that report." : "This relation is contradicted by that report."} Only the encoded SOG report is compared, not speed through water or independently verified vessel motion.`,
    {comparison_kind: "reported_speed_relation", source_field: "sog", operator, requested_relation: relation,
      observed_value: observed, observed_at_least_value: lower, threshold, unit,
      conversion_factor_from_knots: factor, tolerance: 0,
      scope: "Fintraffic AIS location report only; mathematical inequality over the encoded value, no accuracy guarantee"});
}
function explicitReportedFlagClaim(s, raw, v) {
  // These booleans are fields in the provider's AIS location report, not an
  // independent integrity/accuracy measurement. Require the explicit word flag
  // and one complete equality; never infer it from coordinates or other data.
  const fields = [...s.matchAll(/\b(raim|receiver autonomous integrity monitoring|posacc|position accuracy)\s+flag\b/g)];
  if (fields.length !== 1) return null;
  const field = fields[0];
  if (!isWholeQualitativeClaim(s, {index: field.index, 0: s.slice(field.index)}, v)) return null;
  if (/\b(?:not|never|isn't|isnt|isn’t|doesn't|doesnt|doesn’t)\b/.test(s.slice(0, field.index))) return null;
  const suffix = s.slice(field.index + field[0].length).trim();
  const match = suffix.match(/^(?:(?:is|equals?|equal to)\s+|={1,2}\s*)?(not\s+)?(true|false|0|1)\b(?:\s+(?:now|currently|according to ais))?\s*[?.!]*$/);
  if (!match) return null;
  const isRaim = /raim|receiver/.test(field[1]);
  const sourceField = isRaim ? "raim" : "posAcc";
  const observed = isRaim ? v.raim : v.positionAccuracy;
  const requested = /^(?:true|1)$/.test(match[2]);
  const negated = Boolean(match[1]);
  const supported = typeof observed === "boolean" ? (negated ? observed !== requested : observed === requested) : null;
  const label = isRaim ? "RAIM" : "position accuracy";
  const scope = isRaim
    ? "The flag reports whether receiver autonomous integrity monitoring is in use; it does not independently verify receiver integrity, position correctness or physical vessel presence."
    : "This is the source-reported AIS position accuracy flag, not an independently measured position error or a guarantee of physical location accuracy.";
  return claimResult(supported, raw,
    `Source-reported AIS ${label} flag is ${typeof observed === "boolean" ? `${observed} (bit ${Number(observed)})` : "unavailable"}; requested ${negated ? "not " : ""}${requested} (bit ${Number(requested)}). ${supported == null ? "No boolean value is available to compare." : supported ? "The equality predicate is supported by that report." : "The equality predicate is contradicted by that report."} ${scope}`,
    {comparison_kind: "reported_boolean_flag", source_field: sourceField,
      observed_value: typeof observed === "boolean" ? observed : null,
      requested_value: requested, requested_literal: match[2], comparison: negated ? "not equal" : "equal", negated,
      scope: "Fintraffic AIS location report only; exact reported boolean comparison, no independent verification"});
}
function explicitSourceCallSignClaim(raw, v) {
  const predicate = sourceCallSignPredicate(raw);
  if (!predicate || predicate.mmsi !== v.mmsi) return null;
  const observed = normalizeName(v.callSign);
  const known = /^[A-Z0-9]{1,7}$/.test(observed);
  const matches = known ? observed === predicate.requested : null;
  return claimResult(matches == null ? null : predicate.negated ? !matches : matches, raw,
    `Self-reported AIS call sign is ${known ? JSON.stringify(observed) : "unavailable"}; requested ${predicate.negated ? "inequality" : "equality"} to ${JSON.stringify(predicate.requested)}. Only the complete reported text is compared (case and whitespace normalized), not independently verified radio identity, ownership, physical presence or telemetry.`,
    {comparison_kind: "reported_call_sign", source_field: "callSign", observed_value: known ? observed : null,
      requested_value: predicate.requested, comparison: predicate.negated ? "not equal" : "equal",
      negated: predicate.negated, request_text: predicate.request_text, assessed_text: predicate.request_text,
      scope: "Fintraffic AIS static metadata report only; exact normalized text comparison, not an identity lookup"});
}
function explicitReportedDimensionClaim(s, raw, v) {
  // These are sums of the source's reference-point distances, not independent
  // measurements of LOA, waterline length, breadth, air draft or clearance.
  // Match one complete numeric predicate; never drop extra fields/conditions.
  const fields = [...s.matchAll(/\b(length|beam|width)\b/g)];
  if (fields.length !== 1) return null;
  const field = fields[0];
  if (!isWholeQualitativeClaim(s, {index: field.index, 0: s.slice(field.index)}, v)) return null;
  if (/\b(?:not|never|isn't|isnt|isn’t|doesn't|doesnt|doesn’t)\b/.test(s.slice(0, field.index))) return null;
  const suffix = s.slice(field.index + field[0].length).trim();
  const relation = "not equal to|is not|!=|greater than or equal to|less than or equal to|>=|<=|≥|≤|greater than|more than|above|over|>|less than|below|under|<|at least|at most|equal to|equals?|={1,2}|is|of|:";
  const match = suffix.match(new RegExp(`^(?:is\\s+(?=not equal to|greater than|less than|more than|above|over|below|under|at least|at most|equal to))?(${relation})\\s*(\\d+(?:\\.\\d+)?)\\s*(metres?|meters?|m|centimetres?|centimeters?|cm|millimetres?|millimeters?|mm|feet|foot|ft)\\b(?:\\s+(?:now|currently|according to ais))?\\s*[?.!]*$`));
  if (!match) return null;
  const threshold = Number(match[2]), unit = match[3];
  if (!Number.isFinite(threshold)) return null;
  const factor = /^(?:feet|foot|ft)$/.test(unit) ? METRES_PER_FOOT
    : /^(?:cm|centi)/.test(unit) ? 0.01 : /^(?:mm|milli)/.test(unit) ? 0.001 : 1;
  const thresholdMetres = threshold * factor;
  if (!Number.isFinite(thresholdMetres)) return null;
  const operator = /^(?:not equal to|is not|!=)$/.test(match[1]) ? "!="
    : /^(?:>=|≥|greater than or equal to|at least)$/.test(match[1]) ? ">="
    : /^(?:<=|≤|less than or equal to|at most)$/.test(match[1]) ? "<="
    : /^(?:>|greater than|more than|above|over)$/.test(match[1]) ? ">"
    : /^(?:<|less than|below|under)$/.test(match[1]) ? "<" : "==";
  const isLength = field[1] === "length";
  const observed = isLength ? v.lengthM : v.beamM;
  const lower = isLength ? v.lengthAtLeastM : v.beamAtLeastM;
  let supported = null;
  if (observed != null) {
    // Only protect equality from floating-point unit arithmetic. No physical
    // accuracy tolerance is asserted for the integer reference-point report.
    const equal = Math.abs(observed - thresholdMetres) <= 1e-9;
    supported = operator === "==" ? equal : operator === "!=" ? !equal
      : operator === ">" ? observed > thresholdMetres : operator === "<" ? observed < thresholdMetres
      : operator === ">=" ? observed >= thresholdMetres : observed <= thresholdMetres;
  } else if (lower != null) {
    // Saturation denotes [lower,infinity). Decide only if every member agrees.
    supported = operator === ">" ? lower > thresholdMetres ? true : null
      : operator === "<" ? lower >= thresholdMetres ? false : null
      : operator === ">=" ? lower >= thresholdMetres ? true : null
      : operator === "<=" ? lower > thresholdMetres ? false : null
      : lower > thresholdMetres + 1e-9 ? operator === "!=" : null;
  }
  const name = isLength ? "length" : "beam";
  const reading = observed != null ? `${observed} m` : lower != null ? `at least ${lower} m (saturated encoding)` : "unavailable";
  return claimResult(supported, raw,
    `Source-reported AIS ${name} is ${reading}; requested ${field[1]} ${operator} ${threshold} ${unit} (${Number(thresholdMetres.toFixed(9))} m). Compared only with the sum of the AIS position-reference distances ${isLength ? "A + B" : "C + D"}, not independently measured hull dimensions, waterline length, clearance or physical vessel identity. ${supported == null ? "The available report does not determine this relation." : supported ? "That relation is supported by the report." : "That relation is contradicted by the report."}`,
    {comparison_kind: "reported_dimensions", source_fields: isLength ? ["referencePointA", "referencePointB"] : ["referencePointC", "referencePointD"],
      dimension: name, observed_value: observed, observed_at_least_value: lower,
      threshold, threshold_metres: thresholdMetres, unit, operator, conversion_factor_to_metres: factor,
      request_text: String(raw), assessed_text: String(raw),
      scope: "Fintraffic AIS metadata reference-point distances only; no independent hull measurement"});
}
function verifyProposition(raw, v) {
  const s = String(raw || "").toLowerCase();
  if (!s) return null;
  // An information request is not a proposition to confirm or contradict.
  if (isInformationRequest(s)) return null;
  const callSignClaim = explicitSourceCallSignClaim(raw, v);
  if (callSignClaim) return callSignClaim;
  const reportedFlagClaim = explicitReportedFlagClaim(s, raw, v);
  if (reportedFlagClaim) return reportedFlagClaim;
  const sogRelationClaim = explicitSogRelationClaim(s, raw, v);
  if (sogRelationClaim) return sogRelationClaim;
  const destinationTextClaim = explicitDestinationTextClaim(s, raw, v);
  if (destinationTextClaim) return destinationTextClaim;
  const dimensionClaim = explicitReportedDimensionClaim(s, raw, v);
  if (dimensionClaim) return dimensionClaim;
  // A latitude/longitude pair is one position predicate. Its complete grammar
  // must be checked before generic compound/motion handlers can discard a part.
  const coordinateClaim = explicitCoordinateClaim(s, raw, v);
  if (coordinateClaim) return coordinateClaim;
  if (/\b(?:and|or|but|while)\b/.test(s)) return claimResult(null, raw, "Compound claims require separate requests.");
  if (/\b(?:was|were|will|yesterday|tomorrow)\b/.test(s)) {
    return claimResult(null, raw, "This endpoint reports the latest AIS observation; historical or future claims cannot be assessed.");
  }
  const bearingClaim = explicitBearingClaim(s, raw, v);
  if (bearingClaim) return bearingClaim;
  const navCodeClaim = explicitNavCodeClaim(s, raw, v);
  if (navCodeClaim) return navCodeClaim;
  const navClaim = explicitNavClaim(s, raw, v);
  if (navClaim && /\bturning\b/.test(s)) return claimResult(null, raw, "Multiple navigational-status and turn predicates require separate requests.");
  if (navClaim) return navClaim;
  const turnClaim = explicitTurnClaim(s, raw, v);
  if (turnClaim) return turnClaim;
  const draughtClaim = explicitDraughtClaim(s, raw, v);
  if (draughtClaim) return draughtClaim;
  const hasNegation = /\b(?:not|never|isn't|isnt|isn’t|doesn't|doesnt|doesn’t)\b/.test(s);
  const negatedPredicate = (predicate) => new RegExp(`\\b(?:not|isn't|isnt|isn’t)\\s+(?:${predicate})\\b`).test(s);
  const negationCount = [...s.matchAll(/\b(?:not|never|isn't|isnt|isn’t|doesn't|doesnt|doesn’t)\b/g)].length;
  if (negationCount > 1) return claimResult(null, raw, "Multiple negations require a separate unambiguous predicate.");
  const speedText = normalizeSpeedUnits(s);
  const speedMentions = [...speedText.matchAll(/[-+]?\d+(?:\.\d+)?\s*(?:knots?|kn|kts|km\/h|kmh|kph|m\/s|mph)\b/g)];
  if (speedMentions.length > 1 || speedMentions.some((m) => /^[+-]/.test(m[0]))) {
    return claimResult(null, raw, "Multiple or signed speed thresholds require a separate explicit nonnegative comparison.");
  }
  const sp = speedText.match(/(?:\b(over|above|more than|greater than|exceeding|under|below|less than|slower than|at least|at most|around|about|roughly|approximately|at)\s*)?(\d+(?:\.\d+)?)\s*(knots?|kn|kts|km\/h|kmh|kph|m\/s|mph)\b/);
  if (sp) {
    if (!isWholeSogClaim(speedText, sp, v)) return claimResult(null, raw,
      "Only a single current speed-over-ground comparison is supported. AIS SOG does not establish speed through water, wind speed, historical speed, or additional location/other conditions; the full claim was not assessed.");
    if (hasNegation) return claimResult(null, sp[0], "Negated numeric predicates require an explicit positive comparison.");
    const unit = sp[3], factor = /^(?:km|kph)/.test(unit) ? KN_TO_KMH : unit === "m/s" ? KN_TO_KMH / 3.6 : unit === "mph" ? KN_TO_MPH : 1;
    const observed = v.sog == null ? null : v.sog * factor;
    const target = Number(sp[2]), cmp = sp[1] || "";
    const unitNormalization = speedText === s && unit !== "mph" ? {} : {requested_text: raw,
      normalized_speed_expression: sp[0],
      unit_normalization_scope: unit === "mph"
        ? "Reported AIS SOG converted using 1852/1609.344 international statute mph per knot. Whole claim and original request retained; same knot-equivalent comparison tolerance, no independent verification or extra precision."
        : "Spelled-out SI speed unit normalized for the same whole-claim AIS SOG comparison; original request retained."};
    if (v.sogLowerBound != null) {
      // A saturated encoding describes [lower, infinity), not a point value.
      // Assess only predicates true/false over that entire interval. Otherwise
      // retain uncertainty; do not guess a speed above the saturation threshold.
      const lower = v.sogLowerBound * factor;
      let supported = null, tolerance = null;
      if (/^(over|above|more than|greater than|exceeding)$/.test(cmp)) supported = lower > target ? true : null;
      else if (/^(under|below|less than|slower than)$/.test(cmp)) supported = lower >= target ? false : null;
      else if (cmp === "at least") supported = lower >= target ? true : null;
      else if (cmp === "at most") supported = lower > target ? false : null;
      else {
        tolerance = /around|about|roughly|approximately/.test(cmp) ? 0.6 * factor : 0.05 * factor;
        supported = lower > target + tolerance + 1e-9 ? false : null;
      }
      return claimResult(supported, sp[0],
        `AIS reports SOG of at least ${Number(lower.toFixed(6))} ${unit} (saturated encoding, not a precise speed). The requested comparison "${sp[0]}" is ${supported == null ? "not determined by that lower bound" : supported ? "supported by that lower bound" : "contradicted by that lower bound"}; the actual speed above the bound is unknown.`,
        {comparison_kind: "reported_speed_lower_bound", observed_value: null,
          observed_at_least_value: lower, unit, comparison: cmp || "at", threshold: target, tolerance, ...unitNormalization});
    }
    if (observed == null) return claimResult(null, sp[0], "AIS speed over ground is unavailable; no speed comparison is supported.");
    let ok, tolerance = null;
    if (/^(over|above|more than|greater than|exceeding)$/.test(cmp)) ok = observed > target;
    else if (/^(under|below|less than|slower than)$/.test(cmp)) ok = observed < target;
    else if (cmp === "at least") ok = observed >= target;
    else if (cmp === "at most") ok = observed <= target;
    else { tolerance = /around|about|roughly|approximately/.test(cmp) ? 0.6 * factor : 0.05 * factor; ok = Math.abs(observed - target) <= tolerance + 1e-9; }
    const reason = speedText === s && unit !== "mph"
      ? `AIS reports ${r1(observed)} ${unit}; the requested speed comparison is ${ok ? "supported" : "not supported"}.`
      : `Source-reported AIS SOG ${v.sog} knots converts to approximately ${Number(observed.toFixed(6))} ${unit}; the comparison "${sp[0]}" is ${ok ? "supported" : "not supported"} by that report.`;
    return claimResult(ok, sp[0], reason,
      {observed_value: observed, unit, comparison: cmp || "at", threshold: target, tolerance, ...unitNormalization});
  }
  const stationaryClaim = s.match(/\b(?:stationary|stopped|idle)\b/);
  if (stationaryClaim) {
    if (!isWholeQualitativeClaim(s, stationaryClaim, v)) return unsupportedQualitativeClaim(raw,
      `Source AIS speed over ground: ${v.sog == null ? "unavailable" : `${v.sog} knots`}.`);
    const negated = negatedPredicate("stationary|stopped|idle");
    if (hasNegation && !negated) return claimResult(null, raw, "The scope of the motion negation is unsupported.");
    const stationary = v.sogLowerBound != null ? v.sogLowerBound < 0.5 ? null : false : v.sog == null ? null : v.sog < 0.5;
    return claimResult(stationary == null ? null : negated ? !stationary : stationary,
      `${negated ? "not " : ""}stationary/stopped/idle`,
      v.sogLowerBound != null ? `AIS reports at least ${v.sogLowerBound} knots (saturated encoding); stationary is defined here as below 0.5 knots.` : v.sog == null ? "AIS speed is unavailable." : `AIS reports ${v.sog} knots; stationary is defined here as below 0.5 knots.`, {threshold_knots: 0.5});
  }
  const statusPhrase = s.match(/\b(?:at anchor|anchored|moored|berthed|docked)\b/);
  const statusClaim = statusPhrase ? /^(?:at anchor|anchored)$/.test(statusPhrase[0]) ? 1 : 5 : null;
  if (statusClaim != null) {
    if (!isWholeQualitativeClaim(s, statusPhrase, v)) return unsupportedQualitativeClaim(raw,
      `Source-reported AIS navigational status: ${NAV_STATUS[v.navStat] || "unavailable"} (code ${v.navStat ?? "unavailable"}).`);
    const known = v.navStat != null && ![9, 10, 13, 15].includes(v.navStat);
    const negated = negatedPredicate("at anchor|anchored|moored|berthed|docked");
    if (hasNegation && !negated) return claimResult(null, raw, "The scope of the status negation is unsupported.");
    return claimResult(known ? (negated ? v.navStat !== statusClaim : v.navStat === statusClaim) : null,
      `${negated ? "not " : ""}${NAV_STATUS[statusClaim]}`, `Self-reported AIS navigational status: ${NAV_STATUS[v.navStat] || "unavailable"}.`);
  }
  const dm = s.match(/(?:bound for|headed (?:to|for)|en[-\s]?route to|destination is(?: not)?|going to|sailing to)\s+([a-z0-9 .-]{2,30})/);
  if (dm) {
    if (!isWholeQualitativeClaim(s, dm, v)) return unsupportedQualitativeClaim(raw,
      `Source AIS destination text: ${v.destination || "unavailable"}; metadata observed ${v.metadataAt || "time unavailable"} (${v.metadataFreshness}).`);
    const want = normalizeName(dm[1].replace(/[.?]+$/, ""));
    const observed = normalizeName(v.destination);
    if (v.metadataFreshness !== "fresh") return claimResult(null, raw, `Destination metadata freshness is ${v.metadataFreshness}; it cannot support a current destination comparison.`);
    const negated = negatedPredicate("bound for|headed (?:to|for)|en[-\\s]?route to|going to|sailing to") || /\bdestination is not\b/.test(s);
    if (hasNegation && !negated) return claimResult(null, raw, "The scope of the destination negation is unsupported.");
    return claimResult(observed ? (negated ? observed !== want : observed === want) : null, `AIS destination is ${negated ? "not " : ""}${want}`,
      observed ? `AIS self-reported destination is ${v.destination}; only an exact normalized text ${negated ? "non-match" : "match"} is assessed, not actual route or arrival.` : "AIS destination is unavailable.",
      {comparison_kind: "reported_destination", source_field: "destination", scope: "Fintraffic AIS voyage metadata only"});
  }
  const motionClaim = s.match(/\b(?:under\s*way|underway|moving|steaming|in transit|en[-\s]?route)\b/);
  if (motionClaim) {
    if (!isWholeQualitativeClaim(s, motionClaim, v)) return unsupportedQualitativeClaim(raw,
      `Source AIS speed over ground: ${v.sog == null ? "unavailable" : `${v.sog} knots`}.`);
    const negated = negatedPredicate("under\\s*way|underway|moving|steaming|in transit|en[-\\s]?route");
    if (hasNegation && !negated) return claimResult(null, raw, "The scope of the motion negation is unsupported.");
    const moving = v.sogLowerBound != null ? v.sogLowerBound >= 0.5 ? true : null : v.sog == null ? null : v.sog >= 0.5;
    return claimResult(moving == null ? null : negated ? !moving : moving, `${negated ? "not " : ""}moving`,
      v.sogLowerBound != null ? `AIS reports at least ${v.sogLowerBound} knots (saturated encoding); moving is defined here as at least 0.5 knots.` : v.sog == null ? "AIS speed is unavailable." : `AIS reports ${v.sog} knots; moving is defined here as at least 0.5 knots.`, {threshold_knots: 0.5});
  }
  return claimResult(null, raw, "This predicate is not supported by the available AIS comparison rules; no verification was inferred.");
}
function validImo(imo) {
  if (!Number.isInteger(imo) || !/^\d{7}$/.test(String(imo))) return null;
  const digits = String(imo).split("").map(Number);
  return digits.slice(0, 6).reduce((sum, n, i) => sum + n * (7 - i), 0) % 10 === digits[6] ? imo : null;
}
function reportedLengthText(value, lower, question) {
  const metres = value != null ? `${value} m` : lower != null ? `${lower} m or greater` : "unavailable";
  // SI centi/milli are exact powers of ten (BIPM SI Brochure, Table 7;
  // independently corroborated by NIST SI Prefixes). Convert the source's
  // encoded measurement, not a new measurement or stronger accuracy claim.
  const metricRequests = [...question.matchAll(/\b(?:in|as)\s+(centimetres?|centimeters?|cm|millimetres?|millimeters?|mm)\b/g)];
  if (metricRequests.length) {
    const metricUnits = [...question.matchAll(/\b(?:in|as|and|or)\s+(centimetres?|centimeters?|cm|millimetres?|millimeters?|mm)\b/g)];
    const units = [...new Set(metricUnits.map(m => /^(?:cm|cent)/.test(m[1]) ? "cm" : "mm"))];
    const otherUnits = /\b(?:in|as)\s+(?:(?:international|u\.?s\.?|survey)\s+)*(?:metres?|meters?|m|feet|foot|ft|inches?|yards?)\b(?!\s*(?:per|\/)\s*(?:seconds?|s|minutes?|min|hours?|h)\b)/.test(question);
    const rateUnit = /\b(?:centimetres?|centimeters?|cm|millimetres?|millimeters?|mm)\s*(?:per|\/)\s*(?:seconds?|s|minutes?|min|hours?|h)\b/.test(question);
    if (units.length !== 1 || otherUnits || rateUnit) return `${metres}; mixed or ambiguous requested length-unit conversion unsupported`;
    const unit = units[0], factor = unit === "cm" ? 100 : 1000;
    // AIS draft is encoded in decimetres and reference-point dimensions in
    // whole metres. Decimal formatting removes binary arithmetic artifacts;
    // it does not increase the resolution of the reported measurement.
    if (value != null) return `${Number((value * factor).toFixed(6))} ${unit} (${value} m; converted from the encoded AIS report)`;
    if (lower != null) return `${Number((lower * factor).toFixed(6))} ${unit} or greater (${metres}; converted source lower bound)`;
    return `unavailable in ${unit} (source value unavailable; no conversion inferred)`;
  }
  if (!/\b(?:in|as)\s+(?:(?:international|u\.?s\.?|survey)\s+)*(?:feet|foot|ft)\b/.test(question)) return metres;
  // Do not silently treat the historical U.S. survey foot as international feet.
  if (/\bsurvey\b/.test(question)) return `${metres}; requested survey-foot conversion unsupported`;
  if (/\b(?:feet|foot|ft)\s*(?:per|\/)\s*seconds?\b/.test(question) || /\b(?:in|as)\s+(?:metres?|meters?|centimetres?|centimeters?|cm|m|inches?|yards?)\b(?!\s*(?:per|\/)\s*(?:seconds?|s)\b)/.test(question)) {
    return `${metres}; mixed or ambiguous requested length-unit conversion unsupported`;
  }
  if (value != null) return `approximately ${r1(value / METRES_PER_FOOT)} ft (${value} m; international foot = 0.3048 m)`;
  // Round a lower bound down, never up into an unsupported stronger assertion.
  if (lower != null) return `${Math.floor(lower / METRES_PER_FOOT * 10) / 10} ft or greater (${metres}; international foot = 0.3048 m; converted lower bound rounded down)`;
  return "unavailable in ft (source value unavailable; no conversion inferred)";
}
function lengthFieldQuestion(question, field) {
  // Explicit coordinated fields can each request a different length unit.
  // Scope only complete, distinct, individually unit-qualified field clauses.
  // Shared trailing units, alternatives, negation and ambiguous duplication
  // retain the existing conservative whole-question formatting rules.
  const fields = [...question.matchAll(/\b(draught|draft|length|beam|width|dimensions)\b/g)];
  if (fields.length < 2 || /\b(?:not|except|excluding|instead|rather|or)\b/.test(question)) return question;
  const kind = word => /^(?:draught|draft)$/.test(word) ? "draught" : /^(?:beam|width)$/.test(word) ? "beam" : word;
  const clauses = fields.map((match, i) => ({kind: kind(match[1]),
    text: question.slice(match.index, fields[i + 1]?.index ?? question.length)}));
  if (["draught", "length", "beam"].some(kind => clauses.filter(clause =>
      clause.kind === kind || clause.kind === "dimensions" && kind !== "draught").length > 1)) return question;
  const unit = /\b(?:in|as)\s+(?:(?:international|u\.?s\.?|survey)\s+)*(?:metres?|meters?|m|centimetres?|centimeters?|cm|millimetres?|millimeters?|mm|feet|foot|ft)\b/;
  if (clauses.some(clause => !unit.test(clause.text))) return question;
  const matches = clauses.filter(clause => clause.kind === field || clause.kind === "dimensions" && field !== "draught");
  if (matches.length !== 1) return question;
  return matches[0].text;
}
function requestedRecordTimes(question) {
  // These are questions about the fetched provider records. They are not
  // historical-motion, arrival-time or AIS EPFS UTC-second queries. An
  // unqualified record-time request gets both timestamps, explicitly labelled.
  const requested = /\b(?:how old|age|freshness|last updated|last seen|last received)\b/.test(question) ||
    /\b(?:record|observation|position|location|metadata|telemetry|data)\s+timestamps?\b|\btimestamps?\s+(?:of|for)\b/.test(question);
  const recordSubject = /\b(?:metadata|position|location|observation|record|report|telemetry|data)\b/.test(question) || /\blast (?:seen|received)\b/.test(question);
  if (!requested || !recordSubject || !isInformationRequest(question)) return {location: false, metadata: false};
  const metadata = /\b(?:metadata|draught|draft|length|beam|dimensions|destination|eta|imo|call[\s-]*sign)\b/.test(question);
  const location = /\b(?:position|location|observation|speed|sog|course|cog|heading|navstat|raim|rot|utc second)\b/.test(question);
  return {location: location || !metadata, metadata: metadata || !location};
}
function recordTimeText(label, timestamp, age, freshness, limitSeconds, asOf) {
  const ageText = age == null ? "age unavailable" : age < 0
    ? `timestamp ${Number((-age).toFixed(3))} seconds ahead of the answer clock`
    : `age ${Number(age.toFixed(3))} seconds`;
  return `provider ${label} record timestamp ${timestamp || "unavailable"}; ${ageText} at answer time ${asOf}; freshness ${freshness} under the declared ${limitSeconds}-second policy (not an independent accuracy or timeliness guarantee)`;
}
function requestedMph(question) {
  // Information-only conversion. Never turn a mph proposition into a supported
  // comparison, or confuse international statute miles with nautical/survey miles.
  return isInformationRequest(question) &&
    /\b(?:speed|sog|how fast)\b/.test(question) &&
    /\b(?:in|as)\s+(?:mph|mi\/h|miles?\s+per\s+hour)\b/.test(question) &&
    !/\b(?:nautical|survey)\b/.test(question);
}
function requestedBearingRadians(question, allowNewUnitConversions = true) {
  // Convert an explicitly requested angle, not an angular rate. Information
  // requests do not become verifiable bearing predicates through conversion.
  return isInformationRequest(question) && /\b(?:heading|course|cog)\b/.test(question) &&
    (/\b(?:in|as)\s+(?:radians?|rad)\b(?!\s*(?:\/|per\b))/.test(question) ||
      (allowNewUnitConversions && /\b(?:in|as)\s+(?:degrees?|deg|°)\s+(?:and|or)\s+(?:radians?|rad)\b(?!\s*(?:\/|per\b))/.test(question)));
}
function bearingRadiansText(degrees) {
  if (degrees == null) return "unavailable in rad (source angle unavailable; no substitute inferred)";
  return `approximately ${Number((degrees * DEG_TO_RAD).toFixed(6))} rad (${degrees} degrees; converted from the encoded AIS report)`;
}
function requestedTurnUnit(question, out) {
  // A rate is not a heading angle. Consume one whole source-field retrieval;
  // never discard an attached predicate, place, time, exclusion or second field.
  const escape = value => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  const identities = [`(?:(?:vessel|ship)\\s+)?(?:MMSI\\s*[:#]?\\s*)?${out.mmsi}`];
  if (out.imo) identities.push(`IMO\\s*(?:number\\s*)?[:#-]?\\s*${out.imo}`);
  if (out.call_sign) identities.push(`call[\\s-]*sign\\s*(?:[:=#]\\s*)?${escape(out.call_sign)}`);
  if (out.vessel_name) {
    const name = escape(out.vessel_name);
    identities.push(`(?:(?:vessel|ship|MV|MS)\\s+)?(?:${name}|"${name}"|'${name}'|“${name}”)`);
  }
  const start = "^\\s*(?:please\\s+)?(?:(?:can|could|would)\\s+you\\s+(?:please\\s+)?)?(?:what\\s+is|show|report|get|provide|retrieve|fetch|give)\\s+(?:(?:the|latest|current|reported|self-reported|source-reported|AIS)\\s+)*(?:rate\\s+of\\s+turn|turn\\s+rate|ROT)";
  const unit = "(?:in|as)\\s+(radians?|rad|degrees?|deg|°)\\s*(?:per\\s+|/\\s*)(seconds?|secs?|s|minutes?|mins?|min|hours?|hrs?|h)";
  const identity = `(?:for|of)\\s+(?:${identities.join("|")})`;
  const tail = "\\s*[?.!]*\\s*$";
  const match = String(question).match(new RegExp(`${start}\\s+${unit}(?:\\s+${identity})?${tail}`, "i")) ||
    String(question).match(new RegExp(`${start}\\s+${identity}\\s+${unit}${tail}`, "i"));
  if (!match) return null;
  const angle = /^rad/i.test(match[1]) ? "rad" : "deg";
  const period = /^(?:s|sec|second)/i.test(match[2]) ? "second" : /^h/i.test(match[2]) ? "hour" : "minute";
  // The established deg/min path is an exact compatibility control.
  if (angle === "deg" && period === "minute") return null;
  return {angle, period, factor: (angle === "rad" ? DEG_TO_RAD : 1) * (period === "second" ? 1 / 60 : period === "hour" ? 60 : 1)};
}
function turnUnitText(unit, v, out) {
  const numeric = v.turn.encoding === "sensor_encoded" && Number.isFinite(v.turn.degreesPerMinute);
  const value = numeric ? v.turn.degreesPerMinute * unit.factor : null;
  out[`rate_of_turn_${unit.angle}_per_${unit.period}`] = value;
  const scope = "Unit conversion of the approximate decoded AIS ROT sensor code, not increased measurement resolution or independently measured physical motion. Unavailable and special +/-127 codes have no numeric conversion.";
  out.turn_unit_conversion = {input_unit: "deg/min", requested_unit: `${unit.angle}/${unit.period}`, factor: unit.factor,
    source_url: "https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b8", scope};
  return numeric
    ? `reported rate of turn approximately ${Number(value.toPrecision(6))} ${unit.angle}/${unit.period} (${Number(v.turn.degreesPerMinute.toPrecision(6))} degrees/minute; ${v.turn.direction}; raw AIS ROT ${v.raw.rot}; quantized sensor-code decoding and unit conversion, not an independent motion measurement)`
    : `${v.turn.text}; numeric rate in ${unit.angle}/${unit.period} unavailable; no numeric conversion inferred`;
}
function generalTelemetryReport(question, v) {
  // A complete generic information request asks for the intent's core AIS
  // fields, not just the historical position/speed recap. Keep field-specific,
  // qualified and verification requests on their existing paths. Identity
  // consistency has already been checked by resolveMmsi.
  if (!isInformationRequest(question)) return false;
  const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  const identities = ["(?:mmsi\\s*[:#]?\\s*)?" + v.mmsi];
  if (v.name) identities.push(`(?:vessel\\s+|ship\\s+)?["“]?${escape(v.name.toLowerCase())}["”]?`);
  const command = "(?:report|show|get|provide|retrieve|fetch|give|list|what\\s+(?:is|are))";
  const modifiers = "(?:(?:the|latest|current|source-reported|self-reported|reported|ais|vessel|ship)\\s+)*";
  return new RegExp(`^\\s*(?:please\\s+)?${command}\\s+${modifiers}telemetry\\s+(?:for|of)\\s+(?:${identities.join("|")})\\s*[?.!]*\\s*$`).test(question);
}
function completeTelemetrySummary(v, out, speed, location) {
  // General reports use only existing normalized source fields. Keep location
  // and metadata clocks distinct, the AIS ETA year unknown, and missing/saturated
  // readings explicit. No source call, verification policy or confidence changes.
  const identity = `${v.name || "Vessel"} (MMSI ${v.mmsi}; IMO ${out.imo ?? "unavailable"}; call sign ${v.callSign || "unavailable"}; ${out.ship_type || "ship type unavailable"})`;
  const motion = v.inCoverage
    ? `Position ${location} (decimal degrees); speed over ground ${speed}; true heading ${v.heading == null ? "unavailable" : `${v.heading} degrees`}; course over ground ${v.cog == null ? "unavailable" : `${v.cog} degrees`}; navigational status ${out.navigational_status} (AIS code ${v.navStat ?? "unavailable"}). Location observed ${v.at || "time unavailable"} (${out.freshness}; 15-minute policy).`
    : `No usable AIS location returned in the default 24-hour window; no position, motion or vessel absence inferred.`;
  const metadata = `Self-reported draught ${reportedLengthText(v.draughtM, v.draughtAtLeastM, "")}; AIS length ${reportedLengthText(v.lengthM, v.lengthAtLeastM, "")}, beam ${reportedLengthText(v.beamM, v.beamAtLeastM, "")}; destination ${v.destination || "unavailable"}; ETA ${v.eta?.text || "unavailable (AIS supplies no year)"}. Metadata observed ${v.metadataAt || "time unavailable"} (${out.metadata_freshness}; six-hour policy). ETA is an estimate, not a verified arrival; dimensions are AIS reference-point sums, not independently measured hull dimensions.`;
  return `Fintraffic AIS report: ${identity}. ${motion} ${metadata} Sources: ${v.sourceUrl}; ${v.metadataUrl}. Fintraffic / digitraffic.fi (CC BY 4.0); normalized and units converted. Single-provider, self-reported AIS, not independent vessel verification.`;
}
function unsupportedInformationTime(raw, v) {
  // These endpoints fetch latest records, not a historical track or forecast.
  // A retrieval verb must not discard an explicit day constraint. Limit this
  // check to complete day-qualified motion/position requests; an AIS ETA is a
  // reported estimate and is not itself a request for future measured motion.
  let question = informationRequestText(raw);
  if (question == null) return null;
  for (const identity of [v.name, v.callSign]) {
    if (!identity) continue;
    const escaped = identity.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    question = question.replace(new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`, "gu"), "$1 ");
  }
  if (!/\b(?:where|telemetry|position|location|coordinates|latitude|longitude|speed|sog|heading|course|cog|navigational status|navigation status|navstat|rate of turn|turn rate|rot)\b/.test(question)) return null;
  const day = question.match(/\b(yesterday|tomorrow)\s*[?.!]*\s*$/);
  // Preserve the established single-day response and metadata-only exemptions.
  if (day && !/\b(?:eta|estimated (?:time of )?arrival|destination|timestamp|age|freshness)\b/.test(question)) return day[1];
  // A requested observation at a date, clock time or relative interval cannot
  // be supplied by the latest-record endpoints. Recognize the expressed time,
  // never compute or invent a historical/future position. Erased identities
  // above prevent a provider vessel name from becoming a temporal qualifier.
  // ETA/age-only requests do not select this motion/position path.
  if (!/\bwhere\b|\b(?:telemetry|coordinates|latitude|longitude|speed|sog|heading|course|cog|navigational status|navigation status|navstat|rate of turn|turn rate|rot)\b|\b(?:position|location)\b(?![\s-]+(?:accuracy|fixing))/.test(question)) return null;
  const months = "(?:january|february|march|april|may|june|july|august|september|october|november|december)";
  const quantity = "(?:\\d+(?:\\.\\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|a|an)";
  const patterns = [
    /\b(?:yesterday|tomorrow)(?:\s+(?:morning|afternoon|evening|night))?(?:\s+at\s+(?:noon|midnight|\d{1,2}:\d{2}(?:\s*(?:utc|gmt|am|pm))?))?\b/,
    /\b(?:last|next|previous)\s+(?:hour|day|week|month|year|night|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/,
    new RegExp(`\\b${quantity}\\s+(?:seconds?|minutes?|hours?|days?|weeks?|months?|years?)\\s+(?:ago|from now|earlier|later)\\b`),
    /\b(?:on|at|for|during|as of)\s+\d{4}-\d{2}-\d{2}(?:t\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:z|[+-]\d{2}:\d{2})?)?\b/,
    new RegExp(`\\b(?:on|at|for|during|as of)\\s+(?:${months}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?|\\d{1,2}(?:st|nd|rd|th)?\\s+${months}(?:\\s+\\d{4})?)\\b`),
    /\b(?:at|as of)\s+(?:noon|midnight|\d{1,2}:\d{2}(?:\s*(?:utc|gmt|am|pm))?)\b/
  ];
  for (const pattern of patterns) {
    const match = question.match(pattern);
    if (match) return match[0];
  }
  return null;
}
function requestedFuelConsumption(raw, v) {
  // The fetched Fintraffic AIS location and metadata schemas expose no fuel
  // consumption field. Report that limitation rather than substitute speed,
  // draught or a modelled consumption estimate. This is not a worldwide claim
  // about every AIS extension or other provider's data.
  let question = informationRequestText(raw);
  if (question == null) return false;
  for (const identity of [v.name, v.callSign]) {
    if (!identity) continue;
    const escaped = identity.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    question = question.replace(new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`, "gu"), "$1 ");
  }
  return /\bfuel[\s-]+(?:burn(?:[\s-]+rate)?|consumption(?:[\s-]+rate)?)\b/.test(question);
}
function buildAnswer(v, raw, completeSingleVesselRecap = false, allowNewUnitConversions = true) {
  // Normalize before claim assessment. A special SOG value must never erase
  // other valid source fields or overwrite an unrelated predicate's verdict.
  if (v.raw.sog === 102.2) v = {...v, sog: null, sogLowerBound: 102.2};
  const now = Date.now();
  const base = {intent: INTENT, mmsi: v.mmsi, source: "Fintraffic Digitraffic marine AIS",
    source_url: v.sourceUrl, attribution: CREDIT, as_of: new Date(now).toISOString(),
    independently_verified: false, verification_scope: "Single-provider AIS report; AIS may be inaccurate or spoofed."};
  if (!v.inCoverage && !v.metadataAvailable) return {...base, verdict: "Not in coverage", in_coverage: false, confidence: 0,
    metadata_available: false, metadata_error: v.metadataError,
    ...(isInformationRequest(raw) && asksPositionFixType(raw) ? {
      position_fix_type_code: null, position_fix_type: null,
      position_fix_scope: "Static AIS metadata device type, not a current working fix or independent position verification."
    } : {}),
    summary: `No usable AIS location for MMSI ${v.mmsi} was returned in Digitraffic's default 24-hour window. This does not establish the vessel's location, status, or absence.${isInformationRequest(raw) && asksPositionFixType(raw) ? " Requested electronic position fixing device type unavailable: no vessel metadata was retrieved." : ""}${Object.values(requestedRecordTimes(String(raw || "").toLowerCase())).some(Boolean) ? " Requested provider record timestamps and ages unavailable: neither location nor vessel metadata was retrieved. The answer time is not a source observation timestamp." : ""}`};
  const age = v.at ? (now - Date.parse(v.at)) / 1000 : null;
  const freshness = age == null ? "unknown" : age < -60 ? "future" : age > FRESH_MS / 1000 ? "stale" : "fresh";
  const metadataAge = v.metadataAt ? (now - Date.parse(v.metadataAt)) / 1000 : null;
  // A separate, declared six-hour policy for self-reported voyage metadata.
  // Fresh position messages do not make an old destination report current.
  const metadataFreshness = metadataAge == null ? "unknown" : metadataAge < -60 ? "future" : metadataAge > 21600 ? "stale" : "fresh";
  v = {...v, metadataFreshness};
  const claim = verifyClaim(raw, v);
  const claimUsesMetadata = ["reported_draught", "reported_destination", "reported_call_sign", "reported_dimensions"].includes(claim?.comparison_kind);
  const claimFreshness = claimUsesMetadata ? metadataFreshness : freshness;
  if (claim && claimFreshness !== "fresh") {
    claim.verdict = "Unverifiable";
    claim.reason = claimUsesMetadata
      ? `No current claim assessment: voyage metadata freshness is ${metadataFreshness} under the six-hour metadata policy. ${claim.reason}`
      : `No current claim assessment: observation freshness is ${freshness}. ${claim.reason}`;
  }
  const label = `${v.name || "Vessel"} (MMSI ${v.mmsi})`;
  const location = v.lat != null && v.lon != null ? `${v.lat}, ${v.lon}` : "an unavailable position";
  const speed = v.sogLowerBound != null ? `${v.sogLowerBound} knots or greater (saturated reading, not a precise speed)` : v.sog == null ? "speed unavailable (AIS sentinel or invalid value)" : `${v.sog} knots (${r1(v.sog * KN_TO_KMH)} km/h)`;
  const nav = NAV_STATUS[v.navStat] || "unavailable";
  const noPosition = `No usable AIS location for MMSI ${v.mmsi} was returned in Digitraffic's default 24-hour window. This does not establish the vessel's location, status, or absence.`;
  const telemetry = v.inCoverage ? `${label}: AIS position ${location}; ${speed}; reported status ${nav}${v.cog == null ? "" : `; course ${v.cog} degrees`}${v.destination ? `; reported destination ${v.destination}` : ""}; observed ${v.at || "time unavailable"} (${freshness}).` : noPosition;
  const warnings = [];
  if (v.raw.sog === 102.3) warnings.push("AIS SOG 102.3 means unavailable, not 102.3 knots.");
  if (v.raw.sog === 102.2) warnings.push("AIS SOG 102.2 denotes 102.2 knots or greater; not a precise speed.");
  if (v.raw.cog === 360) warnings.push("AIS COG 360 means unavailable.");
  if (v.raw.heading === 511) warnings.push("AIS heading 511 means unavailable.");
  if (v.imo != null && validImo(v.imo) == null) warnings.push("Provider IMO value is not a valid seven-digit IMO checksum; omitted from normalized IMO.");
  if (v.metadataError) warnings.push("Vessel metadata unavailable: " + v.metadataError);
  if (v.metadataTextErrors?.length) warnings.push(`Invalid AIS metadata text ignored: ${v.metadataTextErrors.join(", ")}.`);
  if (freshness !== "fresh") warnings.push("Observation does not support a current verification under the 15-minute freshness policy.");
  if (v.destination && metadataFreshness !== "fresh") warnings.push("Destination is self-reported voyage metadata, not a current route verification; its metadata freshness is " + metadataFreshness + ".");
  const out = {...base, verdict: claim?.verdict || (v.inCoverage ? "Reported" : "Not in coverage"), in_coverage: v.inCoverage,
    metadata_available: v.metadataAvailable, metadata_error: v.metadataError,
    position_fix_type_code: v.positionFix.code, position_fix_type: v.positionFix.type,
    position_fix_scope: "Static AIS metadata device type, not a current working fix, satellite count, measured accuracy or independent position verification.",
    latitude: v.lat, longitude: v.lon, speed_over_ground_knots: v.sog, speed_knots: v.sog,
    speed_kmh: v.sog == null ? null : v.sog * KN_TO_KMH,
    speed_mps: v.sog == null ? null : v.sog * KN_TO_MPS,
    course_over_ground_deg: v.cog == null ? null : Math.round(v.cog) % 360,
    course_over_ground_degrees: v.cog, heading_deg: v.heading,
    navigational_status: nav, navigational_status_code: v.navStat,
    vessel_name: v.name, ship_type: shipTypeWord(v.shipType), destination: v.destination,
    imo: validImo(v.imo), draught_m: v.draughtM, draught_at_least_m: v.draughtAtLeastM,
    call_sign: v.callSign, reported_eta: v.eta,
    eta_scope: "Self-reported AIS arrival estimate, not an observed arrival or guaranteed schedule; AIS supplies no year.",
    length_m: v.lengthM, length_at_least_m: v.lengthAtLeastM,
    beam_m: v.beamM, beam_at_least_m: v.beamAtLeastM,
    dimensions_scope: "Sum of reported distances from the AIS position reference point; not independently measured hull dimensions.",
    observed_at: v.at, observation_age_seconds: age, freshness, freshness_limit_seconds: FRESH_MS / 1000,
    metadata_observed_at: v.metadataAt, metadata_source_url: v.metadataUrl,
    metadata_age_seconds: metadataAge, metadata_freshness: metadataFreshness, metadata_freshness_limit_seconds: 21600,
    position_accuracy_flag: v.positionAccuracy, raim_flag: v.raim,
    rate_of_turn_deg_per_min: v.turn.degreesPerMinute,
    rate_of_turn_direction: v.turn.direction, rate_of_turn_encoding: v.turn.encoding,
    rate_of_turn_scope: "Approximate decoding of the quantized, source-reported AIS ROT code; special +/-127 numeric thresholds are not asserted.",
    ais_utc_second: v.aisTimestamp.second, ais_positioning_system_mode: v.aisTimestamp.mode,
    ais_timestamp_scope: "Source AIS EPFS UTC-second/mode field, not a complete date or the provider location-record timestamp.",
    raw_ais: v.raw, warnings,
    confidence: freshness === "fresh" && v.sog != null && v.lat != null && v.lon != null ? 0.95 : 0,
    confidence_scope: "Compatibility field: completeness/freshness policy, not probability of independent truth.",
    claim: claim || null, summary: claim ? `${claim.verdict} against AIS only. ${claim.reason} ${telemetry}` : telemetry};
  if (v.raw.sog === 102.2) {
    out.speed_at_least_knots = 102.2;
  }
  if (["reported_bearing", "reported_coordinates", "unsupported_qualified_predicate"].includes(out.claim?.comparison_kind)) {
    out.summary = `${label}: ${out.claim.verdict} against AIS only. ${out.claim.reason} Provider location record observed ${v.at || "time unavailable"} (${freshness}).`;
  }
  if (claimUsesMetadata) {
    out.summary = `${label}: ${claim.verdict} against AIS voyage metadata only. ${claim.reason} Provider metadata record observed ${v.metadataAt || "time unavailable"} (${metadataFreshness}; six-hour freshness policy).`;
  }
  if (claim?.request_text) {
    // Answer the stated proposition directly. Its evidence is in claim.reason;
    // unrelated location, destination or motion fields remain in the structured
    // report rather than obscuring the specific verification request.
    out.summary = claimUsesMetadata
      ? `${label}: ${claim.verdict} against AIS voyage metadata only. Assessed claim: "${claim.assessed_text}". ${claim.reason} Provider metadata record observed ${v.metadataAt || "time unavailable"} (${metadataFreshness}; six-hour freshness policy).`
       : `${label}: ${claim.verdict} against AIS only. Assessed claim: "${claim.assessed_text}". ${claim.reason} Provider location record observed ${v.at || "time unavailable"} (${freshness}).`;
  }
  if (claim?.normalized_speed_expression) {
    // The signal must expose the actual threshold and the original unit wording,
    // not merely say "the requested comparison" or round a speed to one decimal.
    out.summary = `${label}: ${claim.verdict} against AIS only. Assessed claim: "${claim.assessed_text || claim.requested_text}". ${claim.reason} Provider location record observed ${v.at || "time unavailable"} (${freshness}).`;
  }
  if (claim?.comparison_kind === "reported_speed_relation") {
    out.summary = `${label}: ${claim.verdict} against AIS only. Assessed claim: "${claim.assessed_text || claim.text}". ${claim.reason} Provider location record observed ${v.at || "time unavailable"} (${freshness}).`;
  }
  // The registered signal is summary. Include the requested value, evidence
  // timestamp and source there, rather than leaving scored answers incomplete.
  const question = informationRequestText(raw) ?? String(raw || "").toLowerCase();
  const asksFuelConsumption = requestedFuelConsumption(raw, v);
  const asksGeneralTelemetry = generalTelemetryReport(question, v);
  // Use the same requested-field recognition for values and provenance. AIS
  // abbreviations and coordinate names must not disappear when metadata makes
  // the summary use the focused information report instead of the broad recap.
  const asksCourse = asksGeneralTelemetry || /\b(?:course|cog)\b/.test(question);
  const asksHeading = asksGeneralTelemetry || /\bheading\b/.test(question);
  const asksBearingRadians = requestedBearingRadians(question, allowNewUnitConversions);
  if (asksBearingRadians) {
    if (asksHeading) out.heading_rad = v.heading == null ? null : v.heading * DEG_TO_RAD;
    if (asksCourse) out.course_over_ground_rad = v.cog == null ? null : v.cog * DEG_TO_RAD;
    out.bearing_conversion_scope = "Reported angle converted from degrees using pi/180 rad per degree; no increased measurement resolution or independent verification. True heading and course over ground are distinct.";
    out.bearing_conversion_source_url = "https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b8";
  }
  const asksSpeed = asksGeneralTelemetry || /\b(?:speed|fast|knots|km\/h|m\/s|sog|stw)\b/.test(question);
  const asksMetresPerSecond = /\bm\/s\b|\bmet(?:re|er)s?\s+(?:per|\/)\s+seconds?\b/.test(question);
  const asksMph = requestedMph(question);
  if (asksMph) {
    out.speed_mph = v.sog == null ? null : v.sog * KN_TO_MPH;
    if (v.sogLowerBound != null) out.speed_at_least_mph = v.sogLowerBound * KN_TO_MPH;
    out.speed_mph_scope = "Speed over ground converted from reported AIS knots using international statute miles (1609.344 m) and nautical miles (1852 m); no increased measurement resolution or independent verification.";
    out.speed_conversion_source_url = "https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b8";
  }
  const asksThroughWater = /\b(?:speed\s+(?:through|in)\s+(?:the\s+)?water|stw)\b/.test(question);
  const asksPosition = asksGeneralTelemetry || /\bwhere\b|\b(?:position|location)\b(?![\s-]+(?:accuracy|fixing))|\b(?:latitude|longitude|lat|lon|lng|coordinates)\b/.test(question);
  const asksLocationRecord = /\bheading\b/.test(question) || asksCourse || asksSpeed || asksPosition;
  const requested = [];
  let requestedMetadata = false;
  let requestedSensor = false;
  if (isInformationRequest(question)) {
    if (asksFuelConsumption) {
      out.fuel_consumption = null;
      out.fuel_consumption_available = false;
      out.fuel_consumption_scope = "No fuel burn or consumption field in the queried Fintraffic AIS location and vessel metadata endpoints; no consumption estimate inferred from motion or dimensions.";
      requested.push("fuel burn / fuel consumption unavailable in the queried Fintraffic AIS location and vessel metadata endpoints; no consumption estimate inferred from speed, draught or dimensions");
    }
    const recordTimes = requestedRecordTimes(question);
    if (recordTimes.metadata) {
      requestedMetadata = true;
      requested.push(recordTimeText("AIS metadata", v.metadataAt, metadataAge, metadataFreshness, 21600, out.as_of));
    }
    if (recordTimes.location) {
      requestedSensor = true;
      requested.push(recordTimeText("AIS location", v.at, age, freshness, FRESH_MS / 1000, out.as_of));
    }
    const metadata = [];
    if (asksPositionFixType(question)) {
      metadata.push(`self-reported electronic position fixing device type ${v.positionFix.type || "unavailable"} (AIS posType code ${v.positionFix.code ?? "unavailable"}); static metadata, not proof of a current working fix or independent positioning accuracy`);
    }
    if (/\bcall[\s-]*sign\b/.test(question)) metadata.push(`reported call sign ${v.callSign || "unavailable"}`);
    if (/\bimo\b/.test(question)) metadata.push(out.imo == null ? "valid IMO number unavailable (raw provider value is absent or fails the seven-digit checksum; no identity inferred)" : `reported IMO number ${out.imo}`);
    if (/\b(?:ship|vessel)\s+type\b|\btype of (?:ship|vessel)\b/.test(question)) metadata.push(`reported ship type ${out.ship_type || "unavailable"} (AIS code ${v.shipType ?? "unavailable"})`);
    if (asksGeneralTelemetry || /\bdra(?:u|f)ght\b|\bdraft\b/.test(question)) {
      const draught = reportedLengthText(v.draughtM, v.draughtAtLeastM, lengthFieldQuestion(question, "draught"));
      metadata.push(/\bair[\s-]+dra(?:ught|ft)\b/.test(question)
        ? `air draft unavailable in the queried API; self-reported AIS underwater draught ${draught} is not a substitute for air draft`
        : `self-reported draught ${draught}`);
    }
    if (/\blength\b|\bdimensions\b/.test(question)) metadata.push(`reported AIS length ${reportedLengthText(v.lengthM, v.lengthAtLeastM, lengthFieldQuestion(question, "length"))}`);
    if (/\bbeam\b|\bwidth\b|\bdimensions\b/.test(question)) metadata.push(`reported AIS beam ${reportedLengthText(v.beamM, v.beamAtLeastM, lengthFieldQuestion(question, "beam"))}`);
    if (/\beta\b|\bestimated (?:time of )?arrival\b/.test(question)) metadata.push(`self-reported ETA ${v.eta?.text || "unavailable"}; this is not a verified arrival time`);
    if (metadata.length) {
      requestedMetadata = true;
      requested.push(...metadata, `metadata observed ${v.metadataAt || "time unavailable"} (${metadataFreshness})`);
    }
    if (asksGeneralTelemetry || /\bdestination\b/.test(question)) {
      requested.push(`self-reported AIS destination ${v.destination || "unavailable"}; metadata observed ${v.metadataAt || "time unavailable"} (${metadataFreshness})`);
      if (!v.inCoverage) requestedMetadata = true;
    }
    if (asksBearingRadians) requestedSensor = true;
    if (asksHeading) requested.push(`true heading ${asksBearingRadians ? bearingRadiansText(v.heading) : v.heading == null ? "unavailable" : `${v.heading} degrees`} (separate from course over ground)`);
    if (asksCourse) requested.push(`course over ground ${asksBearingRadians ? bearingRadiansText(v.cog) : v.cog == null ? "unavailable" : `${v.cog} degrees`}`);
    if (asksSpeed || asksMph) {
      let requestedSpeed = v.raw.sog === 102.2 ? "102.2 knots or greater (saturated reading)" : speed;
      if (asksMetresPerSecond) requestedSpeed = out.speed_mps == null ? "unavailable as a precise m/s value" : `${Number(out.speed_mps.toFixed(3))} m/s (${v.sog} knots; converted from AIS SOG)`;
      if (asksMph) {
        const mph = out.speed_mph != null
          ? `${Number(out.speed_mph.toFixed(3))} mph (${v.sog} knots; international statute miles per hour, converted from AIS SOG)`
          : out.speed_at_least_mph != null
            ? `${Math.floor(out.speed_at_least_mph * 1e6) / 1e6} mph or greater (102.2 knots or greater; saturated AIS SOG, converted lower bound rounded down)`
            : "unavailable in mph (source SOG unavailable; no conversion inferred)";
        requestedSpeed = asksMetresPerSecond ? `${mph}; ${requestedSpeed}` : mph;
      }
      if (asksThroughWater) {
        requested.push("speed through water unavailable in the queried API; AIS speed over ground is not a substitute for speed through water");
      }
      requested.push(`speed over ground ${requestedSpeed}`);
    }
    if (asksPosition) requested.push(`reported latitude ${v.lat ?? "unavailable"}, longitude ${v.lon ?? "unavailable"} (decimal degrees)`);
    if (/\brate of turn\b|\bturn rate\b|\brot\b/.test(question)) {
      requestedSensor = true;
      const turnUnit = allowNewUnitConversions ? requestedTurnUnit(question, out) : null;
      requested.push(turnUnit ? turnUnitText(turnUnit, v, out) : v.turn.text);
    }
    if (/\b(?:position|positional) accuracy\b|\bposacc\b/.test(question)) {
      requestedSensor = true;
      requested.push(`source-reported position accuracy flag ${v.positionAccuracy == null ? "unavailable" : `${v.positionAccuracy} (${v.positionAccuracy ? "high" : "low"})`}; not an independently measured position error`);
    }
    if (/\braim\b|\breceiver autonomous integrity monitoring\b/.test(question)) {
      requestedSensor = true;
      requested.push(`source-reported RAIM flag ${v.raim == null ? "unavailable" : `${v.raim} (receiver autonomous integrity monitoring ${v.raim ? "in use" : "not in use"})`}`);
    }
    if (/\butc second\b|\b(?:epfs|positioning system)\b/.test(question)) {
      requestedSensor = true;
      requested.push(`AIS EPFS UTC second ${v.aisTimestamp.second ?? "unavailable"} (raw AIS timestamp code ${v.raw.timestamp ?? "unavailable"}); reported positioning system mode ${v.aisTimestamp.mode}; only a second within a minute or a mode code, not a complete timestamp`);
    }
    // Explicit AIS/provider field names denote the navigation-status report.
    // Unqualified "status" can refer to other vessel state and stays ambiguous.
    if (asksGeneralTelemetry || /\b(?:(?:navigational|navigation|ais) status(?: code)?|navstat)\b/.test(question)) {
      requestedSensor = true;
      requested.push(`self-reported AIS navigational status ${nav} (code ${v.navStat ?? "unavailable"}); not inferred from speed`);
    }
  }
  const direct = requested.length ? `${label}: ${requested.join("; ")}.` : "";
  const fuelOnly = asksFuelConsumption && requested.length === 1;
  if (direct) {
    // Metadata questions should answer those fields directly, rather than
    // burying them in a second unrelated position/speed report.
    out.summary = requestedMetadata ? direct : (requestedSensor || asksMph || asksFuelConsumption || (asksSpeed && (asksMetresPerSecond || asksThroughWater)))
      ? `${direct} Provider location record observed ${v.at || "time unavailable"} (${freshness}).`
      : direct + " " + out.summary;
    if (!v.inCoverage && requestedMetadata) {
      out.verdict = "Reported";
      out.summary += ` ${noPosition} Only the timestamped metadata above is reported, not current telemetry or an independently verified route.`;
    }
    if (requestedMetadata && (requestedSensor || asksLocationRecord)) {
      out.summary += ` Position observation ${v.at || "time unavailable"} (${freshness}); ${v.sourceUrl}.`;
    }
  }
  if (direct && wantsIdentityCrossCheck(raw)) {
    // A mixed information/comparison request needs one complete report of the
    // requested fields, not both that report and an unrelated telemetry recap.
    // The structured answer still carries every normalized observation.
    out.summary = direct;
    if (!requestedMetadata || requestedSensor || asksLocationRecord) {
      out.summary += ` Position observation ${v.at || "time unavailable"} (${freshness}); ${v.sourceUrl}.`;
    }
    if (!v.inCoverage && requestedMetadata) {
      out.summary += ` ${noPosition} Only timestamped metadata is reported, not current telemetry.`;
    }
  }
  if (completeSingleVesselRecap && !direct && !claim && v.inCoverage) {
    // The YAML permits an MMSI/name without a question. Its default report,
    // and information requests that use the same broad recap, must not lose
    // core telemetry or attach the location clock to voyage metadata. Reuse
    // only normalized source values; keep focused reports and claims unchanged.
    out.summary = `${label}: AIS position ${location}; speed over ground ${speed}; true heading ${v.heading == null ? "unavailable" : `${v.heading} degrees`} (separate from course over ground); course over ground ${v.cog == null ? "unavailable" : `${v.cog} degrees`}; self-reported AIS navigational status ${nav} (code ${v.navStat ?? "unavailable"}); self-reported draught ${reportedLengthText(v.draughtM, v.draughtAtLeastM, "")}; self-reported AIS destination ${v.destination || "unavailable"}. Provider location record observed ${v.at || "time unavailable"} (${freshness}; 15-minute policy). Provider metadata record observed ${v.metadataAt || "time unavailable"} (${metadataFreshness}; six-hour policy); ${v.metadataUrl}. Draught and destination are voyage metadata, not independently measured draught or a verified route.`;
  }
  if (fuelOnly) {
    out.verdict = "Unverifiable";
    out.confidence = 0;
    out.summary = `${label}: fuel burn / fuel consumption unavailable. The queried Fintraffic AIS location and vessel metadata endpoints contain no fuel consumption field; no rate, total or unit conversion was inferred from speed, draught or dimensions. Other structured fields are source-reported AIS context, not fuel evidence.`;
  }
  out.summary += ` Evidence: Fintraffic / digitraffic.fi (CC BY 4.0), ${requestedMetadata || claimUsesMetadata ? v.metadataUrl : v.sourceUrl}. AIS reports are not independent vessel verification.`;
  if (asksFuelConsumption) out.summary += ` Fuel availability scope: ${v.sourceUrl}; ${v.metadataUrl}.`;
  if (!requestedMetadata && ((claim && /destination|bound for|headed|going to|sailing to|route to/.test(question)) || (direct && /destination/.test(question)))) {
    out.summary += ` Metadata source: ${v.metadataUrl}; observed ${v.metadataAt || "time unavailable"} (${metadataFreshness}).`;
  }
  if (completeSingleVesselRecap && !claim && (!String(raw || "").trim() || asksGeneralTelemetry)) {
    out.summary = completeTelemetrySummary(v, out, speed, location);
  }
  const unsupportedDay = unsupportedInformationTime(raw, v);
  if (unsupportedDay) {
    out.verdict = "Unverifiable";
    out.confidence = 0;
    out.requested_time_supported = false;
    if (unsupportedDay === "yesterday" || unsupportedDay === "tomorrow") out.requested_day = unsupportedDay;
    else out.requested_time_expression = unsupportedDay;
    out.latest_report_summary = out.summary;
    out.summary = `${label}: Unverifiable for ${unsupportedDay}. The queried AIS endpoints provide latest records, not the requested historical track or forecast; no position or motion for ${unsupportedDay} was verified. Latest provider location record observed ${v.at || "time unavailable"}; metadata observed ${v.metadataAt || "time unavailable"}. The structured telemetry and latest_report_summary are only that latest retrieved report, not an answer for ${unsupportedDay}. Evidence: Fintraffic / digitraffic.fi (CC BY 4.0), ${v.sourceUrl}; ${v.metadataUrl}. AIS reports are not independent vessel verification.`;
    if (out.requested_time_expression) {
      out.summary = `${label}: Unverifiable for the requested time "${unsupportedDay}". The queried AIS endpoints provide latest records, not the requested historical track or forecast; no position or motion at the requested time was verified. Latest provider location record observed ${v.at || "time unavailable"}; metadata observed ${v.metadataAt || "time unavailable"}. The structured telemetry and latest_report_summary are only that latest retrieved report, not an answer at the requested time. Evidence: Fintraffic / digitraffic.fi (CC BY 4.0), ${v.sourceUrl}; ${v.metadataUrl}. AIS reports are not independent vessel verification.`;
    }
  }
  return out;
}
function areaRequest(raw) {
  // Only a complete, explicit information request can select the area route.
  // Never convert a claim about a ship/port/absence into a fleet report.
  const number = "[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)";
  // Commands and complete information questions request the same regional AIS
  // reports. Plural "vessels/ships" denotes records in this source, not a claim
  // of physical presence. Keep the entire spatial expression mandatory and
  // anchored; never strip verification, negation, time or identity constraints.
  const records = "(?:vessels|ships|(?:vessel|ship)\\s+(?:telemetry|locations|positions|reports|records))";
  const command = `(?:report|list|show|get|provide|retrieve|fetch)\\s+(?:the\\s+)?AIS\\s+${records}`;
  const question = `(?:what\\s+(?:is\\s+(?:the\\s+)?)?AIS\\s+${records}(?:\\s+is\\s+available)?|which\\s+AIS\\s+(?:vessels|ships)\\s+are)`;
  const match = String(raw || "").match(new RegExp(`^\\s*(?:please\\s+)?(?:(?:can|could|would)\\s+you\\s+(?:please\\s+)?)?(?:${command}|${question})\\s+within\\s+(${number})\\s+(km|kilometres?|kilometers?)\\s+of\\s+latitude\\s+(${number})\\s*(?:,\\s*|\\s+)longitude\\s+(${number})\\s*[?.!]?\\s*$`, "i"));
  if (!match) return null;
  const radius = Number(match[1]), latitude = Number(match[3]), longitude = Number(match[4]);
  if (radius <= 0 || radius > 50 || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    return {invalid: "Area requests require latitude -90..90, longitude -180..180 and radius greater than zero and at most 50 km."};
  }
  return {radius, latitude, longitude};
}
function areaDistanceKm(latitude, longitude, coords) {
  const rad = Math.PI / 180;
  const dlat = (coords[1] - latitude) * rad, dlon = (coords[0] - longitude) * rad;
  const a = Math.sin(dlat / 2) ** 2 + Math.cos(latitude * rad) * Math.cos(coords[1] * rad) * Math.sin(dlon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(Math.max(0, Math.min(1, a))), Math.sqrt(Math.max(0, 1 - a)));
}
async function answerForArea(area) {
  const path = `/locations?latitude=${area.latitude}&longitude=${area.longitude}&radius=${area.radius}`;
  const sourceUrl = `${BASE}${path}`;
  const loc = await memoized(`area:${path}`, 10000, () => dtJson(path));
  if (!Array.isArray(loc.features)) throw new Error("invalid AIS area locations response");
  const rows = new Map();
  const now = Date.now();
  let excluded = 0;
  for (const f of loc.features) {
    const mmsi = f?.properties?.mmsi, coords = f?.geometry?.coordinates;
    if (!agreesLocationIdentity(f) || !Number.isInteger(mmsi) || !/^\d{9}$/.test(String(mmsi)) || !usableLocationTime(f?.properties?.timestampExternal, now) || f?.geometry?.type !== "Point" ||
        !Array.isArray(coords) || finiteRange(coords[0], -180, 180) == null || finiteRange(coords[1], -90, 90) == null) { excluded++; continue; }
    const inside = areaDistanceKm(area.latitude, area.longitude, coords) <= area.radius + 0.001;
    if (!inside) excluded++;
    // Select the newest valid point before applying membership. An older
    // in-area position is not a substitute for a later out-of-area report.
    const previous = rows.get(mmsi), latest = latestLocation(previous, f);
    if (latest !== previous) latest.insideTied = Number(inside);
    else if (latest.time === f.properties.timestampExternal && inside) latest.insideTied++;
    rows.set(mmsi, latest);
  }
  let conflicting = 0;
  for (const [mmsi, observation] of rows) {
    if (!observation.insideTied) rows.delete(mmsi);
    else if (observation.conflict) {
      conflicting++;
      excluded += observation.insideTied; // Outside points were counted above.
      rows.delete(mmsi);
    }
  }
  const sorted = [...rows.values()].map(o => o.sample).sort((a, b) => b.properties.timestampExternal - a.properties.timestampExternal || a.properties.mmsi - b.properties.mmsi);
  // One cached metadata request, never a per-vessel fan-out. Metadata failure
  // does not erase valid position reports or turn names into guessed identities.
  let metadata = [], metadataError = null;
  if (sorted.length) {
    try { metadata = await vesselList(); if (!Array.isArray(metadata)) throw new Error("invalid vessel metadata response"); }
    catch (error) { metadata = []; metadataError = String(error).slice(0, 180); }
  }
  const metadataById = new Map();
  for (const md of metadata) {
    if (!Number.isInteger(md?.mmsi)) continue;
    const prior = metadataById.get(md.mmsi);
    if (!prior || (md.timestamp || 0) > (prior.timestamp || 0)) metadataById.set(md.mmsi, md);
  }
  const vessels = sorted.slice(0, 50).map(f => buildAnswer(readingFromReport(f.properties.mmsi, f,
    metadataById.get(f.properties.mmsi) || null, `${BASE}/vessels`, metadataError, sourceUrl), ""));
  const count = vessels.length, preview = vessels.slice(0, 3).map(v =>
    `${v.mmsi}/${v.vessel_name || "name unavailable"} | ${v.latitude},${v.longitude} | ${v.speed_knots ?? (v.speed_at_least_knots != null ? `>=${v.speed_at_least_knots}` : "unavailable")} | ${v.heading_deg ?? "unavailable"}/${v.course_over_ground_degrees ?? "unavailable"} | ${v.navigational_status_code ?? "unavailable"} | ${v.observed_at || "unavailable"}/${v.freshness} | ${reportedLengthText(v.draught_m, v.draught_at_least_m, "")} | ${v.metadata_observed_at || "unavailable"}/${v.metadata_freshness}`).join("\n");
  const scope = "Provider-filtered latest AIS records in the default 24-hour window, not a current fleet census, proof of physical presence/absence, or independent vessel verification. Coordinates checked with a declared 6371-km spherical haversine and 1-m numerical boundary allowance; no position-accuracy guarantee. Coverage is Fintraffic reception, not worldwide.";
  const summaryScope = "Latest source-reported AIS in the default 24-hour window; not a current fleet census, presence/absence proof or independent verification. Fintraffic reception, not global. Spatial policy: spherical haversine R=6371 km, 1-m boundary allowance; no accuracy guarantee.";
  return {intent: INTENT, query_scope: "area", verdict: "Reported", area: {...area, radius_unit: "km"},
    source: "Fintraffic Digitraffic marine AIS", source_url: sourceUrl,
    metadata_source_url: sorted.length ? `${BASE}/vessels` : null, metadata_error: metadataError,
    attribution: CREDIT, as_of: new Date().toISOString(), independently_verified: false,
    confidence: 0, confidence_scope: "No aggregate probability of independent truth is asserted.",
    source_record_count: loc.features.length, excluded_record_count: excluded,
    ...(conflicting ? {conflicting_identity_count: conflicting} : {}),
    matching_identity_count: rows.size, returned_vessel_count: count, vessel_limit: 50,
    truncated: rows.size > count, summary_preview_limit: 3,
    summary_preview_fields: ["mmsi", "vessel_name", "latitude", "longitude", "speed_knots", "speed_at_least_knots", "heading_deg", "course_over_ground_degrees", "navigational_status_code", "observed_at", "freshness", "draught_m", "draught_at_least_m", "metadata_observed_at", "metadata_freshness"],
    vessels, verification_scope: scope,
    summary: `AIS area: ${area.latitude},${area.longitude}; radius ${area.radius} km. ${rows.size} matching MMSIs; ${count} reports returned${rows.size > count ? " (50-record limit; newest first)" : ""}; ${excluded} excluded (invalid/outside-policy). ${conflicting ? `Conflicting latest records withheld for ${conflicting} vessel identities. ` : ""}${summaryScope}${preview ? ` Preview (${Math.min(count, 3)}/${count}; source-reported; full reports in vessels):\nMMSI/name | lat,lon | SOG kn | heading/COG deg | navStat code | position observed/freshness | self-reported draught m | metadata observed/freshness\n${preview}.` : " No matching report returned; no absence or empty sea is inferred."} Evidence: Fintraffic / digitraffic.fi (CC BY 4.0), ${sourceUrl}${sorted.length ? `; metadata ${BASE}/vessels` : ""}.`};
}
const jsonResponse = (body, status = 200) => new Response(JSON.stringify(body, null, 1), {
  status, headers: {"content-type": "application/json; charset=utf-8", "cache-control": "no-store", "access-control-allow-origin": "*"}
});
const RECENT = [];
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const q = url.searchParams;
    if (path === "/__last") return jsonResponse({recent: RECENT.slice(-25)});
    if (path === "/health") return jsonResponse({ok: true, intents: [INTENT], version: "2.51.0"});
    RECENT.push({at: new Date().toISOString(), method: request.method, url: request.url,
      ua: request.headers.get("user-agent"), via: request.headers.get("x-telegraph-node") || request.headers.get("x-forwarded-for")});
    if (RECENT.length > 50) RECENT.shift();
    if (path === "/") return jsonResponse({service: "VesselWire vessel telemetry miner",
      intents: {[INTENT]: "/vessel-telemetry-verify?mmsi=<nine digits> or ?question=<claim>"},
      coverage: "Fintraffic AIS reception; Finnish waters and nearby maritime reception, not global coverage",
      source: "Fintraffic / digitraffic.fi marine AIS, CC BY 4.0", attribution: CREDIT});
    if (path !== "/vessel-telemetry-verify") return jsonResponse({error: "not found"}, 404);
    if (request.method !== "GET") return jsonResponse({error: "method not allowed"}, 405);
    // All verbatim aliases are constraints. Use the same selected text for
    // routing and identity resolution, including after an empty first value.
    const questionAliases = ["question", "query", "q"];
    const questionValues = questionAliases.flatMap(key => q.getAll(key));
    if (questionValues.some(value => value.length > 400)) return jsonResponse({error: "question exceeds 400 characters"}, 400);
    const nonempty = questionValues.filter(value => value.trim());
    if (new Set(nonempty.map(value => value.trim())).size > 1) {
      return jsonResponse({intent: INTENT, error: "invalid request", summary: "Supply one unambiguous question."}, 400);
    }
    const raw = nonempty[0] || "";
    // Empty optional identity fields carry no constraint. Equal repeats can be
    // collapsed but competing values must not fall through to get(first).
    for (const key of ["mmsi", "vessel", "name"]) {
      const values = q.getAll(key).map(value => value.trim());
      if (!values.length) continue;
      if (values.every(value => !value)) q.delete(key);
      else if (values.length > 1) {
        if (values.some(value => value !== values[0])) return jsonResponse({intent: INTENT,
          error: "invalid request", summary: `Supply one unambiguous ${key} value.`}, 400);
        q.set(key, values[0]);
      }
    }
    try {
      const area = areaRequest(raw);
      if (area) {
        if (area.invalid) return jsonResponse({intent: INTENT, error: "invalid request", summary: area.invalid}, 400);
        if (["mmsi", "vessel", "name"].some(key => q.has(key))) return jsonResponse({intent: INTENT,
          error: "invalid request", summary: "Do not combine an area request with a single-vessel identity constraint."}, 400);
        return jsonResponse(await answerForArea(area));
      }
      const sel = await resolveMmsi(q, raw);
      if (sel.conflictingNames) {
        const refs = sel.conflictingNames;
        const describe = v => `${v.name} (MMSI ${v.mmsi}; metadata observed ${v.metadata_observed_at || "time unavailable"})`;
        return jsonResponse({intent: INTENT, verdict: "Insufficient information", clarification_required: true,
          mmsi: null, confidence: 0, independently_verified: false, candidates: [],
          identity_conflict: refs, source_url: refs.source_url, attribution: CREDIT,
          summary: `Vessel identity conflict: the ${refs.parameter_kind || "vessel"} query parameter identifies ${describe(refs.parameter)}, while the question explicitly identifies ${refs.question.map(describe).join("; ")}, according to the fetched Fintraffic AIS metadata list. Supply consistent identifiers for one vessel, or omit the ${refs.parameter_kind || "vessel"} parameter if the question alone identifies the intended vessel. No vessel telemetry was selected and no location source was queried. These are source-reported identity associations, not independent identity or telemetry verification. Evidence: Fintraffic / digitraffic.fi (CC BY 4.0), ${refs.source_url}.`,
          as_of: new Date().toISOString()});
      }
      if (sel.conflictingMmsis) return jsonResponse({intent: INTENT,
        verdict: "Insufficient information", clarification_required: true,
        requested_mmsis: sel.conflictingMmsis, mmsi: null, confidence: 0,
        independently_verified: false, candidates: [],
        summary: `The request contains different MMSIs: ${sel.conflictingMmsis.join(", ")}. One vessel per request is supported. Supply one consistent MMSI in the query parameter and question, or omit the query parameter if the question alone identifies the intended vessel. No vessel was selected, no AIS source was queried, and no telemetry or verification was inferred.`,
        as_of: new Date().toISOString()});
      if (sel.invalid) return jsonResponse({intent: INTENT, error: "invalid request", summary: sel.invalid,
        ...(sel.attribution ? {attribution: sel.attribution} : {})}, 400);
      if (!sel.mmsi) return jsonResponse({intent: INTENT, verdict: "Insufficient information", confidence: 0,
        candidates: sel.candidates || [], summary: sel.named ? `${sel.ambiguous ? "Ambiguous" : "Unresolved"} vessel name "${sel.named}". Supply a nine-digit MMSI; no telemetry was inferred.` : "Supply a nine-digit MMSI or a unique vessel name.",
        as_of: new Date().toISOString()}, 200);
      const questionKeys = questionAliases.filter(key => q.getAll(key).some(value => value.trim()));
      const allowNewUnitConversions = questionKeys.length <= 1 && questionKeys.every(key => q.getAll(key).length === 1);
      const answer = await answerForSelection(sel, raw, allowNewUnitConversions);
      // Publish canonical off-chain fields only for a fresh, typed single-vessel report.
      if (q.getAll("vessel").length === 1 && !q.has("name") && !q.has("mmsi") &&
          !["question", "query", "q"].some(key => q.has(key)) &&
          answer.in_coverage === true && answer.freshness === "fresh" && answer.mmsi === sel.mmsi) {
        answer.vessel = answer.vessel_name || String(sel.mmsi);
        const course = answer.course_over_ground_degrees;
        if (Number.isFinite(course) && course >= 0 && course < 360) answer.course_deg = course;
      }
      return jsonResponse(answer);
    } catch (error) {
      return jsonResponse({intent: INTENT, error: "ais unavailable", detail: String(error).slice(0, 180),
        summary: "A source AIS reading could not be retrieved; no telemetry was inferred.", confidence: 0,
        as_of: new Date().toISOString()}, 503);
    }
  }
};
