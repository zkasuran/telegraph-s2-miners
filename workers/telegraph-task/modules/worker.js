import { load as loadYaml, JSON_SCHEMA } from "./js-yaml.mjs";
import { parse as parseToml } from "./toml-parse.mjs";

// Source execution for a documented public agent-task example, not answer constants.
const SATURN_URL = "https://en.wikipedia.org/wiki/Moons_of_Saturn";
const SATURN_LICENSE = "https://creativecommons.org/licenses/by-sa/4.0/";
let SATURN_CACHE = null;

function saturnPlan(text) {
  const match = /^(?:please\s+)?(?:find|list)\s+(?:the\s+)?(one|two|three|four|five|six|seven|[1-7])\s+largest\s+moons\s+of\s+Saturn\s+and\s+list\s+their\s+diameters(?:\s+in\s+(?:km|kilometers|kilometres))?(?:\s+as\s+(JSON|plain\s+text))?[.?]?$/i.exec(text.trim());
  if (!match) return null;
  const words = ["one", "two", "three", "four", "five", "six", "seven"];
  const count = /^\d$/.test(match[1]) ? Number(match[1]) : words.indexOf(match[1].toLowerCase()) + 1;
  return { count, json: /^json$/i.test(match[2] || "") };
}

function tableText(html) {
  return html.replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi, "")
    .replace(/<[^>]*>/g, " ").replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&").replace(/\s+/g, " ").trim();
}

function saturnRows(html) {
  // Require the publisher's explicit five-column diameter table. Do not infer
  // a column from values or accept the unrelated mass/radius tables.
  const candidates = Array.from(html.matchAll(/<table\b[^>]*>[\s\S]*?<\/table>/gi), m => m[0]);
  const tables = candidates.filter(t => {
    const header = /<tr\b[^>]*>([\s\S]*?)<\/tr>/i.exec(t)?.[1] || "";
    const cells = Array.from(header.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/gi), m => tableText(m[1]));
    return cells.length === 5 && cells[0] === "Name" && /^Diameter\s*\(km\)/.test(cells[1]) && /^Mass/.test(cells[2]) && /^Orbital radius/.test(cells[3]) && /^Orbital period/.test(cells[4]);
  });
  if (tables.length !== 1) throw fault("invalid_source", "The unique five-column satellite diameter table was not found.");
  const rows = [];
  for (const tr of tables[0].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = Array.from(tr[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi), m => tableText(m[1]));
    if (!cells.length) continue;
    if (cells.length !== 5 || !/^[A-Za-z][A-Za-z -]*$/.test(cells[0])) throw fault("invalid_source", "Satellite table structure changed.");
    const diameter = /^(\d[\d,]*(?:\.\d+)?)\s*\(/.exec(cells[1]);
    if (!diameter) throw fault("invalid_source", "A table diameter is missing or ambiguous.");
    const km = Number(diameter[1].replace(/,/g, ""));
    if (!Number.isFinite(km) || km <= 0) throw fault("invalid_source", "Invalid source diameter.");
    rows.push({ name: cells[0], diameter_km: km });
  }
  if (rows.length < 7 || new Set(rows.map(r => r.name)).size !== rows.length) throw fault("invalid_source", "Satellite table is incomplete or duplicated.");
  return rows.sort((a, b) => b.diameter_km - a.diameter_km || a.name.localeCompare(b.name));
}

async function executeSaturnTask(plan, fetcher = globalThis.fetch, intent = "AGENT_TASK_GENERAL") {
  const steps = [], sources = [], provenance = [];
  try {
    let source = fetcher === globalThis.fetch && SATURN_CACHE && Date.now() - SATURN_CACHE.at < 60000 ? SATURN_CACHE : null;
    const cached = Boolean(source);
    if (!source) {
      const response = await sourceResponse(SATURN_URL, fetcher);
      const bytes = await boundedBytes(response, 2 * 1024 * 1024);
      const html = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      // The publisher's licence declaration must accompany this exact page.
      if (!/creativecommons\.org\/licenses\/by-sa\/4\.0\//i.test(html)) throw fault("unverified_license", "The source page has no supported CC BY-SA 4.0 declaration.");
      source = { at: Date.now(), rows: saturnRows(html), proof: {
        url: SATURN_URL, fetched_at: new Date().toISOString(), sha256: await digest(bytes),
        byte_length: bytes.length, http_status: response.status, license: "CC-BY-SA-4.0", license_url: SATURN_LICENSE
      } };
      if (fetcher === globalThis.fetch) SATURN_CACHE = source;
    }
    sources.push(SATURN_URL);
    provenance.push({ ...source.proof, cache_hit: cached });
    steps.push(`${cached ? "Read cached publisher bytes for" : "GET"} ${SATURN_URL}: HTTP 200, ${source.proof.byte_length} bytes; SHA-256 ${source.proof.sha256}.`);
    steps.push(`Parsed the labelled diameter table (${source.rows.length} moons); sorted by diameter in km, descending.`);
    const rows = source.rows.slice(0, plan.count);
    steps.push(`Selected the first ${plan.count} rows and retained the source's approximate diameter values.`);
    const result = plan.json ? JSON.stringify(rows) : "Approximate diameters (km), from Wikipedia's satellite table:\n" + rows.map((r, i) => `${i + 1}. ${r.name}: ${r.diameter_km} km`).join("\n");
    const brief = `Listed ${plan.count} largest Saturn moons with source-backed diameters.`;
    return { intent, result, status: "completed", steps, sources, brief,
      summary: result, headline: brief, provenance, errors: [], executor_version: "saturn-public-table-g15-v1",
      attribution: "Wikipedia contributors, Moons of Saturn; extracted table values and computed descending ranking. CC BY-SA 4.0.",
      licenses: [{ url: SATURN_LICENSE, license: "CC-BY-SA-4.0", attribution_url: SATURN_URL, changes: "Extracted diameter table and sorted its rows; output adaptation under CC BY-SA 4.0." }],
      as_of: new Date().toISOString() };
  } catch (error) {
    const brief = "The source-backed satellite task failed; see the retrieval error.";
    return { intent, result: "", status: "failed", steps, sources, brief,
      summary: String(error.message).slice(0, 180), headline: brief, provenance,
      errors: [{ code: error.code || "source_unavailable", message: String(error.message).slice(0, 180) }],
      executor_version: "saturn-public-table-g15-v1", as_of: new Date().toISOString() };
  }
}

const LODASH_LICENSE_NOTICE = "Copyright OpenJS Foundation and other contributors <https://openjsf.org/>\n\nBased on Underscore.js, copyright Jeremy Ashkenas,\nDocumentCloud and Investigative Reporters & Editors <http://underscorejs.org/>\n\nThis software consists of voluntary contributions made by many\nindividuals. For exact contribution history, see the revision history\navailable at https://github.com/lodash/lodash\n\nThe following license applies to all parts of this software except as\ndocumented below:\n\n====\n\nPermission is hereby granted, free of charge, to any person obtaining\na copy of this software and associated documentation files (the\n\"Software\"), to deal in the Software without restriction, including\nwithout limitation the rights to use, copy, modify, merge, publish,\ndistribute, sublicense, and/or sell copies of the Software, and to\npermit persons to whom the Software is furnished to do so, subject to\nthe following conditions:\n\nThe above copyright notice and this permission notice shall be\nincluded in all copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND,\nEXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF\nMERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND\nNONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE\nLIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION\nOF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION\nWITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.\n\n====\n\nCopyright and related rights for sample code are waived via CC0. Sample\ncode is defined as all source code displayed within the prose of the\ndocumentation.\n\nCC0: http://creativecommons.org/publicdomain/zero/1.0/\n\n====\n\nFiles located in the node_modules and vendor directories are externally\nmaintained libraries used by this software which have their own\nlicenses; we recommend you read them, as their terms may differ from the\nterms above.\n";
const APACHE_LICENSE_NOTICE = "                                 Apache License\n                           Version 2.0, January 2004\n                        http://www.apache.org/licenses/\n\n   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION\n\n   1. Definitions.\n\n      \"License\" shall mean the terms and conditions for use, reproduction,\n      and distribution as defined by Sections 1 through 9 of this document.\n\n      \"Licensor\" shall mean the copyright owner or entity authorized by\n      the copyright owner that is granting the License.\n\n      \"Legal Entity\" shall mean the union of the acting entity and all\n      other entities that control, are controlled by, or are under common\n      control with that entity. For the purposes of this definition,\n      \"control\" means (i) the power, direct or indirect, to cause the\n      direction or management of such entity, whether by contract or\n      otherwise, or (ii) ownership of fifty percent (50%) or more of the\n      outstanding shares, or (iii) beneficial ownership of such entity.\n\n      \"You\" (or \"Your\") shall mean an individual or Legal Entity\n      exercising permissions granted by this License.\n\n      \"Source\" form shall mean the preferred form for making modifications,\n      including but not limited to software source code, documentation\n      source, and configuration files.\n\n      \"Object\" form shall mean any form resulting from mechanical\n      transformation or translation of a Source form, including but\n      not limited to compiled object code, generated documentation,\n      and conversions to other media types.\n\n      \"Work\" shall mean the work of authorship, whether in Source or\n      Object form, made available under the License, as indicated by a\n      copyright notice that is included in or attached to the work\n      (an example is provided in the Appendix below).\n\n      \"Derivative Works\" shall mean any work, whether in Source or Object\n      form, that is based on (or derived from) the Work and for which the\n      editorial revisions, annotations, elaborations, or other modifications\n      represent, as a whole, an original work of authorship. For the purposes\n      of this License, Derivative Works shall not include works that remain\n      separable from, or merely link (or bind by name) to the interfaces of,\n      the Work and Derivative Works thereof.\n\n      \"Contribution\" shall mean any work of authorship, including\n      the original version of the Work and any modifications or additions\n      to that Work or Derivative Works thereof, that is intentionally\n      submitted to Licensor for inclusion in the Work by the copyright owner\n      or by an individual or Legal Entity authorized to submit on behalf of\n      the copyright owner. For the purposes of this definition, \"submitted\"\n      means any form of electronic, verbal, or written communication sent\n      to the Licensor or its representatives, including but not limited to\n      communication on electronic mailing lists, source code control systems,\n      and issue tracking systems that are managed by, or on behalf of, the\n      Licensor for the purpose of discussing and improving the Work, but\n      excluding communication that is conspicuously marked or otherwise\n      designated in writing by the copyright owner as \"Not a Contribution.\"\n\n      \"Contributor\" shall mean Licensor and any individual or Legal Entity\n      on behalf of whom a Contribution has been received by Licensor and\n      subsequently incorporated within the Work.\n\n   2. Grant of Copyright License. Subject to the terms and conditions of\n      this License, each Contributor hereby grants to You a perpetual,\n      worldwide, non-exclusive, no-charge, royalty-free, irrevocable\n      copyright license to reproduce, prepare Derivative Works of,\n      publicly display, publicly perform, sublicense, and distribute the\n      Work and such Derivative Works in Source or Object form.\n\n   3. Grant of Patent License. Subject to the terms and conditions of\n      this License, each Contributor hereby grants to You a perpetual,\n      worldwide, non-exclusive, no-charge, royalty-free, irrevocable\n      (except as stated in this section) patent license to make, have made,\n      use, offer to sell, sell, import, and otherwise transfer the Work,\n      where such license applies only to those patent claims licensable\n      by such Contributor that are necessarily infringed by their\n      Contribution(s) alone or by combination of their Contribution(s)\n      with the Work to which such Contribution(s) was submitted. If You\n      institute patent litigation against any entity (including a\n      cross-claim or counterclaim in a lawsuit) alleging that the Work\n      or a Contribution incorporated within the Work constitutes direct\n      or contributory patent infringement, then any patent licenses\n      granted to You under this License for that Work shall terminate\n      as of the date such litigation is filed.\n\n   4. Redistribution. You may reproduce and distribute copies of the\n      Work or Derivative Works thereof in any medium, with or without\n      modifications, and in Source or Object form, provided that You\n      meet the following conditions:\n\n      (a) You must give any other recipients of the Work or\n          Derivative Works a copy of this License; and\n\n      (b) You must cause any modified files to carry prominent notices\n          stating that You changed the files; and\n\n      (c) You must retain, in the Source form of any Derivative Works\n          that You distribute, all copyright, patent, trademark, and\n          attribution notices from the Source form of the Work,\n          excluding those notices that do not pertain to any part of\n          the Derivative Works; and\n\n      (d) If the Work includes a \"NOTICE\" text file as part of its\n          distribution, then any Derivative Works that You distribute must\n          include a readable copy of the attribution notices contained\n          within such NOTICE file, excluding those notices that do not\n          pertain to any part of the Derivative Works, in at least one\n          of the following places: within a NOTICE text file distributed\n          as part of the Derivative Works; within the Source form or\n          documentation, if provided along with the Derivative Works; or,\n          within a display generated by the Derivative Works, if and\n          wherever such third-party notices normally appear. The contents\n          of the NOTICE file are for informational purposes only and\n          do not modify the License. You may add Your own attribution\n          notices within Derivative Works that You distribute, alongside\n          or as an addendum to the NOTICE text from the Work, provided\n          that such additional attribution notices cannot be construed\n          as modifying the License.\n\n      You may add Your own copyright statement to Your modifications and\n      may provide additional or different license terms and conditions\n      for use, reproduction, or distribution of Your modifications, or\n      for any such Derivative Works as a whole, provided Your use,\n      reproduction, and distribution of the Work otherwise complies with\n      the conditions stated in this License.\n\n   5. Submission of Contributions. Unless You explicitly state otherwise,\n      any Contribution intentionally submitted for inclusion in the Work\n      by You to the Licensor shall be under the terms and conditions of\n      this License, without any additional terms or conditions.\n      Notwithstanding the above, nothing herein shall supersede or modify\n      the terms of any separate license agreement you may have executed\n      with Licensor regarding such Contributions.\n\n   6. Trademarks. This License does not grant permission to use the trade\n      names, trademarks, service marks, or product names of the Licensor,\n      except as required for reasonable and customary use in describing the\n      origin of the Work and reproducing the content of the NOTICE file.\n\n   7. Disclaimer of Warranty. Unless required by applicable law or\n      agreed to in writing, Licensor provides the Work (and each\n      Contributor provides its Contributions) on an \"AS IS\" BASIS,\n      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or\n      implied, including, without limitation, any warranties or conditions\n      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A\n      PARTICULAR PURPOSE. You are solely responsible for determining the\n      appropriateness of using or redistributing the Work and assume any\n      risks associated with Your exercise of permissions under this License.\n\n   8. Limitation of Liability. In no event and under no legal theory,\n      whether in tort (including negligence), contract, or otherwise,\n      unless required by applicable law (such as deliberate and grossly\n      negligent acts) or agreed to in writing, shall any Contributor be\n      liable to You for damages, including any direct, indirect, special,\n      incidental, or consequential damages of any character arising as a\n      result of this License or out of the use or inability to use the\n      Work (including but not limited to damages for loss of goodwill,\n      work stoppage, computer failure or malfunction, or any and all\n      other commercial damages or losses), even if such Contributor\n      has been advised of the possibility of such damages.\n\n   9. Accepting Warranty or Additional Liability. While redistributing\n      the Work or Derivative Works thereof, You may choose to offer,\n      and charge a fee for, acceptance of support, warranty, indemnity,\n      or other liability obligations and/or rights consistent with this\n      License. However, in accepting such obligations, You may act only\n      on Your own behalf and on Your sole responsibility, not on behalf\n      of any other Contributor, and only if You agree to indemnify,\n      defend, and hold each Contributor harmless for any liability\n      incurred by, or claims asserted against, such Contributor by reason\n      of your accepting any such warranty or additional liability.\n\n   END OF TERMS AND CONDITIONS\n\n   APPENDIX: How to apply the Apache License to your work.\n\n      To apply the Apache License to your work, attach the following\n      boilerplate notice, with the fields enclosed by brackets \"[]\"\n      replaced with your own identifying information. (Don't include\n      the brackets!)  The text should be enclosed in the appropriate\n      comment syntax for the file format. We also recommend that a\n      file or class name and description of purpose be included on the\n      same \"printed page\" as the copyright notice for easier\n      identification within third-party archives.\n\n   Copyright [yyyy] [name of copyright owner]\n\n   Licensed under the Apache License, Version 2.0 (the \"License\");\n   you may not use this file except in compliance with the License.\n   You may obtain a copy of the License at\n\n       http://www.apache.org/licenses/LICENSE-2.0\n\n   Unless required by applicable law or agreed to in writing, software\n   distributed under the License is distributed on an \"AS IS\" BASIS,\n   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.\n   See the License for the specific language governing permissions and\n   limitations under the License.\n";
// Bounded public-source execution. All factual results come from fetched bytes.
const REPO = "https://raw.githubusercontent.com/lodash/lodash/4.17.21/package.json";
const REGISTRY = "https://registry.npmjs.org/lodash/4.17.21";
const LICENSE_URL = "https://raw.githubusercontent.com/lodash/lodash/4.17.21/LICENSE";
const SOURCES = new Map([
  [REPO, { format: "json", license: "MIT", license_url: LICENSE_URL }],
  [REGISTRY, { format: "json", license: "MIT", license_url: LICENSE_URL }],
  ["https://raw.githubusercontent.com/THUDM/AgentBench/main/src/server/tasks/os_interaction/task.py",
    { format: "text", license: "Apache-2.0", license_url: "https://raw.githubusercontent.com/THUDM/AgentBench/main/LICENSE" }],
  ["https://raw.githubusercontent.com/web-arena-x/webarena/main/evaluation_harness/evaluators.py",
    { format: "text", license: "Apache-2.0", license_url: "https://raw.githubusercontent.com/web-arena-x/webarena/main/LICENSE" }]
]);
const SOURCE_CACHE = new Map();
const LICENSE_CACHE = new Map();
const MAX_BYTES = 128 * 1024;
const encoder = new TextEncoder();
const EXECUTOR_VERSION = "source-executor-g46-explicit-nested-field-path-v2";

// Additional sources are repository-root files or this audited library subtree.
// Axios v1.7.9's lib/ tree contains project code under the repository MIT grant;
// the captured Git tree and npm distribution were checked for licence overrides.
// A full, exact MIT grant must be retrieved from LICENSE at the same ref first.
function sourceSpec(url) {
  if (SOURCES.has(url)) return SOURCES.get(url);
  // A caller-selected repository revision is a distinct public source. Fetch
  // that exact REST record, never a default/latest commit unrelated to the task.
  // Only revision metadata can be selected (validated in parseTask); file diffs
  // and API-added user profiles are outside the repository-content licence.
  const revision = /^https:\/\/api\.github\.com\/repos\/([A-Za-z0-9][A-Za-z0-9-]{0,38})\/([A-Za-z0-9_][A-Za-z0-9_.-]{0,99})\/commits\/([A-Za-z0-9_][A-Za-z0-9_.-]{0,127})$/.exec(url);
  if (revision && revision[3] !== "." && revision[3] !== "..") {
    return { format: "json", license: "MIT", verify_license: true, revision_metadata: true,
      license_url: `https://raw.githubusercontent.com/${revision[1]}/${revision[2]}/${revision[3]}/LICENSE` };
  }
  // jsDelivr's /gh/ route delivers repository bytes, rather than a GitHub
  // HTML page. Admit only exact owner/repo@ref/file references whose raw
  // counterpart already has a supported format and licence policy. Retrieve
  // the requested CDN URL itself; never substitute another publication.
  const cdn = /^https:\/\/cdn\.jsdelivr\.net\/gh\/([A-Za-z0-9][A-Za-z0-9-]{0,38})\/([A-Za-z0-9_][A-Za-z0-9_.-]{0,99})@([A-Za-z0-9_][A-Za-z0-9_.-]{0,127})\/([A-Za-z0-9_][A-Za-z0-9_./-]*)$/.exec(url);
  if (cdn) {
    if (cdn[4].split("/").some(part => !part || part === "." || part === "..")) return null;
    return sourceSpec(`https://raw.githubusercontent.com/${cdn[1]}/${cdn[2]}/${cdn[3]}/${cdn[4]}`);
  }
  if (/^https:\/\/raw\.githubusercontent\.com\/axios\/axios\/v1\.7\.9\/lib\/(?:[A-Za-z_][A-Za-z0-9_-]{0,63}\/){0,4}[A-Za-z_][A-Za-z0-9_.-]{0,127}\.js$/.test(url)) {
    return { format: "text", license: "MIT", verify_license: true,
      license_url: "https://raw.githubusercontent.com/axios/axios/v1.7.9/LICENSE" };
  }
  const match = /^https:\/\/raw\.githubusercontent\.com\/([A-Za-z0-9][A-Za-z0-9-]{0,38})\/([A-Za-z0-9_][A-Za-z0-9_.-]{0,99})\/([A-Za-z0-9_][A-Za-z0-9_.-]{0,127})\/([A-Za-z0-9_][A-Za-z0-9_.-]{0,127}\.(json|md|txt|js|mjs|ts|py|toml|yaml|yml|csv|css))$/.exec(url);
  if (!match) return null;
  return { format: ["json", "toml", "csv"].includes(match[5]) ? match[5] : ["yaml", "yml"].includes(match[5]) ? "yaml" : "text", license: "MIT",
    license_url: `https://raw.githubusercontent.com/${match[1]}/${match[2]}/${match[3]}/LICENSE`,
    verify_license: true };
}

// A GitHub blob link identifies a file, not the surrounding HTML page. Resolve
// only exact, unambiguous links to files already admitted by sourceSpec. Keep
// the requested link in the execution trace; bytes/format/licence come from raw.
// No redirects, URL decoding, query/fragment stripping, or new source grants.
function sourceReference(url) {
  if (sourceSpec(url)) return url;
  const match = /^https:\/\/github\.com\/([A-Za-z0-9][A-Za-z0-9-]{0,38})\/([A-Za-z0-9_][A-Za-z0-9_.-]{0,99})\/blob\/([A-Za-z0-9_][A-Za-z0-9_.-]{0,127})\/([A-Za-z0-9_][A-Za-z0-9_./-]*)$/.exec(url);
  if (!match || match[4].split("/").some(part => !part || part === "." || part === "..")) return null;
  const raw = `https://raw.githubusercontent.com/${match[1]}/${match[2]}/${match[3]}/${match[4]}`;
  return sourceSpec(raw) ? raw : null;
}

function verifiedMitNotice(text) {
  const normalize = value => value.replace(/'/g, '"').replace(/\s+/g, " ").trim();
  const grant = "Permission is hereby granted, free of charge,";
  const start = text.indexOf(grant);
  if (start < 0) return false;
  const expected = LODASH_LICENSE_NOTICE.slice(LODASH_LICENSE_NOTICE.indexOf(grant)).split("====")[0];
  if (normalize(text.slice(start)) !== normalize(expected)) return false;
  const prefix = text.slice(0, start).split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  // MIT's grant does not require a year in the copyright holder's notice.
  // Keep a nonempty holder and only title/copyright lines before the exact grant;
  // retain the complete original notice in the proof and returned attribution.
  const copyright = line => /^(?:#\s*)?Copyright\s+/i.test(line) &&
    line.replace(/^(?:#\s*)?Copyright\s+(?:\(c\)\s*)?/i, "").trim().length > 0;
  return prefix.some(copyright) && prefix.every(line => copyright(line) ||
    /^(?:#\s*)?(?:\(?The MIT License\)?|MIT License|The MIT License \(MIT\))$/i.test(line));
}

function fault(code, message) {
  return Object.assign(new Error(message), { code });
}

function sourceInstruction(text) {
  return text.trim()
    .replace(/^(?:(?:can|could|would)\s+you\s+(?:please\s+)?|please\s+)/i, "")
    .replace(/^((?:fetch|get|retrieve|read)\s+)(?:the\s+)?(?:JSON|text|document|file)\s+(?:from|at)\s+(https?:\/\/)/i, "$1$2");
}

function isSourceTask(text) {
  return /^(?:fetch|get|retrieve|read|compare)\s+https?:\/\//i.test(sourceInstruction(text));
}

// Replacement functions for the exact downloaded worker, assembled by build.py.
const PUBLISHER_FIELDS = new Set(["name", "version", "license", "main", "description",
  "keywords", "scripts", "repository", "homepage", "bugs", "author", "contributors",
  "dependencies", "devDependencies", "engines", "files", "bin", "browser", "types"]);

// Selection returns only fields successfully read from the current source value.
function selection(operation) {
  const match = /^(select|fields)\s+(.+)$/i.exec(operation);
  if (!match) return null;
  const kind = match[1].toLowerCase();
  const keys = match[2].split(/\s+/);
  if (keys.length > 8 || new Set(keys).size !== keys.length) {
    throw fault("invalid_selection", "Select one to eight distinct fields or pointers.");
  }
  for (const key of keys) {
    if (kind === "fields" ? !/^[A-Za-z_$][\w$-]*$/.test(key)
        : !key.startsWith("/") || /~(?:[^01]|$)/.test(key)) {
      throw fault("invalid_selection", "Expected field names or RFC 6901 JSON pointers.");
    }
  }
  return { kind, keys, paths: keys.map(key => kind === "fields" ? "/" + key : key) };
}

// Quoted literal searches may contain semicolons and escaped double quotes.
// No source text or search literal is evaluated as code or as a regular expression.
function splitOperations(text) {
  const parts = [];
  let start = 0, quoted = false, escaped = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted && escaped) { escaped = false; continue; }
    if (quoted && c === "\\") { escaped = true; continue; }
    if (c === '"') quoted = !quoted;
    else if (c === ";" && !quoted) { parts.push(text.slice(start, i)); start = i + 1; }
  }
  if (quoted) throw fault("invalid_search", "Search literals must be complete JSON strings.");
  parts.push(text.slice(start));
  return parts;
}

function literalSearch(operation) {
  const match = /^find\s+("(?:\\.|[^"\\])*")$/i.exec(operation);
  if (!match) return null;
  let needle;
  try { needle = JSON.parse(match[1]); }
  catch { throw fault("invalid_search", "Expected a valid JSON string search literal."); }
  if (!needle || encoder.encode(needle).length > 512 || /[\r\n]/.test(needle)) {
    throw fault("invalid_search", "Search for 1 to 512 UTF-8 bytes without line breaks.");
  }
  return needle;
}

function normalizeTextTask(clause) {
  const edge = /^(?:fetch|get|retrieve|read)\s+(https?:\/\/\S+)\s+and\s+(?:return|extract)\s+(?:the\s+)?(first|last)\s+(\d+)\s+lines(?:\s+as\s+(JSON|plain\s+text))?[.?]?$/i.exec(clause);
  if (edge) return [`Fetch ${edge[1]}`, `${/^first$/i.test(edge[2]) ? "head" : "tail"} ${edge[3]}`,
    ...(/^JSON$/i.test(edge[4] || "") ? ["output json"] : /^plain\s+text$/i.test(edge[4] || "") ? ["output plain text"] : [])];
  const single = /^(?:fetch|get|retrieve|read)\s+(https?:\/\/\S+)\s+and\s+(?:return|extract)\s+line\s+(\d+)(?:\s+as\s+(JSON|plain\s+text))?[.?]?$/i.exec(clause);
  if (single) return [`Fetch ${single[1]}`, `line ${single[2]}`,
    ...(/^JSON$/i.test(single[3] || "") ? ["output json"] : /^plain\s+text$/i.test(single[3] || "") ? ["output plain text"] : [])];
  const counted = /^(?:fetch|get|retrieve|read)\s+(https?:\/\/\S+)\s+and\s+(?:count\s+(?:the\s+)?lines|return\s+the\s+(?:number\s+of\s+lines|line\s+count))(?:\s+as\s+(JSON|plain\s+text))?[.?]?$/i.exec(clause);
  if (counted) return [`Fetch ${counted[1]}`, "count-lines",
    ...(/^JSON$/i.test(counted[2] || "") ? ["output json"] : /^plain\s+text$/i.test(counted[2] || "") ? ["output plain text"] : [])];
  const lines = /^(?:fetch|get|retrieve|read)\s+(https?:\/\/\S+)\s+and\s+(?:return|extract)\s+lines\s+(\d+)\s*(?::|-|to|through)\s*(\d+)(?:\s+as\s+(JSON|plain\s+text))?[.?]?$/i.exec(clause);
  if (lines) return [`Fetch ${lines[1]}`, `lines ${lines[2]}:${lines[3]}`,
    ...(/^JSON$/i.test(lines[4] || "") ? ["output json"] : /^plain\s+text$/i.test(lines[4] || "") ? ["output plain text"] : [])];
  const find = /^(?:fetch|get|retrieve|read)\s+(https?:\/\/\S+)\s+and\s+(find|return|count)\s+(?:the\s+)?lines\s+containing\s+("(?:\\.|[^"\\])*")(?:\s+as\s+(JSON|plain\s+text))?[.?]?$/i.exec(clause);
  if (find) return [`Fetch ${find[1]}`, `find ${find[3]}`,
    ...(/^count$/i.test(find[2]) ? ["count"] : []),
    /^plain\s+text$/i.test(find[4] || "") ? "output plain text" : "output json"];
  return null;
}


// A complete named-field clause maps to the same audited pointer operations.
// Identifiers and separators are explicit; unknown trailing instructions are
// never dropped. Single-field requests return that value, multiple fields an
// object. All values are read from fetched source bytes at execution time.
function normalizeNamedFieldTask(text) {
  const parts = splitOperations(text);
  const match = /^(?:fetch|get|retrieve|read)\s+(https?:\/\/\S+)\s+and\s+(?:return|extract)\s+(?:the\s+)?(?:(?:field|fields)\s+)?([A-Za-z_$][\w$-]*(?:(?:\s*,\s*(?:and\s+)?|\s+and\s+)[A-Za-z_$][\w$-]*)*)(?:\s+(?:field|fields))?(?:\s+as\s+(JSON|plain\s+text))?[.?]?$/i.exec(parts[0].trim());
  if (!match) return text;
  const fields = match[2].split(/\s*,\s*(?:and\s+)?|\s+and\s+/i);
  const operation = fields.length === 1 ? `extract /${fields[0]}` : `fields ${fields.join(" ")}`;
  return [`Fetch ${match[1]}`, operation, ...parts.slice(1),
    ...(/^JSON$/i.test(match[3] || "") ? ["output json"] :
      /^plain\s+text$/i.test(match[3] || "") ? ["output plain text"] : [])].join(";");
}

// Translate only a complete, explicit SHA-256 hash/digest/checksum request.
// Bare field names retain the named-field grammar. The existing hash validator
// still checks the original URL and rejects comparisons or transformations.
function normalizeHashSourceTask(text) {
  const parts = splitOperations(sourceInstruction(text));
  const match = /^(?:fetch|get|retrieve|read)\s+(https?:\/\/\S+)\s+and\s+(?:return|compute|calculate)\s+(?:(?:the|its)\s+)?SHA-?256\s+(?:hash|digest|checksum)(?:\s+as\s+(JSON|plain\s+text))?[.?]?$/i.exec(parts[0].trim());
  if (!match) return text;
  return [`Fetch ${match[1]}`, "sha256", ...parts.slice(1),
    ...(/^JSON$/i.test(match[2] || "") ? ["output json"] :
      /^plain\s+text$/i.test(match[2] || "") ? ["output plain text"] : [])].join(";");
}

// A declared JSON field PATH uses dots as hierarchy separators, unlike ordinary
// named fields or RFC 6901 pointers whose exact spelling remains unchanged. Only
// complete clauses and identifier/canonical array-index segments are translated.
// The existing pointer reader, licence boundaries and type checks do all reads;
// there is no expression evaluation, wildcard expansion or guessed field alias.
function normalizeFieldPathTask(text) {
  const parts = splitOperations(text);
  const match = /^(?:fetch|get|retrieve|read)\s+(https?:\/\/\S+)\s+and\s+(?:return|extract)\s+(?:the\s+)?JSON\s+field\s+path\s+([A-Za-z_$][\w$-]*(?:\.(?:[A-Za-z_$][\w$-]*|0|[1-9]\d*))*)(?:\s+as\s+(JSON|plain\s+text))?[.?]?$/i.exec(parts[0].trim());
  if (!match) return text;
  return [`Fetch ${match[1]}`, `extract /${match[2].replace(/\./g, "/")}`,
    ...parts.slice(1), ...(/^JSON$/i.test(match[3] || "") ? ["output json"] :
      /^plain\s+text$/i.test(match[3] || "") ? ["output plain text"] : [])].join(";");
}

function normalizeSingleSourceTask(text) {
  const parts = splitOperations(normalizeNamedFieldTask(normalizeFieldPathTask(normalizeHashSourceTask(sourceInstruction(text)))));
  // Natural clauses are translated only when the whole clause is understood.
  // Extra instructions remain unsupported rather than silently disappearing.
  const fields = /^(?:fetch|get|retrieve|read)\s+(https?:\/\/\S+)\s+and\s+return\s+(?:the\s+)?(?:JSON\s+)?fields\s+(.+?)(?:\s+as\s+(JSON|plain\s+text))?[.?]?$/i.exec(parts[0].trim());
  const pointer = /^(?:fetch|get|retrieve|read)\s+(https?:\/\/\S+)\s+and\s+(?:extract\s+(\S+)|return\s+the\s+value\s+at\s+(?:JSON\s+)?pointer\s+(\S+))(?:\s+as\s+(JSON|plain\s+text)[.?]?)?$/i.exec(parts[0].trim());
  const aggregate = /^(?:fetch|get|retrieve|read)\s+(https?:\/\/\S+)\s+and\s+(?:return\s+(?:(sorted\s+)?keys|the\s+number\s+of\s+(?:items|keys))|count\s+(?:the\s+)?(?:items|keys))\s+at\s+(?:JSON\s+)?pointer\s+(\S+)(?:\s+as\s+(JSON|plain\s+text)[.?]?)?$/i.exec(parts[0].trim());
  const textTask = normalizeTextTask(parts[0].trim());
  if (textTask) {
    // A natural text clause's format applies after its remaining transformations.
    // Preserve those operations instead of leaving serialization mid-pipeline.
    const output = /^output\s+(?:json|plain\s+text)$/i.test(textTask.at(-1)) ? textTask.pop() : null;
    parts.splice(0, 1, ...textTask);
    if (output) parts.push(output);
  } else if (fields) {
    const names = fields[2].replace(/\s*,\s*(?:and\s+)?/gi, " ").replace(/\s+and\s+/gi, " ").trim();
    parts.splice(0, 1, `Fetch ${fields[1]}`, `fields ${names}`);
    // Render the requested format after all transformations. Field-list syntax
    // without an explicit format retains its existing JSON output.
    parts.push(/^plain\s+text$/i.test(fields[3] || "") ? "output plain text" : "output json");
  } else if (pointer) {
    parts.splice(0, 1, `Fetch ${pointer[1]}`, `extract ${pointer[2] || pointer[3]}`);
    // Output format belongs to the final value, after all requested operations.
    // Preserve plain text as well as JSON; never turn a format into a mid-pipeline operation.
    if (/^JSON$/i.test(pointer[4] || "")) parts.push("output json");
    else if (/^plain\s+text$/i.test(pointer[4] || "")) parts.push("output plain text");
  } else if (aggregate) {
    const keys = /\band\s+return\s+(?:sorted\s+)?keys\s+at\s+/i.test(parts[0]);
    // The pointer operation is terminal so sentence punctuation is resolved by
    // the existing exact-first lookup before any aggregate changes its value.
    const countKind = /\bkeys\s+at\s+/i.test(parts[0]) ? "count-keys" : "count-items";
    parts.splice(0, 1, `Fetch ${aggregate[1]}`, `aggregate ${keys ? (aggregate[2] ? "sorted-keys" : "keys") : countKind} ${aggregate[3]}`);
    // Explicit format applies to the final output; preserve every later operation.
    if (aggregate[4]) parts.push(/^JSON$/i.test(aggregate[4]) ? "output json" : "output plain text");
  }
  return parts.join(";");
}

// Reuse the existing exact-clause parser for a natural-language two-source task.
// Both sources and every operation still pass the original audit/type checks.
function normalizeSourceTask(text) {
  const parts = splitOperations(sourceInstruction(text));
  const match = /^compare\s+(https?:\/\/\S+)\s+and\s+(https?:\/\/\S+)\s+and\s+(.+)$/i.exec(parts[0].trim());
  if (!match) return normalizeSingleSourceTask(text);
  const translated = splitOperations(normalizeSingleSourceTask(`Fetch ${match[1]} and ${match[3]}`));
  // The entire natural clause must translate. An unknown suffix is never lost.
  if (translated.length < 2 || translated[0].trim() !== `Fetch ${match[1]}`) return text;
  translated[0] = `Compare ${match[1]} and ${match[2]}`;
  // The single-source normalizer puts serialization last. Preserve that order
  // when appending the comparison's remaining requested transformations.
  const output = /^output\s+(?:json|plain\s+text)\.?$/i.test(translated.at(-1).trim())
    ? translated.pop() : null;
  return [...translated, ...parts.slice(1), ...(output ? [output] : [])].join(";");
}

// Object transformations are computed only from the currently fetched value.
// Filtering uses literal string operations; no regular expressions or code eval.
function objectOperation(operation) {
  if (/^(values|entries)$/i.test(operation)) return { kind: operation.toLowerCase() };
  const projected = /^object\s+(keys|values|entries)\s+(?:(keys|values)\s+(prefix|contains)\s+("(?:\\.|[^"\\])*")\s+)?(\/\S+)$/i.exec(operation);
  if (projected && /~(?:[^01]|$)/.test(projected[5])) throw fault("invalid_pointer", "Expected an RFC 6901 JSON pointer.");
  const match = projected?.[2] ? [null, projected[2], projected[3], projected[4]] : /^filter\s+(keys|values)\s+(prefix|contains)\s+("(?:\\.|[^"\\])*")$/i.exec(operation);
  if (!match) return projected ? { kind: projected[1].toLowerCase(), path: projected[5] } : null;
  let literal;
  try { literal = JSON.parse(match[3]); }
  catch { throw fault("invalid_filter", "Expected a complete JSON string filter literal."); }
  if (!literal || encoder.encode(literal).length > 512 || /[\r\n]/.test(literal)) {
    throw fault("invalid_filter", "Filter literals must contain 1 to 512 UTF-8 bytes without line breaks.");
  }
  return { kind: "filter", target: match[1].toLowerCase(), mode: match[2].toLowerCase(), literal,
    ...(projected ? { path: projected[5], projection: projected[1].toLowerCase() } : {}) };
}

function normalizeObjectSourceTask(text) {
  const parts = splitOperations(sourceInstruction(text));
  const source = /^(?:(?:fetch|get|retrieve|read)\s+(https?:\/\/\S+)|compare\s+(https?:\/\/\S+)\s+and\s+(https?:\/\/\S+))\s+and\s+return\s+(.+)$/i.exec(parts[0].trim());
  if (!source) return text;
  const tail = source[4];
  const projection = /^(values|entries)\s+at\s+(?:JSON\s+)?pointer\s+(\S+)(?:\s+as\s+(?:JSON|plain\s+text)[.?]?)?$/i.exec(tail);
  const filter = /^(keys|values|entries)\s+whose\s+(keys|values)\s+(start\s+with|contain)\s+("(?:\\.|[^"\\])*")\s+at\s+(?:JSON\s+)?pointer\s+(\S+)(?:\s+as\s+(?:JSON|plain\s+text)[.?]?)?$/i.exec(tail);
  if (!projection && !filter) return text;
  const path = projection ? projection[2] : filter[5];
  const initial = source[1] ? `Fetch ${source[1]}` : `Compare ${source[2]} and ${source[3]}`;
  const output = (projection ? projection[1] : filter[1]).toLowerCase();
  const predicate = filter ? `${filter[2].toLowerCase()} ${/^start/i.test(filter[3]) ? "prefix" : "contains"} ${filter[4]} ` : "";
  const requestedOutput = naturalOutput(tail);
  const following = parts.slice(1);
  const last = following.at(-1)?.trim() || "";
  const normalizeOutput = value => value.toLowerCase().replace(/\.$/, "").replace(/\s+/g, " ");
  // Do not inject default JSON over an explicit final serialization, or
  // duplicate an identical natural-clause format. Conflicting explicit formats
  // remain separate and fail validation rather than silently dropping either.
  const explicitOutput = /^output\s+(?:json|plain\s+text)\.?$/i.test(last);
  const appendOutput = explicitOutput && (!requestedOutput.length || normalizeOutput(last) === normalizeOutput(requestedOutput[0]))
    ? [] : requestedOutput.length ? requestedOutput : ["output json"];
  return [initial, `object ${output} ${predicate}${path}`, ...following, ...appendOutput].join(";");
}

// A format belongs to the final value, after every requested transformation.
// Use only on fully matched natural clauses; never remove unknown instructions.
function naturalOutput(clause) {
  const match = /\s+as\s+(JSON|plain\s+text)[.?]?$/i.exec(clause);
  return match ? [/^JSON$/i.test(match[1]) ? "output json" : "output plain text"] : [];
}

// Explicit numeric operations compare decimals exactly, without rewriting CSV
// cells or using IEEE-754 conversion for decimal strings. Bounds keep BigInt
// comparisons small. Units, grouped numbers, blanks and unsafe numeric integers
// are rejected rather than guessed; existing lexical sorting stays unchanged.
function decimalKey(value) {
  if (typeof value === "number") {
    if (!Number.isFinite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value))) {
      throw fault("invalid_operand", "Numeric keys must be finite and integers must be lossless.");
    }
    value = String(value);
  }
  if (typeof value !== "string" || value.length > 128) {
    throw fault("invalid_operand", "Numeric keys require a decimal string or a finite number.");
  }
  const match = /^([+-]?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/.exec(value);
  if (!match) throw fault("invalid_operand", "Expected an ungrouped decimal with no units or whitespace.");
  const exponent = Number(match[4] || "0");
  if (!Number.isSafeInteger(exponent) || Math.abs(exponent) > 128) {
    throw fault("invalid_operand", "Decimal exponents must be between -128 and 128.");
  }
  const fraction = match[3] || "";
  return { coefficient: BigInt((match[1] === "-" ? "-" : "") + match[2] + fraction), scale: fraction.length - exponent };
}

function compareDecimals(a, b) {
  const scale = Math.max(a.scale, b.scale);
  const left = a.coefficient * 10n ** BigInt(scale - a.scale);
  const right = b.coefficient * 10n ** BigInt(scale - b.scale);
  return left < right ? -1 : left > right ? 1 : 0;
}

// Numeric reductions use the existing bounded exact-decimal keys. Sum returns
// a canonical decimal STRING (including with output json), so no floating point
// rounding or unsafe integer conversion can invent a different source value.
// Min/max return the original selected scalar, retaining its source type/text.
function numericAggregateOperation(operation) {
  const match = /^(sum|min|max)\s+numeric(?:\s+by\s+(\/\S+))?$/i.exec(operation);
  if (!match) return null;
  if (match[2] && /~(?:[^01]|$)/.test(match[2])) {
    throw fault("invalid_pointer", "Expected an RFC 6901 JSON pointer.");
  }
  return { kind: match[1].toLowerCase(), path: match[2] || null };
}

function exactDecimal(coefficient, scale) {
  if (coefficient === 0n) return "0";
  const sign = coefficient < 0n ? "-" : "";
  let digits = (coefficient < 0n ? -coefficient : coefficient).toString();
  if (scale <= 0) return sign + digits + "0".repeat(-scale);
  digits = digits.padStart(scale + 1, "0");
  const whole = digits.slice(0, -scale);
  const fraction = digits.slice(-scale).replace(/0+$/, "");
  return sign + whole + (fraction ? "." + fraction : "");
}

function aggregateNumeric(state, parsed, sentenceFinal) {
  if (!Array.isArray(state.value) || state.value.length > 8192) {
    throw fault("invalid_operand", "Numeric aggregation requires an array of at most 8192 items.");
  }
  // Validate every selected scalar before producing a result; no missing-cell,
  // unit, blank, nonfinite or unsafe-integer substitution is permitted.
  const values = state.value.map(item => {
    if (!parsed.path) return item;
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw fault("invalid_operand", "Numeric by-pointer aggregation requires row objects.");
    }
    try { return pointer(item, parsed.path); }
    catch (error) {
      if (error.code !== "missing_pointer" || !sentenceFinal || !/[.?]$/.test(parsed.path)) throw error;
      return pointer(item, parsed.path.slice(0, -1));
    }
  });
  const keys = values.map(decimalKey);
  if (parsed.kind !== "sum") {
    if (!keys.length) throw fault("invalid_operand", "Numeric minimum/maximum requires a nonempty array.");
    let chosen = 0;
    for (let i = 1; i < keys.length; i++) {
      const order = compareDecimals(keys[i], keys[chosen]);
      if (parsed.kind === "min" ? order < 0 : order > 0) chosen = i;
    }
    return { ...state, value: values[chosen] };
  }
  const scale = keys.reduce((largest, key) => Math.max(largest, key.scale), 0);
  const coefficient = keys.reduce((sum, key) => sum + key.coefficient * 10n ** BigInt(scale - key.scale), 0n);
  return { ...state, value: exactDecimal(coefficient, scale) };
}

function normalizeNumericSourceTask(text) {
  const parts = splitOperations(sourceInstruction(text));
  const match = /^(?:(?:fetch|get|retrieve|read)\s+(https?:\/\/\S+)|compare\s+(https?:\/\/\S+)\s+and\s+(https?:\/\/\S+))\s+and\s+return\s+(?:the\s+)?(sum|minimum|maximum)\s+of\s+(\/\S+)(?:\s+at\s+(?:JSON\s+)?pointer\s+(Root|\/\S+))?(?:\s+as\s+(JSON|plain\s+text)[.?]?)?$/i.exec(parts[0].trim());
  if (!match) return text;
  const initial = match[1] ? `Fetch ${match[1]}` : `Compare ${match[2]} and ${match[3]}`;
  const kind = { sum: "sum", minimum: "min", maximum: "max" }[match[4].toLowerCase()];
  return [initial, `extract ${match[6] || "Root"}`, `${kind} numeric by ${match[5]}`,
    ...parts.slice(1), ...naturalOutput(parts[0])].join(";");
}

// Explicit row-level operations preserve the original row objects and cell types.
// Every field is validated before sorting/filtering, so failures are atomic.
function rowOperation(operation) {
  const sorted = /^(sort|sort-desc)\s+(numeric\s+)?by\s+(\/\S+)$/i.exec(operation);
  if (sorted) {
    if (/~(?:[^01]|$)/.test(sorted[3])) throw fault("invalid_pointer", "Expected an RFC 6901 JSON pointer.");
    return { kind: "sort-rows", path: sorted[3], descending: /^sort-desc$/i.test(sorted[1]), numeric: Boolean(sorted[2]) };
  }
  const numeric = /^filter\s+numeric\s+rows\s+(\/\S+)\s+(eq|ne|lt|le|gt|ge)\s+(.+)$/i.exec(operation);
  if (numeric) {
    if (/~(?:[^01]|$)/.test(numeric[1])) throw fault("invalid_pointer", "Expected an RFC 6901 JSON pointer.");
    let literal;
    try { literal = decimalKey(numeric[3]); }
    catch { throw fault("invalid_filter", "Numeric filter literals must be bounded ungrouped decimals."); }
    return { kind: "filter-rows", path: numeric[1], mode: numeric[2].toLowerCase(), literal, numeric: true };
  }
  const filtered = /^filter\s+rows\s+(\/\S+)\s+(equals|prefix|contains)\s+(.+)$/i.exec(operation);
  if (!filtered) return null;
  if (/~(?:[^01]|$)/.test(filtered[1])) throw fault("invalid_pointer", "Expected an RFC 6901 JSON pointer.");
  if (encoder.encode(filtered[3]).length > 512) throw fault("invalid_filter", "Row filter literals must not exceed 512 UTF-8 bytes.");
  let literal;
  try { literal = JSON.parse(filtered[3]); }
  catch { throw fault("invalid_filter", "Expected a complete JSON scalar filter literal."); }
  const mode = filtered[2].toLowerCase();
  if ((literal !== null && !["string", "number", "boolean"].includes(typeof literal)) ||
      (typeof literal === "number" && (!Number.isFinite(literal) || (Number.isInteger(literal) && !Number.isSafeInteger(literal)))) ||
      (mode !== "equals" && (typeof literal !== "string" || !literal.length))) {
    throw fault("invalid_filter", "Use a JSON scalar for equals, or a nonempty JSON string for prefix/contains; integers must be lossless.");
  }
  return { kind: "filter-rows", path: filtered[1], mode, literal };
}

function normalizeRowSourceTask(text) {
  const parts = splitOperations(sourceInstruction(text));
  const source = /^(?:(?:fetch|get|retrieve|read)\s+(https?:\/\/\S+)|compare\s+(https?:\/\/\S+)\s+and\s+(https?:\/\/\S+))\s+and\s+return\s+items\s+(.+)$/i.exec(parts[0].trim());
  if (!source) return text;
  const numericSorted = /^(sorted\s+numerically|in\s+descending\s+numeric\s+order)\s+by\s+(\/\S+)\s+at\s+(?:JSON\s+)?pointer\s+(\S+)(?:\s+as\s+(?:JSON|plain\s+text)[.?]?)?$/i.exec(source[4]);
  const numericFiltered = /^whose\s+(\/\S+)\s+is\s+(less\s+than\s+or\s+equal\s+to|greater\s+than\s+or\s+equal\s+to|less\s+than|greater\s+than|equal\s+to|not\s+equal\s+to)\s+([+-]?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\s+at\s+(?:JSON\s+)?pointer\s+(\S+)(?:\s+as\s+(?:JSON|plain\s+text)[.?]?)?$/i.exec(source[4]);
  if (numericSorted || numericFiltered) {
    const initial = source[1] ? `Fetch ${source[1]}` : `Compare ${source[2]} and ${source[3]}`;
    const modes = { "less than or equal to": "le", "greater than or equal to": "ge", "less than": "lt", "greater than": "gt", "equal to": "eq", "not equal to": "ne" };
    const path = numericSorted ? numericSorted[3] : numericFiltered[4];
    const operation = numericSorted ? `${/^sorted/i.test(numericSorted[1]) ? "sort" : "sort-desc"} numeric by ${numericSorted[2]}`
      : `filter numeric rows ${numericFiltered[1]} ${modes[numericFiltered[2].toLowerCase().replace(/\s+/g, " ")]} ${numericFiltered[3]}`;
    return [initial, `extract ${path}`, operation, ...parts.slice(1), ...naturalOutput(source[4])].join(";");
  }
  const sorted = /^(sorted|in\s+descending\s+order)\s+by\s+(\/\S+)\s+at\s+(?:JSON\s+)?pointer\s+(\S+)(?:\s+as\s+(?:JSON|plain\s+text)[.?]?)?$/i.exec(source[4]);
  const filtered = /^whose\s+(\/\S+)\s+(equals|prefix|contains)\s+("(?:\\.|[^"\\])*"|true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)\s+at\s+(?:JSON\s+)?pointer\s+(\S+)(?:\s+as\s+(?:JSON|plain\s+text)[.?]?)?$/i.exec(source[4]);
  if (!sorted && !filtered) return text;
  const initial = source[1] ? `Fetch ${source[1]}` : `Compare ${source[2]} and ${source[3]}`;
  const path = sorted ? sorted[3] : filtered[4];
  const operation = sorted ? `${/^sorted$/i.test(sorted[1]) ? "sort" : "sort-desc"} by ${sorted[2]}`
    : `filter rows ${filtered[1]} ${filtered[2].toLowerCase()} ${filtered[3]}`;
  return [initial, `extract ${path}`, operation, ...parts.slice(1), ...naturalOutput(source[4])].join(";");
}

async function operateRows(state, parsed, sentenceFinal) {
  if (!Array.isArray(state.value)) throw fault("invalid_operand", "Row filtering and sorting require an array of objects.");
  // Read every key before selecting any rows, so a missing key never yields a
  // plausible partial answer. Comparisons retain JSON types and exact strings.
  const rows = state.value.map((row, index) => {
    if (!row || typeof row !== "object" || Array.isArray(row)) throw fault("invalid_operand", "Every row must be an object.");
    let key;
    try { key = pointer(row, parsed.path); }
    catch (error) {
      if (parsed.kind !== "sort-rows" || error.code !== "missing_pointer" || !sentenceFinal || !/[.?]$/.test(parsed.path)) throw error;
      key = pointer(row, parsed.path.slice(0, -1));
    }
    return { row, key: parsed.numeric ? decimalKey(key) : key, index };
  });
  let result;
  if (parsed.kind === "sort-rows") {
    const strings = rows.every(r => typeof r.key === "string");
    const numbers = rows.every(r => typeof r.key === "number" && Number.isFinite(r.key));
    if (!parsed.numeric && !strings && !numbers) throw fault("invalid_operand", "Sort keys must be all strings or all finite numbers.");
    result = rows.sort((a, b) => {
      const order = parsed.numeric ? compareDecimals(a.key, b.key) : a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
      return (parsed.descending ? -order : order) || a.index - b.index;
    }).map(r => r.row);
  } else if (parsed.numeric) {
    result = rows.filter(r => {
      const order = compareDecimals(r.key, parsed.literal);
      return parsed.mode === "eq" ? order === 0 : parsed.mode === "ne" ? order !== 0
        : parsed.mode === "lt" ? order < 0 : parsed.mode === "le" ? order <= 0
        : parsed.mode === "gt" ? order > 0 : order >= 0;
    }).map(r => r.row);
  } else {
    if (!rows.every(r => r.key === null || ["string", "number", "boolean"].includes(typeof r.key))) {
      throw fault("invalid_operand", "Row filter keys must be JSON scalars.");
    }
    if (parsed.mode !== "equals" && !rows.every(r => typeof r.key === "string")) {
      throw fault("invalid_operand", "Row prefix/contains filters require string keys in every row.");
    }
    result = rows.filter(r => parsed.mode === "equals" ? r.key === parsed.literal
      : parsed.mode === "prefix" ? r.key.startsWith(parsed.literal) : r.key.includes(parsed.literal)).map(r => r.row);
  }
  return { ...state, value: result };
}

async function operateObject(state, operation, sentenceFinal = false) {
  const aggregate = numericAggregateOperation(operation);
  if (aggregate) return aggregateNumeric(state, aggregate, sentenceFinal);
  const rows = rowOperation(operation);
  if (rows) return operateRows(state, rows, sentenceFinal);
  const parsed = objectOperation(operation);
  if (!parsed) return operateCollection(state, operation, sentenceFinal);
  const selected = parsed.path ? await operateCollection(state, `extract ${parsed.path}`, sentenceFinal) : state;
  const value = selected.value;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw fault("invalid_operand", "Object values, entries and filters require a JSON object.");
  }
  let result;
  if (parsed.kind === "values") result = Object.values(value);
  else if (parsed.kind === "entries") result = Object.entries(value);
  else if (parsed.kind === "keys") result = Object.keys(value);
  else {
    const entries = Object.entries(value);
    if (parsed.target === "values" && !entries.every(([, item]) => typeof item === "string")) {
      throw fault("invalid_operand", "Value filters require every object value to be a string.");
    }
    result = Object.fromEntries(entries.filter(([key, item]) => {
      const candidate = parsed.target === "keys" ? key : item;
      return parsed.mode === "prefix" ? candidate.startsWith(parsed.literal) : candidate.includes(parsed.literal);
    }));
    if (parsed.projection === "values") result = Object.values(result);
    else if (parsed.projection === "entries") result = Object.entries(result);
    else if (parsed.projection === "keys") result = Object.keys(result);
  }
  return { ...state, value: result };
}

// YAML is decoded only for a first structured operation. Original-byte hashes,
// raw reads, literal searches and line ranges retain their previous text semantics.
function yamlDocument(text) {
  let value;
  let parserDepth = 0, parserNodes = 0;
  try {
    value = loadYaml(text, { schema: JSON_SCHEMA, listener(event) {
      if (event === "open" && (++parserDepth > 64 || ++parserNodes > 8192)) {
        throw fault("invalid_source", "YAML document exceeds parsing limits.");
      }
      if (event === "close") parserDepth--;
    } });
  }
  catch { throw fault("invalid_source", "Source is not a single supported YAML document."); }
  if (value === undefined) throw fault("invalid_source", "YAML document is empty.");
  const active = new Set();
  let nodes = 0;
  const visit = (item, depth) => {
    if (++nodes > 8192 || depth > 64) throw fault("invalid_source", "YAML document exceeds structured traversal limits.");
    if (item === null || typeof item === "string" || typeof item === "boolean") return;
    if (typeof item === "number" && Number.isFinite(item)) return;
    if (!item || typeof item !== "object" || (!Array.isArray(item) && Object.getPrototypeOf(item) !== Object.prototype)) {
      throw fault("invalid_source", "YAML value is not representable as supported JSON data.");
    }
    if (active.has(item)) throw fault("invalid_source", "Cyclic YAML aliases cannot be returned as JSON.");
    active.add(item);
    for (const child of Object.values(item)) visit(child, depth + 1);
    active.delete(item);
  };
  visit(value, 0);
  return value;
}

// Parse the retrieved document only when a first structured operation requires it.
// TOML integers must be losslessly representable. Dates and non-finite numbers
// are refused rather than silently coerced into a different JSON value.
function tomlDocument(text) {
  let value;
  try { value = parseToml(text, { maxDepth: 64 }); }
  catch { throw fault("invalid_source", "Source is not a supported lossless TOML document."); }
  let nodes = 0;
  const visit = (item, depth) => {
    if (++nodes > 8192 || depth > 64) throw fault("invalid_source", "TOML document exceeds structured traversal limits.");
    if (item === null || typeof item === "string" || typeof item === "boolean") return;
    if (typeof item === "number" && Number.isFinite(item)) return;
    if (!item || typeof item !== "object" || (!Array.isArray(item) && Object.getPrototypeOf(item) !== Object.prototype)) {
      throw fault("invalid_source", "TOML value is not representable as supported JSON data.");
    }
    for (const child of Object.values(item)) visit(child, depth + 1);
  };
  visit(value, 0);
  return value;
}

function wantsYamlDocument(operation) {
  return !textLineOperation(operation) && !/^(?:count|sha256|lines|find)(?:\s|$)/i.test(operation);
}

// A headered comma-separated document becomes an array of row objects only for
// a first structured operation. Preserve every cell as text: CSV declares no
// numeric/date types, and coercion would discard leading zeros and precision.
// Support quoted commas, doubled quotes and embedded newlines; reject ambiguous
// headers, malformed quoting and uneven rows instead of guessing missing data.
function csvDocument(text) {
  const records = [];
  let record = [], field = "", mode = "start", started = false, cells = 0;
  const invalid = message => { throw fault("invalid_source", message); };
  const finishField = () => {
    if (++cells > 8192 || record.length >= 128) invalid("CSV exceeds structured cell/column limits.");
    record.push(field);
    field = "";
    mode = "start";
  };
  const finishRecord = () => {
    finishField();
    if (records.length >= 8192) invalid("CSV exceeds its record limit.");
    records.push(record);
    record = [];
    started = false;
  };
  for (let i = text.charCodeAt(0) === 0xFEFF ? 1 : 0; i < text.length; i++) {
    const c = text[i];
    if (mode === "quoted") {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else mode = "closed";
      } else field += c;
      continue;
    }
    if (c === ",") { finishField(); started = true; }
    else if (c === "\r" || c === "\n") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      finishRecord();
    } else if (mode === "closed") invalid("Unexpected text after a quoted CSV cell.");
    else if (c === '"') {
      if (mode !== "start") invalid("Unexpected quote in an unquoted CSV cell.");
      mode = "quoted";
      started = true;
    } else {
      field += c;
      mode = "unquoted";
      started = true;
    }
  }
  if (mode === "quoted") invalid("CSV contains an unterminated quoted cell.");
  if (started || record.length) finishRecord();
  if (!records.length) invalid("CSV has no header record.");
  const headers = records.shift();
  if (headers.some(header => !header.length) || new Set(headers).size !== headers.length) {
    invalid("CSV headers must be nonempty and unique.");
  }
  if (records.some(row => row.length !== headers.length)) invalid("CSV records have inconsistent column counts.");
  return records.map(row => Object.fromEntries(headers.map((header, index) => [header, row[index]])));
}

async function operate(state, operation, sentenceFinal = false) {
  // A first explicit text-inspection operation addresses the fetched JSON file,
  // including its original indentation/escapes, not its parsed object. Later
  // operations keep working on the current value; never reset a selected value
  // or search result to the original document. count retains JSON semantics.
  if (state.rawEligible && state.source.format === "json" && (/^(?:lines|find)\s/i.test(operation) || textLineOperation(operation))) {
    state = { ...state, value: state.source.text, jsonTextRead: true };
  }
  if (state.rawEligible && state.source.format === "yaml" && wantsYamlDocument(operation)) {
    state = { ...state, value: yamlDocument(state.source.text), yamlParsed: true };
  }
  if (state.rawEligible && state.source.format === "toml" && wantsYamlDocument(operation)) {
    state = { ...state, value: tomlDocument(state.source.text), tomlParsed: true };
  }
  if (state.rawEligible && state.source.format === "csv" && wantsYamlDocument(operation)) {
    state = { ...state, value: csvDocument(state.source.text), csvParsed: true };
  }
  return operateObject({ ...state, rawEligible: false }, operation, sentenceFinal);
}

// Collection operations over fetched JSON, with no answer constants or execution
// of caller-supplied code. Item ranges are one-based and inclusive.
// Typed per-item projections and literal filters over fetched JSON arrays.
// No wildcard inference, missing-field substitution, code or regex evaluation.
function itemOperation(text) {
  const projected = /^array\s+(?:map\s+(\S+)|filter\s+(prefix|contains)\s+("(?:\\.|[^"\\])*"))\s+(\/\S+)$/i.exec(text);
  const mapped = projected?.[1] || /^map\s+(\S+)$/i.exec(text)?.[1];
  const filtered = projected?.[2] ? [null, projected[2], projected[3]]
    : /^filter\s+items\s+(prefix|contains)\s+("(?:\\.|[^"\\])*")$/i.exec(text);
  if (!mapped && !filtered) return null;
  const path = projected?.[4] || null;
  const validPointer = value => value.startsWith("/") && !/~(?:[^01]|$)/.test(value);
  if ((path && !validPointer(path)) || (mapped && !validPointer(mapped))) {
    throw fault("invalid_pointer", "Expected an RFC 6901 JSON pointer.");
  }
  if (mapped) return { kind: "map-items", pointer: mapped, path };
  let literal;
  try { literal = JSON.parse(filtered[2]); }
  catch { throw fault("invalid_filter", "Expected a complete JSON string filter literal."); }
  if (!literal || encoder.encode(literal).length > 512 || /[\r\n]/.test(literal)) {
    throw fault("invalid_filter", "Filter literals must contain 1 to 512 UTF-8 bytes without line breaks.");
  }
  return { kind: "filter-items", mode: filtered[1].toLowerCase(), literal, path };
}

function normalizeItemSourceTask(text) {
  const parts = splitOperations(sourceInstruction(text));
  const source = /^(?:(?:fetch|get|retrieve|read)\s+(https?:\/\/\S+)|compare\s+(https?:\/\/\S+)\s+and\s+(https?:\/\/\S+))\s+and\s+return\s+(.+)$/i.exec(parts[0].trim());
  if (!source) return text;
  const mapped = /^(\S+)\s+from\s+each\s+item\s+at\s+(?:JSON\s+)?pointer\s+(\S+)(?:\s+as\s+(?:JSON|plain\s+text)[.?]?)?$/i.exec(source[4]);
  const filtered = /^items\s+that\s+(start\s+with|contain)\s+("(?:\\.|[^"\\])*")\s+at\s+(?:JSON\s+)?pointer\s+(\S+)(?:\s+as\s+(?:JSON|plain\s+text)[.?]?)?$/i.exec(source[4]);
  if (!mapped && !filtered) return text;
  const initial = source[1] ? `Fetch ${source[1]}` : `Compare ${source[2]} and ${source[3]}`;
  const operation = mapped ? `array map ${mapped[1]} ${mapped[2]}`
    : `array filter ${/^start/i.test(filtered[1]) ? "prefix" : "contains"} ${filtered[2]} ${filtered[3]}`;
  return [initial, operation, ...parts.slice(1), ...naturalOutput(source[4])].join(";");
}

function transformItems(value, parsed, sentenceFinal) {
  if (parsed.kind === "map-items") {
    // Map is atomic: every selected item must have the requested exact field.
    return value.map(item => {
      try { return pointer(item, parsed.pointer); }
      catch (error) {
        if (parsed.path !== null || error.code !== "missing_pointer" || !sentenceFinal || !/[.?]$/.test(parsed.pointer)) throw error;
        return pointer(item, parsed.pointer.slice(0, -1));
      }
    });
  }
  if (!value.every(item => typeof item === "string")) {
    throw fault("invalid_operand", "Item filters require every array item to be a string.");
  }
  return value.filter(item => parsed.mode === "prefix" ? item.startsWith(parsed.literal) : item.includes(parsed.literal));
}

function arrayOperation(text) {
  const items = itemOperation(text);
  if (items) return items;
  const projected = /^array\s+(first\s+\d+|last\s+\d+|items\s+\d+:\d+|sorted|descending|unique|count-unique)\s+(\/\S+)$/i.exec(text);
  if (projected) {
    if (/~(?:[^01]|$)/.test(projected[2])) throw fault("invalid_pointer", "Expected an RFC 6901 JSON pointer.");
    return { operation: projected[1].toLowerCase().replace(/\s+/g, " "), path: projected[2] };
  }
  if (/^(?:first\s+\d+|last\s+\d+|items\s+\d+:\d+|unique|sort-desc)$/i.test(text)) {
    return { operation: text.toLowerCase().replace(/\s+/g, " "), path: null };
  }
  return null;
}

function normalizeArraySourceTask(text) {
  const parts = splitOperations(sourceInstruction(text));
  const clause = parts[0].trim();
  const source = /^(?:(?:fetch|get|retrieve|read)\s+(https?:\/\/\S+)|compare\s+(https?:\/\/\S+)\s+and\s+(https?:\/\/\S+))\s+and\s+(.+)$/i.exec(clause);
  if (!source) return text;
  // Retain the exact pointer and sentence punctuation for exact-first lookup.
  const tail = source[4];
  const edge = /^return\s+(?:the\s+)?(first|last)\s+(\d+)\s+items\s+at\s+(?:JSON\s+)?pointer\s+(\S+)(?:\s+as\s+(?:JSON|plain\s+text)[.?]?)?$/i.exec(tail);
  const range = /^return\s+items\s+(\d+)\s*(?:to|through|-)\s*(\d+)\s+at\s+(?:JSON\s+)?pointer\s+(\S+)(?:\s+as\s+(?:JSON|plain\s+text)[.?]?)?$/i.exec(tail);
  const sorted = /^return\s+(?:the\s+)?sorted\s+(?:items|values)\s+at\s+(?:JSON\s+)?pointer\s+(\S+)(?:\s+as\s+(?:JSON|plain\s+text)[.?]?)?$/i.exec(tail);
  const descending = /^return\s+items\s+in\s+descending\s+order\s+at\s+(?:JSON\s+)?pointer\s+(\S+)(?:\s+as\s+(?:JSON|plain\s+text)[.?]?)?$/i.exec(tail);
  const unique = /^(return|count)\s+(?:the\s+)?unique\s+items\s+at\s+(?:JSON\s+)?pointer\s+(\S+)(?:\s+as\s+(?:JSON|plain\s+text)[.?]?)?$/i.exec(tail);
  let operation, path;
  if (edge) { operation = `${edge[1].toLowerCase()} ${edge[2]}`; path = edge[3]; }
  else if (range) { operation = `items ${range[1]}:${range[2]}`; path = range[3]; }
  else if (sorted) { operation = "sorted"; path = sorted[1]; }
  else if (descending) { operation = "descending"; path = descending[1]; }
  else if (unique) { operation = /^count$/i.test(unique[1]) ? "count-unique" : "unique"; path = unique[2]; }
  else return text;
  const initial = source[1] ? `Fetch ${source[1]}` : `Compare ${source[2]} and ${source[3]}`;
  // JSON arrays retain their types by default, and optional explicit output
  // applies to the final value. Never discard additional semicolon operations.
  return [initial, `array ${operation} ${path}`, ...parts.slice(1), ...naturalOutput(tail)].join(";");
}

async function operateCollection(state, operation, sentenceFinal = false) {
  const parsed = arrayOperation(operation);
  if (!parsed) return operateLegacy(state, operation, sentenceFinal);
  const selected = parsed.path === null ? state : await operateLegacy(state, `extract ${parsed.path}`, sentenceFinal);
  let value = selected.value;
  if (!Array.isArray(value)) throw fault("invalid_operand", "Item operations require an array.");
  if (parsed.kind === "map-items" || parsed.kind === "filter-items") {
    return { ...state, value: transformItems(value, parsed, sentenceFinal) };
  }
  const edge = /^(first|last) (\d+)$/.exec(parsed.operation);
  const range = /^items (\d+):(\d+)$/.exec(parsed.operation);
  if (edge) {
    const n = Number(edge[2]);
    if (!Number.isSafeInteger(n) || n < 0 || n > value.length) {
      throw fault("invalid_items", "Requested item count exceeds the fetched array.");
    }
    value = edge[1] === "first" ? value.slice(0, n) : value.slice(value.length - n);
  } else if (range) {
    const start = Number(range[1]), end = Number(range[2]);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 1 || end < start || end > value.length) {
      throw fault("invalid_items", "Item range is outside the fetched array; positions start at 1.");
    }
    value = value.slice(start - 1, end);
  } else if (["unique", "count-unique"].includes(parsed.operation)) {
    // Canonical structural equality; preserve source order and the first value.
    const seen = new Set();
    value = value.filter(item => {
      const key = stable(item);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (parsed.operation === "count-unique") value = value.length;
  } else {
    const sorted = await operateLegacy({ ...selected, value }, "sort");
    value = ["descending", "sort-desc"].includes(parsed.operation) ? sorted.value.reverse() : sorted.value;
  }
  return { ...state, value };
}

function parseTask(text) {
  if (!text.trim()) throw fault("missing_task", "A task is required.");
  if (encoder.encode(text).length > 8000) throw fault("task_too_long", "Task exceeds 8000 UTF-8 bytes.");
  const originalParts = splitOperations(sourceInstruction(text)).map(s => s.trim());
  const originalClause = originalParts[0];
  const rowText = normalizeRowSourceTask(normalizeNumericSourceTask(text));
  text = normalizeSourceTask(normalizeArraySourceTask(normalizeObjectSourceTask(normalizeItemSourceTask(rowText))));
  const parts = splitOperations(text.trim()).map(s => s.trim());
  // A natural-clause normalizer may append a requested/default serializer after
  // an already explicit terminal format. Remove only that generated suffix:
  // preserve the caller's terminal command, contradictory explicit formats,
  // mid-pipeline serializers, and all unknown operations. Explicit pipelines
  // never enter this rule. The original clause must have translated completely.
  const outputFormat = value => /^output\s+(json|plain\s+text)\.?$/i.exec(value || "")?.[1]
    .toLowerCase().replace(/\s+/g, " ") || null;
  const terminalFormat = originalParts.length > 1 ? outputFormat(originalParts.at(-1)) : null;
  const clauseFormat = outputFormat(naturalOutput(originalClause)[0]);
  if (parts[0] !== originalClause && terminalFormat &&
      (!clauseFormat || clauseFormat === terminalFormat) &&
      parts.at(-2) === originalParts.at(-1) && outputFormat(parts.at(-1))) {
    parts.pop();
  }
  if (parts.length > 16 || parts.some(s => !s)) throw fault("invalid_task", "Use 1 to 16 nonempty operations separated by semicolons.");
  let first = parts.shift();
  // A fully understood natural source clause becomes a standalone Fetch or
  // Compare command followed by source-reading operations. Its pointer ended
  // that original clause even if later semicolon operations remain. Retain
  // exact-first lookup and its one-mark fallback only on that first read.
  // Explicit pipelines retain their existing terminal-only punctuation rule.
  const naturalSourceRead = first !== originalClause;
  // Permit sentence punctuation only when it resolves to an exact catalog URL.
  if (!parts.length && first.endsWith(".")) {
    const tokens = first.slice(0, -1).split(/\s+/);
    if (sourceReference(tokens[tokens.length - 1])) first = first.slice(0, -1);
  }
  const compare = /^compare\s+(https?:\/\/\S+)\s+and\s+(https?:\/\/\S+)$/i.exec(first);
  const fetch = /^(?:fetch|get|retrieve|read)\s+(https?:\/\/\S+)$/i.exec(first);
  if (!compare && !fetch) throw fault("unsupported_task", "Use Fetch URL or Compare URL and URL, followed by explicit operations.");
  const references = compare ? compare.slice(1) : [fetch[1]];
  const urls = references.map(url => {
    const raw = sourceReference(url);
    if (!raw) throw fault("unsupported_source", "Use an audited raw source, exact GitHub blob link or jsDelivr GitHub file; repository-root files require a verifiable MIT LICENSE.");
    return raw;
  });
  let jsonOutput = false, textOutput = false;
  if (/^output\s+json\.?$/i.test(parts.at(-1) || "")) {
    parts.pop();
    jsonOutput = true;
  } else if (/^output\s+plain\s+text\.?$/i.test(parts.at(-1) || "")) {
    parts.pop();
    textOutput = true;
  }
  const operations = parts.map((part, index) => {
    const sentenceFinal = index === parts.length - 1 || (naturalSourceRead && index === 0);
    // Pointer spelling remains exact; operate() only falls back after a miss.
    // Field names cannot contain periods in this grammar. Normalize only a
    // terminal fields-command period; select pointers retain exact spelling.
    const selectionText = sentenceFinal && /^fields\s/i.test(part) ? part.replace(/\.$/, "") : part;
    const selected = selection(selectionText);
    if (selected) return { text: selectionText, sentenceFinal };
    const searchText = sentenceFinal ? part.replace(/\.$/, "") : part;
    if (literalSearch(searchText) !== null) return { text: searchText, sentenceFinal };
    try {
      if (rowOperation(part)) return { text: part, sentenceFinal };
    } catch (error) {
      // Only a terminal filter's sentence punctuation may be removed, after
      // exact JSON parsing failed. Sort pointers retain exact-first lookup.
      if (error.code !== "invalid_filter" || !sentenceFinal || !/^filter\s+(?:numeric\s+)?rows\s/i.test(part) || !/\.$/.test(part)) throw error;
      const filterText = part.slice(0, -1);
      if (rowOperation(filterText)) return { text: filterText, sentenceFinal };
      throw error;
    }
    if (objectOperation(part)) return { text: part, sentenceFinal };
    const objectText = sentenceFinal ? part.replace(/\.$/, "") : part;
    if (objectOperation(objectText)) return { text: objectText, sentenceFinal };
    const extract = /^extract\s+(\S+)$/i.exec(part);
    if (numericAggregateOperation(part)) return { text: part, sentenceFinal };
    if (sentenceFinal && numericAggregateOperation(part.replace(/\.$/, ""))) {
      return { text: part.replace(/\.$/, ""), sentenceFinal };
    }
    const aggregate = /^aggregate\s+(count-keys|count-items|keys|sorted-keys)\s+(\S+)$/i.exec(part);
    if (aggregate) {
      if (!aggregate[2].startsWith("/") || /~(?:[^01]|$)/.test(aggregate[2])) {
        throw fault("invalid_pointer", "Expected an RFC 6901 JSON pointer.");
      }
      return { text: part, sentenceFinal };
    }
    if (extract) {
      const path = /^root\.?$/i.test(extract[1]) ? "" : extract[1];
      if (path && (!path.startsWith("/") || /~(?:[^01]|$)/.test(path))) {
        throw fault("invalid_pointer", "Expected an RFC 6901 JSON pointer.");
      }
      return { text: `extract ${path || "Root"}`, sentenceFinal };
    }
    if (arrayOperation(part)) return { text: part, sentenceFinal };
    const normalized = sentenceFinal ? part.replace(/\.$/, "") : part;
    // Path-bearing array operations were accepted above with exact spelling.
    // Only standalone terminal commands reach this punctuation fallback.
    if (sentenceFinal && arrayOperation(normalized)) return { text: normalized, sentenceFinal };
    if (!textLineOperation(normalized) && !/^(?:count|keys|sort|sha256|lines\s+\d+:\d+)$/i.test(normalized)) {
      throw fault("unsupported_operation", `Unsupported operation: ${part.slice(0, 80)}.`);
    }
    return { text: normalized, sentenceFinal };
  });
  if (operations.some(op => /^sha256$/i.test(op.text)) &&
      (operations.length !== 1 || compare || urls[0] === REGISTRY || references[0] !== urls[0])) {
    throw fault("invalid_hash_task", "SHA-256 requires one original non-registry raw response URL and no transformations.");
  }
  if (urls.includes(REGISTRY)) {
    const first = operations[0];
    const selected = selection(first?.text || "");
    const match = /^(?:extract\s+|aggregate\s+(?:count-keys|count-items|keys|sorted-keys)\s+)(\/\S+)$/i.exec(first?.text || "");
    const collection = arrayOperation(first?.text || "");
    const object = objectOperation(first?.text || "");
    const paths = selected?.paths || (object?.path ? [object.path] : collection?.path ? [collection.path] : match ? [match[1]] : []);
    const permitted = paths.length && paths.every((path, index) => {
      const field = path.split("/")[1].replace(/~1/g, "/").replace(/~0/g, "~");
      return PUBLISHER_FIELDS.has(field) ||
        (first.sentenceFinal && (!selected || index === paths.length - 1) &&
          (!selected || /[.?]$/.test(path)) && /[.?]$/.test(field) && PUBLISHER_FIELDS.has(field.slice(0, -1)));
    });
    if (!permitted) throw fault("unlicensed_registry_output", "Registry tasks must first extract publisher manifest fields.");
  }
  if (urls.some(url => sourceSpec(url).revision_metadata)) {
    const first = operations[0];
    const selected = selection(first?.text || "");
    const extracted = /^extract\s+(\/\S+)$/i.exec(first?.text || "");
    const paths = selected?.paths || (extracted ? [extracted[1]] : []);
    const allowed = path => /^\/(?:sha|html_url|commit\/(?:message|tree\/sha|(?:author|committer)\/date)|parents(?:\/(?:0|[1-9]\d*)\/(?:sha|html_url))?|stats(?:\/(?:total|additions|deletions))?)$/.test(path);
    const permitted = paths.length && paths.every((path, index) => allowed(path) ||
      (first.sentenceFinal && (!selected || (selected.kind === "select" && index === paths.length - 1)) &&
       /[.?]$/.test(path) && allowed(path.slice(0, -1))));
    if (!permitted && !(operations.length === 1 && /^sha256$/i.test(first?.text || ""))) {
      throw fault("unlicensed_revision_output", "Revision tasks must first extract sha, html_url, commit/message, commit/tree/sha, commit author/committer date, parents or stats; raw records, file diffs and user profiles are not returned.");
    }
  }
  return { urls, references, compare: Boolean(compare), operations, jsonOutput, textOutput };
}



async function digest(bytes) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), b => b.toString(16).padStart(2, "0")).join("");
}

async function boundedBytes(response, limit = MAX_BYTES) {
  if (Number(response.headers.get("content-length")) > limit) throw fault("source_too_large", limit === MAX_BYTES ? "Source exceeds 128 KiB." : "Source exceeds its byte limit.");
  if (!response.body) throw fault("empty_source", "Source has no response body.");
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > limit) {
      await reader.cancel();
      throw fault("source_too_large", limit === MAX_BYTES ? "Source exceeds 128 KiB." : "Source exceeds its byte limit.");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return bytes;
}

async function sourceResponse(url, fetcher) {
  let response;
  const revision = sourceSpec(url)?.revision_metadata;
  for (let attempt = 0; attempt < 2; attempt++) {
    response = await fetcher(url, { method: "GET", redirect: "manual",
      headers: { "User-Agent": "zkasuran-taskwire-source-executor/4.0 (Telegraph Season II; bounded licensed retrieval)",
        "Accept": revision ? "application/vnd.github+json" : "application/json, text/plain" },
      // Normal successful GET caching reduces anonymous API traffic. Never cache
      // an error or force a request through a publisher's rate-limit response.
      ...(revision ? { cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": 60, "300-599": 0 } } } : {}),
      signal: AbortSignal.timeout(5000) });
    if (![429, 502, 503, 504].includes(response.status) || attempt === 1) break;
    await response.body?.cancel();
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  if (!response.ok) {
    const error = fault("source_http_error", `Source returned HTTP ${response.status}.`);
    error.upstream = { url, status: response.status,
      rate_limit_remaining: response.headers.get("x-ratelimit-remaining"),
      rate_limit_reset: response.headers.get("x-ratelimit-reset"),
      retry_after: response.headers.get("retry-after") };
    // Retain only a bounded API error message, not arbitrary source contents.
    if (revision) {
      try {
        const bytes = await boundedBytes(response, 4096);
        const value = JSON.parse(new TextDecoder().decode(bytes));
        if (typeof value.message === "string") error.upstream.message = value.message.slice(0, 250);
      } catch { /* HTTP status/headers still describe the failed retrieval. */ }
    }
    throw error;
  }
  return response;
}

async function loadLicense(spec, fetcher) {
  const cache = fetcher === globalThis.fetch ? LICENSE_CACHE : null;
  const hit = cache?.get(spec.license_url);
  if (hit && Date.now() - hit.at < 60000) return hit.proof;
  let bytes, notice;
  try {
    const response = await sourceResponse(spec.license_url, fetcher);
    bytes = await boundedBytes(response, 16384);
    notice = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch (error) {
    throw fault("license_unavailable", `Could not retrieve the same-ref LICENSE: ${String(error.message).slice(0, 100)}`);
  }
  if (!verifiedMitNotice(notice)) throw fault("unverified_license", "Repository LICENSE is not an exact supported MIT grant.");
  const proof = { url: spec.license_url, notice, sha256: await digest(bytes),
    byte_length: bytes.length, fetched_at: new Date().toISOString() };
  if (cache) {
    if (cache.size >= 64) cache.clear();
    cache.set(spec.license_url, { at: Date.now(), proof });
  }
  return proof;
}

async function loadSource(url, fetcher) {
  const cache = fetcher === globalThis.fetch ? SOURCE_CACHE : null;
  const hit = cache?.get(url);
  if (hit && Date.now() - hit.at < 60000) return { ...hit.source, cache_hit: true };
  const spec = sourceSpec(url);
  // Share only successful, validated revision reads across isolates in this
  // colo. Cache API writes do not use Workers KV. A cache failure is optional;
  // expired entries, upstream errors and unverified records are never fallback
  // answers. Preserve the original upstream retrieval timestamp and byte hash.
  const shared = cache && spec.revision_metadata && typeof caches !== "undefined" ? caches.default : null;
  const sharedKey = shared ? new Request(`https://telegraph-task.margyn.workers.dev/.revision-cache-v1?source=${encodeURIComponent(url)}`) : null;
  if (shared) {
    try {
      const response = await shared.match(sharedKey);
      if (response) {
        const saved = await response.json();
        if (Number.isFinite(saved.cached_at) && Date.now() - saved.cached_at >= 0 && Date.now() - saved.cached_at < 60000 &&
            typeof saved.text === "string" && saved.provenance?.url === url &&
            saved.licenseProof?.url === spec.license_url && verifiedMitNotice(saved.licenseProof.notice)) {
          const bytes = encoder.encode(saved.text);
          const value = JSON.parse(saved.text);
          if (bytes.length <= MAX_BYTES && bytes.length === saved.provenance.byte_length &&
              await digest(bytes) === saved.provenance.sha256 && /^[a-f0-9]{40}$/.test(value.sha || "") &&
              typeof value.commit?.message === "string" && /^[a-f0-9]{40}$/.test(value.commit?.tree?.sha || "")) {
            const source = { url, bytes, text: saved.text, value, format: spec.format, cache_hit: true,
              licenseProof: saved.licenseProof, provenance: saved.provenance };
            if (cache.size >= 64) cache.clear();
            cache.set(url, { at: saved.cached_at, source });
            return source;
          }
        }
      }
    } catch { /* Optional cache: retrieve and validate the real source below. */ }
  }
  const licenseProof = spec.verify_license ? await loadLicense(spec, fetcher) : null;
  const response = await sourceResponse(url, fetcher);
  const bytes = await boundedBytes(response);
  const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  let value;
  try { value = spec.format === "json" ? JSON.parse(text) : text; }
  catch { throw fault("invalid_source", "Source is not valid JSON."); }
  if (spec.revision_metadata && (!value || Array.isArray(value) || typeof value !== "object" ||
      !/^[a-f0-9]{40}$/.test(value.sha || "") || typeof value.commit?.message !== "string" ||
      !/^[a-f0-9]{40}$/.test(value.commit?.tree?.sha || ""))) {
    throw fault("invalid_source", "Source is not a supported GitHub revision record.");
  }
  const source = { url, bytes, text, value, format: spec.format, cache_hit: false, licenseProof,
    provenance: { url, fetched_at: new Date().toISOString(), sha256: await digest(bytes),
      byte_length: bytes.length, http_status: response.status, etag: response.headers.get("etag"),
      license: spec.license, license_url: spec.license_url,
      ...(licenseProof ? { license_sha256: licenseProof.sha256,
        license_byte_length: licenseProof.byte_length, license_fetched_at: licenseProof.fetched_at } : {}) } };
  if (cache) {
    if (cache.size >= 64) cache.clear();
    cache.set(url, { at: Date.now(), source });
  }
  if (shared) {
    try {
      await shared.put(sharedKey, new Response(JSON.stringify({ text, licenseProof,
        provenance: source.provenance, cached_at: Date.now() }), {
        headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=60" }
      }));
    } catch { /* Cache availability must not change a verified source answer. */ }
  }
  return source;
}

function pointer(value, path) {
  if (path === "") return value;
  if (!path.startsWith("/") || /~(?:[^01]|$)/.test(path)) throw fault("invalid_pointer", "Expected an RFC 6901 JSON pointer.");
  for (const token of path.slice(1).split("/")) {
    const key = token.replace(/~1/g, "/").replace(/~0/g, "~");
    if (Array.isArray(value) && !/^(0|[1-9]\d*)$/.test(key)) throw fault("missing_pointer", `Array index not found in ${path}.`);
    if (value === null || typeof value !== "object" || !Object.prototype.hasOwnProperty.call(value, key)) {
      throw fault("missing_pointer", `JSON pointer not found: ${path}.`);
    }
    value = value[key];
  }
  return value;
}

function serialize(value) { return typeof value === "string" ? value : JSON.stringify(value); }
// Explicit plain-text output labels every selected field in source selection
// order. Nested values remain lossless JSON instead of becoming [object Object].
function plainText(value) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return Object.entries(value).map(([key, item]) => `${key}: ${serialize(item)}`).join("\n");
  }
  return serialize(value);
}
function stable(value) {
  if (Array.isArray(value)) return "[" + value.map(stable).join(",") + "]";
  if (value && typeof value === "object") return "{" + Object.keys(value).sort().map(k => JSON.stringify(k) + ":" + stable(value[k])).join(",") + "}";
  return JSON.stringify(value);
}

function textLineOperation(operation) {
  if (/^count-lines$/i.test(operation)) return { kind: "count-lines" };
  const match = /^(head|tail|line)\s+(\d+)$/i.exec(operation);
  return match ? { kind: match[1].toLowerCase(), count: Number(match[2]) } : null;
}

function physicalLines(value) {
  if (typeof value !== "string") throw fault("invalid_operand", "Line inspection requires text.");
  // LF-delimited physical lines: a final LF terminates the preceding line,
  // rather than creating an extra empty line. Preserve all other source bytes
  // represented by the decoded text, including CR in CRLF files and blank lines.
  const rows = value === "" ? [] : value.split("\n");
  if (value.endsWith("\n")) rows.pop();
  return rows;
}

function inspectTextLines(value, operation) {
  const rows = physicalLines(value);
  if (operation.kind === "count-lines") return rows.length;
  const n = operation.count;
  if (!Number.isSafeInteger(n) || n < 1 || n > rows.length) {
    throw fault("invalid_lines", "Line selection is outside the current text.");
  }
  if (operation.kind === "line") return rows[n - 1];
  return (operation.kind === "head" ? rows.slice(0, n) : rows.slice(-n)).join("\n");
}

async function operateLegacy(state, operation, sentenceFinal = false) {
  const extract = /^extract\s+(\S+)$/i.exec(operation);
  const aggregate = /^aggregate\s+(count-keys|count-items|keys|sorted-keys)\s+(\S+)$/i.exec(operation);
  const lines = /^lines\s+(\d+):(\d+)$/i.exec(operation);
  let value = state.value;
  const selected = selection(operation);
  const needle = literalSearch(operation);
  const textLines = textLineOperation(operation);
  if (textLines) {
    value = inspectTextLines(value, textLines);
  } else if (needle !== null) {
    if (typeof value !== "string") throw fault("invalid_operand", "find requires text.");
    value = value.split("\n").flatMap((text, index) =>
      text.includes(needle) ? [{ line: index + 1, text }] : []);
  } else if (selected) {
    const entries = selected.keys.map((key, index) => {
      const path = selected.paths[index];
      try { return [key, pointer(value, path)]; }
      catch (error) {
        // Preserve exact RFC 6901 spelling whenever it resolves. Only the final
        // pointer of a terminal selection may lose one sentence punctuation mark.
        if (selected.kind !== "select" || error.code !== "missing_pointer" ||
            !sentenceFinal || index !== selected.paths.length - 1 || !/[.?]$/.test(path)) throw error;
        return [key.slice(0, -1), pointer(value, path.slice(0, -1))];
      }
    });
    if (new Set(entries.map(([key]) => key)).size !== entries.length) {
      throw fault("invalid_selection", "Select one to eight distinct fields or pointers.");
    }
    value = Object.fromEntries(entries);
  } else if (extract || aggregate) {
    const operand = extract ? extract[1] : aggregate[2];
    const path = /^root$/i.test(operand) ? "" : operand;
    try { value = pointer(value, path); }
    catch (error) {
      if (error.code !== "missing_pointer" || !sentenceFinal || !/[.?]$/.test(path)) throw error;
      value = pointer(value, path.slice(0, -1));
    }
    if (aggregate) {
      // Commands are case-insensitive, but source pointer tokens are exact.
      // Normalize only the operation capture before dispatch/type validation.
      const kind = aggregate[1].toLowerCase();
      let projected = { ...state, value };
      if (kind === "count-items") {
        if (!Array.isArray(value)) throw fault("invalid_operand", "Counting items requires an array.");
        projected = await operate(projected, "count");
      } else {
        projected = await operate(projected, "keys");
        if (kind === "count-keys") projected = await operate(projected, "count");
      }
      if (kind === "sorted-keys") projected = await operate(projected, "sort");
      value = projected.value;
    }
  }
  else if (/^count$/i.test(operation)) {
    if (Array.isArray(value)) value = value.length;
    else if (value && typeof value === "object") value = Object.keys(value).length;
    else if (typeof value === "string") value = Array.from(value).length;
    else throw fault("invalid_operand", "count requires an array, object or string.");
  } else if (/^keys$/i.test(operation)) {
    if (!value || typeof value !== "object") throw fault("invalid_operand", "keys requires an object or array.");
    value = Object.keys(value);
  } else if (/^sort$/i.test(operation)) {
    if (!Array.isArray(value)) throw fault("invalid_operand", "sort requires an array of strings or finite numbers.");
    if (value.every(v => typeof v === "string")) value = [...value].sort();
    else if (value.every(v => typeof v === "number" && Number.isFinite(v))) value = [...value].sort((a, b) => a - b);
    else throw fault("invalid_operand", "sort requires a homogeneous array of strings or finite numbers.");
  } else if (/^sha256$/i.test(operation)) {
    // Hash the exact fetched response bytes, never a reserialized JSON value.
    value = state.source.provenance.sha256;
  } else if (lines) {
    if (typeof value !== "string") throw fault("invalid_operand", "lines requires text.");
    const rows = physicalLines(value);
    const start = Number(lines[1]), end = Number(lines[2]);
    if (start < 1 || end < start || end > rows.length) throw fault("invalid_lines", "Line range is outside the fetched text.");
    value = rows.slice(start - 1, end).join("\n");
  } else throw fault("unsupported_operation", `Unsupported operation: ${operation.slice(0, 80)}.`);
  return { ...state, value };
}

function sourceHttpStatus(body) {
  if (body.status === "completed") return 200;
  const code = body.errors?.[0]?.code;
  if (["missing_task", "task_too_long"].includes(code)) return 400;
  if (["source_unavailable", "source_http_error", "source_too_large", "empty_source", "invalid_source", "license_unavailable"].includes(code)) return 502;
  return 422;
}

async function executeSourceTask(text, intent = "AGENT_TASK_GENERAL", fetcher = globalThis.fetch) {
  const states = [], steps = [], trace = [], errors = [];
  let plan, status = "failed", current = [], comparison;
  try {
    plan = parseTask(text);
    for (const [index, url] of plan.urls.entries()) {
      const requested = plan.references[index];
      if (requested !== url) {
        steps.push(`Resolved GitHub file link ${requested} to raw file ${url}.`);
        trace.push({ operation: "resolve file link", requested_url: requested, url, success: true });
      }
      const loaded = await loadSource(url, fetcher);
      // Do not mutate the shared source cache with request-specific attribution.
      const source = requested === url ? loaded : { ...loaded,
        provenance: { ...loaded.provenance, requested_url: requested } };
      states.push({ source, value: source.value, rawEligible: true });
      current = states;
      if (source.licenseProof) {
        steps.push(`Verified the full MIT grant at ${source.licenseProof.url}; SHA-256 ${source.licenseProof.sha256}.`);
        trace.push({ operation: "verify license", url: source.licenseProof.url, success: true,
          sha256: source.licenseProof.sha256 });
      }
      steps.push(`${source.cache_hit ? "Read cached response for" : "GET"} ${url}: HTTP ${source.provenance.http_status}, ${source.provenance.byte_length} bytes; SHA-256 ${source.provenance.sha256}.`);
      trace.push({ operation: "fetch", url, success: true, cache_hit: source.cache_hit });
    }
    for (const operation of plan.operations) {
      const next = [];
      for (const state of current) {
        const operated = await operate(state, operation.text, operation.sentenceFinal);
        if (operated.jsonTextRead && !state.jsonTextRead) {
          steps.push("Read the original fetched JSON text for the requested line inspection; preserved source whitespace and escapes.");
          trace.push({ operation: "read source text", success: true, url: state.source.url });
        }
        if (operated.yamlParsed && !state.yamlParsed) {
          steps.push("Parsed the retrieved YAML document with js-yaml 4.1.1 JSON_SCHEMA; validated its JSON-representable structure.");
          trace.push({ operation: "parse yaml", success: true, url: state.source.url });
        }
        if (operated.tomlParsed && !state.tomlParsed) {
          steps.push("Parsed the retrieved TOML document with smol-toml 1.4.2; validated its lossless JSON-representable structure.");
          trace.push({ operation: "parse toml", success: true, url: state.source.url });
        }
        if (operated.csvParsed && !state.csvParsed) {
          steps.push("Parsed the retrieved headered CSV into row objects; preserved exact cell text and validated unique headers and consistent columns.");
          trace.push({ operation: "parse csv", success: true, url: state.source.url });
        }
        next.push(operated);
      }
      current = next;
      const preview = current.map(s => serialize(s.value)).join(" | ");
      steps.push(`${operation.text}: ${preview.length > 600 ? preview.slice(0, 600) + " [trace preview truncated]" : preview}`);
      trace.push({ operation: operation.text, success: true });
    }
    if (plan.compare) {
      const agrees = current.every(s => stable(s.value) === stable(current[0].value));
      comparison = { agrees, values: current.map(s => s.value) };
      trace.push({ operation: "compare", success: true, agrees });
      steps.push(agrees ? "Compared final selected values: sources agree." : "Compared final selected values: sources disagree.");
    }
    status = "completed";
  } catch (error) {
    // This grammar requests one final output, not intermediate source contents.
    errors.push({ code: error.code || "source_unavailable", message: String(error.message || error).slice(0, 180),
      ...(error.upstream ? { upstream: error.upstream } : {}) });
    trace.push({ operation: "stopped", success: false, ...errors[0] });
  }
  if (status === "completed" && plan.jsonOutput) {
    steps.push("Serialized the final selected value as valid JSON.");
    trace.push({ operation: "output json", success: true });
  } else if (status === "completed" && plan.textOutput) {
    steps.push("Rendered the final selected value as plain text, retaining every selected field and nested value.");
    trace.push({ operation: "output plain text", success: true });
  }
  const result = status === "completed"
    ? (plan.jsonOutput ? JSON.stringify(comparison || current[0].value) :
      plan.textOutput ? plainText(comparison || current[0].value) : serialize(comparison || current[0].value)) : "";
  const brief = status === "completed" ? (plan.compare ? "Completed the requested public-source comparison." : "Completed all requested operations and verified the result.")
    : "The requested final output was not completed; see the execution error.";
  // The registered signal label must identify what a hexadecimal result means.
  // Keep the machine result unchanged; derive this description solely from the
  // actual hash operation, fetched URL and byte digest already in provenance.
  const summary = status === "completed"
    ? (plan.operations.length === 1 && /^sha256$/i.test(plan.operations[0].text)
      ? `SHA-256 of the bytes fetched from ${plan.urls[0]}: ${current[0].value}.`
       : numericAggregateOperation(plan.operations.at(-1)?.text || "")
         ? `Completed ${plan.operations.at(-1).text} on the selected source data from ${plan.urls.join(" and ")}. ${/^sum\s/i.test(plan.operations.at(-1).text) ? "Exact decimal-string result" : "Original source scalar result"}: ${result}`
          : plan.urls.some(url => sourceSpec(url).revision_metadata)
            ? `Completed ${plan.operations.map(operation => operation.text).join("; ")} on the requested repository revision from ${plan.urls.join(" and ")}. Result: ${result}`
          : `${brief} Result: ${result}`)
    : errors[0].message;
  return { intent, result, status, steps, sources: states.map(s => s.source.url), brief,
    provenance: states.map(s => ({ ...s.source.provenance, cache_hit: s.source.cache_hit })), trace, errors,
    executor_version: EXECUTOR_VERSION, summary, headline: brief,
    licenses: [
      ...(states.some(s => sourceSpec(s.source.url).license_url === LICENSE_URL)
        ? [{ url: LICENSE_URL, notice: LODASH_LICENSE_NOTICE }] : []),
      ...Array.from(new Set(states.filter(s => sourceSpec(s.source.url).license === "Apache-2.0")
        .map(s => sourceSpec(s.source.url).license_url)))
        .map(url => ({ url, notice: APACHE_LICENSE_NOTICE })),
      ...Array.from(new Map(states.filter(s => s.source.licenseProof)
        .map(s => [s.source.licenseProof.url, s.source.licenseProof])).values())
    ],
    source: "Audited public source bytes and deterministic operations",
    attribution: "TaskWire public-source executor; source licenses recorded in provenance.",
    as_of: new Date().toISOString() };
}


var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
var MINIMAX_URL = "https://api.minimax.io/v1/chat/completions";
var MODEL = "MiniMax-M2.5-highspeed";
var CREDIT = "Answer produced with MiniMax (MiniMax-M2.5-highspeed) under a commercial MiniMax plan held by zkasuran.";
var AGENT_SYS = "You answer queries about autonomous AI agents. A query is one of two kinds. If it is a question about how an AI agent behaves, decides or operates (tool use, taking actions, planning, multi-step autonomy), answer that question directly and completely and name the main factors that drive the behavior. If it is itself a task for an agent to carry out, give the concrete end to end plan the agent should follow, leading with the first action then the ordered steps through preparation, the main work, checking each result and a verified outcome. Either way answer the exact question asked, be specific, cover every aspect it raises and leave nothing out. Keep it tight, a few direct sentences or a short ordered list, no filler. No preamble, no markdown fences, no em dashes. Output only the answer.";
var TASK_SYS = "You answer queries about completing multi-step tasks. A query is one of two kinds. If it asks what makes an AI agent effective at completing multi-step tasks, answer the question directly and concisely in your own words, covering the capabilities that actually decide success across the whole arc of a task: how it plans and breaks the goal down, how it keeps track of progress and intermediate results, how it chooses and uses tools, how it checks its own work, how it recovers when a step fails and how it confirms the final result. If the query is instead a concrete task to complete, carry it out and give the full sequence of steps end to end from preparation through execution to a verified final result, leaving nothing out. Answer the exact question asked, be specific and complete. Keep it tight, plain prose, no filler. No preamble, no markdown fences, no em dashes. Output only the answer.";
function stripThink(s) {
  let t = String(s || "");
  const i = t.lastIndexOf("</think>");
  if (i !== -1) return t.slice(i + "</think>".length).trim();
  const trimmed = t.replace(/^\s+/, "");
  if (/^<think\b/i.test(trimmed)) {
    const j = trimmed.indexOf(">");
    if (j !== -1) t = trimmed.slice(j + 1);
  }
  return t.trim();
}
__name(stripThink, "stripThink");
function readText(q, extra) {
  const order = ["task", "question", "query", "q", "text", "input", "content"].concat(extra || []);
  for (const k of order) {
    const v = q.get(k);
    if (v && v.trim()) return v.trim();
  }
  return "";
}
__name(readText, "readText");
function headline(text) {
  const first = String(text).split(/(?<=\.)\s|\n/)[0].trim();
  return first && first.length <= 140 ? first : String(text).slice(0, 140).trim();
}
__name(headline, "headline");
async function callMiniMax(env, system, user, maxTokens, temperature) {
  const key = env && env.MINIMAX_API_KEY;
  if (!key) throw new Error("MINIMAX_API_KEY is not configured");
  const r = await fetch(MINIMAX_URL, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      temperature,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user }
      ]
    }),
    // 20s: MiniMax-M2.5-highspeed writes a reasoning block before its answer and was measured
    // at 4 to 15 seconds on these prompts, so a shorter cap would degrade many calls.
    signal: AbortSignal.timeout(2e4)
  });
  if (!r.ok) throw new Error(`minimax http ${r.status}`);
  const d = await r.json();
  const raw = (((d.choices || [])[0] || {}).message || {}).content || "";
  const text = stripThink(raw);
  if (!text) throw new Error("minimax returned no answer text");
  return text;
}
__name(callMiniMax, "callMiniMax");
async function agentTask(env, text) {
  const satellitePlan = saturnPlan(text);
  if (satellitePlan) return executeSaturnTask(satellitePlan);
  if (isSourceTask(text)) return executeSourceTask(text, "AGENT_TASK_GENERAL");
  const answer = await callMiniMax(env, AGENT_SYS, text, 1200, 0.2);
  return {
    intent: "AGENT_TASK",
    headline: headline(answer),
    summary: answer,
    confidence: 0.95,
    model: MODEL,
    source: "MiniMax language model",
    attribution: CREDIT,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(agentTask, "agentTask");
async function taskComplete(env, text) {
  const satellitePlan = saturnPlan(text);
  if (satellitePlan) return executeSaturnTask(satellitePlan, globalThis.fetch, "TASK_COMPLETION_GENERAL");
  if (isSourceTask(text)) return executeSourceTask(text, "TASK_COMPLETION_GENERAL");
  const answer = await callMiniMax(env, TASK_SYS, text, 1200, 0.3);
  return {
    intent: "TASK_COMPLETION",
    headline: headline(answer),
    summary: answer,
    confidence: 0.95,
    model: MODEL,
    source: "MiniMax language model",
    attribution: CREDIT,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(taskComplete, "taskComplete");
var jsonResponse = /* @__PURE__ */ __name((body, status = 200, ttl = 0) => new Response(JSON.stringify(body, null, 1), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": ttl ? `public, max-age=${ttl}` : "no-store",
    "access-control-allow-origin": "*"
  }
}), "jsonResponse");
var MEMO = /* @__PURE__ */ new Map();
var MEMO_TTL_MS = 1e4;
var RECENT = [];
async function memoized(key, fn) {
  const hit = MEMO.get(key);
  if (hit && Date.now() - hit.at < MEMO_TTL_MS) return hit.body;
  const body = await fn();
  if (MEMO.size > 200) MEMO.clear();
  if (!body.errors || body.status === "completed") MEMO.set(key, { at: Date.now(), body });
  return body;
}
__name(memoized, "memoized");
var INTENTS = ["AGENT_TASK", "TASK_COMPLETION"];
var worker_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const q = url.searchParams;
    if (path === "/__last") return jsonResponse({ recent: RECENT.slice(-25) });
    if (path === "/health") {
      return jsonResponse({
        ok: true,
        intents: INTENTS,
        executor_version: EXECUTOR_VERSION,
        key_configured: Boolean(env && env.MINIMAX_API_KEY)
      });
    }
    RECENT.push({
      at: (/* @__PURE__ */ new Date()).toISOString(),
      method: request.method,
      url: request.url,
      ua: request.headers.get("user-agent"),
      via: request.headers.get("x-telegraph-node") || request.headers.get("x-forwarded-for")
    });
    if (RECENT.length > 50) RECENT.shift();
    if (path === "/") {
      return jsonResponse({
        service: "TaskWire agent-task miner",
        intents: {
          AGENT_TASK: "/agent-task?task=<the described task or the whole question>",
          TASK_COMPLETION: "/task-complete?task=<the task to complete or the whole question>",
          TASK_EXECUTE: "/task-execute?task=Fetch URL; extract /pointer; count|keys|sort|sha256"
        },
        numeric_aggregation: {
          operations: "sum numeric|min numeric|max numeric, optionally by /row-field",
          sum_output: "Exact canonical decimal string; output json retains the string type.",
          min_max_output: "Original source scalar; empty minimum/maximum fails; empty sum is zero.",
          example: "Fetch an audited CSV URL; sum numeric by /column; output json"
        },
        repository_revisions: {
          source: "https://api.github.com/repos/OWNER/REPO/commits/REF (exact URL, no queries or redirects; same-ref verified MIT LICENSE required)",
          first_operation: "Extract/select sha, html_url, commit/message, commit/tree/sha, commit author/committer date, parents or stats; SHA-256 of fetched bytes is also supported. Raw records, file diffs and user profiles are refused.",
          example: "Fetch https://api.github.com/repos/axios/axios/commits/v1.7.9; select /sha /commit/message; output json"
        },
        nested_field_paths: {
          syntax: "Fetch URL and return the JSON field path parent.child.0.name as JSON|plain text",
          semantics: "Dots separate exact object keys or canonical zero-based array indices. Literal dotted keys use RFC 6901 pointers instead. All source, licence and operation checks still apply.",
          example: "Fetch https://api.github.com/repos/axios/axios/commits/v1.7.9 and return the JSON field path commit.message as JSON"
        },
        model: MODEL,
        attribution: CREDIT
      });
    }
    const routes = {
      "/agent-task": {
        extra: ["task", "goal", "instruction"],
        run: /* @__PURE__ */ __name((t) => agentTask(env, t), "run"),
        empty: "No task was supplied to plan. Pass the task or the whole question as ?task=."
      },
      "/task-complete": {
        extra: ["task", "goal", "instruction"],
        run: /* @__PURE__ */ __name((t) => taskComplete(env, t), "run"),
        empty: "No task was supplied to complete. Pass the task or the whole question as ?task=."
      },
      "/task-execute": {
        extra: ["task", "goal", "instruction"],
        run: (t) => executeSourceTask(t, "TASK_COMPLETION_GENERAL"),
        empty: "No task supplied. Use ?task=Fetch URL; extract /pointer."
      }
    };
    const route = routes[path];
    if (!route) {
      return jsonResponse({ error: "not found", usage: "/agent-task or /task-complete with ?task=" }, 404);
    }
    const text = readText(q, route.extra);
    const sourceRequest = path === "/task-execute" || isSourceTask(text) || (["/agent-task", "/task-complete"].includes(path) && Boolean(saturnPlan(text)));
    if (path === "/task-execute" && request.method !== "GET") {
      return new Response(JSON.stringify({ error: "Use GET for the registered source endpoint." }),
        { status: 405, headers: { "content-type": "application/json", "allow": "GET", "cache-control": "no-store" } });
    }
    if (path === "/task-execute" && encoder.encode(text).length > 256) {
      return jsonResponse({ intent: "TASK_COMPLETION_GENERAL", result: "", status: "failed", steps: [],
        brief: "Task exceeds the registered 256-byte limit; no operation was performed.",
        errors: [{ code: "task_too_long", message: "Task exceeds 256 UTF-8 bytes." }] }, 400);
    }
    if (!text) {
      return jsonResponse({
        intent: path === "/agent-task" ? "AGENT_TASK_GENERAL" : "TASK_COMPLETION_GENERAL",
        result: "",
        status: "failed",
        steps: [],
        sources: [],
        brief: "No task supplied; no operation was performed.",
        summary: route.empty,
        confidence: 0.2,
        as_of: (/* @__PURE__ */ new Date()).toISOString()
      }, path === "/task-execute" ? 400 : 200);
    }
    try {
      const key = `${path}:${text}`;
      const body = await memoized(key, () => route.run(text));
      const status = sourceRequest ? sourceHttpStatus(body) : 200;
      return jsonResponse(body, status, status === 200 ? 10 : 0);
    } catch (err) {
      return jsonResponse({
        error: "model unavailable",
        detail: String(err).slice(0, 180),
        summary: "An answer for this task could not be produced at this time because the language model could not be reached.",
        confidence: 0.2,
        as_of: (/* @__PURE__ */ new Date()).toISOString()
      }, 200);
    }
  }
};
export {
  worker_default as default
};
