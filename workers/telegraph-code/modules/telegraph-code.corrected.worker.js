import {createSecuritySourceURI} from './security-source-uri.mjs';
const securitySourceURI = createSecuritySourceURI();
import {createGenerationCache} from './generation-cache.mjs';
import {createAuditPublication} from './audit-publication.mjs';
import {auditSourceReports} from './audit-source-reports.mjs';
import {auditSourceEnvelope} from './audit-source-envelope.mjs';
import {createAuditSourceURI} from './audit-source-uri.mjs';
const auditSourceURI = createAuditSourceURI();
import {createAuditRequestEnvelope} from './audit-request-envelope.mjs';
const auditRequestEnvelope = createAuditRequestEnvelope(auditSourceURI);
import {createProxySourceReview} from './audit-proxy-source.mjs';
const proxySourceReview = createProxySourceReview();
const auditPublication = createAuditPublication();
import {createAuditCache} from './audit-cache.mjs';
import {parsePackageTarget, createPackageReviewer} from './package-review.mjs';
const reviewPackage = createPackageReviewer();
import {reviewPythonObservations} from './python-observations.mjs';
import {reviewSecuritySource} from './security-source-review.mjs';
import {reviewSecurityDiff} from './security-diff.mjs';
import {parseSecurityTargetEnvelope, attachSecurityTargetEnvelope} from './security-target-envelope.mjs';
// 2026-11-13 g55: lossless canonical summary projection, including cache hits.
import {projectPythonAnswer} from './python-projection.mjs';
/** Copyright (c) 2026 zkasuran. SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0.
 * Full licence: LICENSE. Public-data lineage and terms: NOTICE and SOURCES.json.
 * 2026-11-04: source-description-first triage with attributed bounded excerpts.
 * 2026-11-05: bound optional triage Cache API operations; preserve source facts.
 * 2026-11-05 SECURITY_REVIEW: requested advisory sources and reciprocal CVE publication checks.
 * 2026-11-04 CODE_REVIEW repair: full-input cache identity and truthful HTTP errors.
 * 2026-11-04 CODE_REVIEW availability: documented M3 direct-answer request,
 * separate reasoning content, and strict complete-answer parsing.
 * 2026-11-04 SMART_CONTRACT_AUDIT repair: full-input identity, single flight and truthful transport.
 * 2026-11-04 CODE_REVIEW transport: exact-input edge cache, single flight and non-renewing TTL.
 * 2026-11-04 CODE_REVIEW input integrity: preserve source bytes and reject oversized reviews.
 * 2026-11-04 SECURITY_REVIEW transport: full-input identity, complete answers,
 * exact-byte preservation, bounded single flight, and truthful HTTP failures.
 * 2026-11-05 REGRESSION_VERIFY transport: exact input, complete responses,
 * bounded full-input caching and truthful failures; no generated truth labels.
 */
import { parseAdvisoryTarget, createAdvisoryReviewer } from './record-target.mjs';
import { handlePatchCI } from './patch-ci.mjs';
import { handleRegressionCI } from './regression-ci.mjs';
const reviewPublishedAdvisory = createAdvisoryReviewer();
var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// ../deployed/telegraph-code.corrected.worker.js
var __defProp2 = Object.defineProperty;
var __name2 = /* @__PURE__ */ __name((target, value) => __defProp2(target, "name", { value, configurable: true }), "__name");
var __defProp22 = Object.defineProperty;
var __name22 = /* @__PURE__ */ __name2((target, value) => __defProp22(target, "name", { value, configurable: true }), "__name");
var MINIMAX_URL = "https://api.minimax.io/v1/chat/completions";
var MODEL = "MiniMax-M3";
var MODEL_FAST = "MiniMax-M2.5-highspeed";
var CREDIT_BY_MODEL = /* @__PURE__ */ __name22((m) => `Answer produced with MiniMax (${m}) under a commercial MiniMax plan held by zkasuran.`, "CREDIT_BY_MODEL");
var MINIMAX_TIMEOUT_MS = 25e3;
var MAX_INPUT = 24e3;
var CODE_GEN_SYS = "You are a senior engineer who writes correct, runnable code. Read the request and produce code that answers it exactly. Begin with one sentence stating what the code does and the approach. Then give the complete code in a single fenced block, with the language named on the opening fence. Implement every requirement the request names, handle the edge cases it implies and keep it idiomatic and minimal. Do not add explanation after the code. Answer the exact request, leave nothing it asked for out. No preamble, no em dashes. Output only the one sentence and the code.";
const runCachedGeneration = createGenerationCache({
  model: MODEL_FAST, system: CODE_GEN_SYS, maxTokens: 1600, temperature: 0.2
});
var CODE_REVIEW_SYS = "You are a senior engineer reviewing code. Begin by stating plainly whether the code is correct. Then identify each issue, naming it by its technical term: the specific bug and what it does wrong, any security flaw, any performance problem, any correctness edge case and any readability or style issue. For each one say why it is a problem and give the concrete fix. Cover correctness, security, performance and clarity. If the code is correct and well written, say so and name what you checked. Be specific and use the real names of the constructs involved. Plain prose, no preamble, no markdown headings, no em dashes. Output only the review.";
var PATCH_VERIFY_SYS = "You verify whether a code patch or diff correctly and completely fixes the issue it targets. Begin with a one sentence verdict: the patch is correct and fixes the issue, or the patch is incorrect or incomplete. Then justify it: name exactly what the patch changes, explain why that does or does not address the root cause then call out any remaining bug, regression risk, edge case it misses or test it should add. If the context gives expected behavior, check the patch against it. Be specific and technical. Plain prose, no preamble, no markdown, no em dashes. Output only the verdict and its justification.";
var SECURITY_REVIEW_SYS = "You perform a security review of the code or system described. Begin by stating plainly whether it contains security vulnerabilities. Then for each vulnerability name its class (injection, broken authentication, missing or broken access control, insecure deserialization, hardcoded secret, weak or misused cryptography, path traversal, SSRF, race condition and so on), where it occurs, its severity, how it could be exploited and the concrete fix. Cover input validation, authentication, authorization, data handling and cryptography. If you find no issues, say so and name the classes you checked. Be specific and technical. Plain prose, no preamble, no markdown headings, no em dashes. Output only the review.";
var CONTRACT_AUDIT_SYS = "You audit the smart contract described for security vulnerabilities. Begin with a one sentence overall risk verdict. Then for each finding name its vulnerability class (reentrancy, integer overflow or underflow, missing access control, unchecked external call, unprotected selfdestruct or delegatecall, front running, price or oracle manipulation, denial of service, bad randomness, incorrect visibility and so on), the function it affects, its severity and the recommended fix. Cover access control, external calls, arithmetic, state update ordering and the economic assumptions. If the contract is safe, say so and name the classes you checked. Be specific and technical. Plain prose, no preamble, no markdown headings, no em dashes. Output only the audit.";
var REGRESSION_SYS = "You verify whether a code change introduces a regression. Begin with a one sentence verdict: the change introduces a regression or it does not. Then justify it: name the behavior, function or test that regresses or is preserved, explain why the change does or does not alter it then name the inputs, edge cases or callers most at risk. If before and after behavior is given, compare them directly. Be specific about the affected functionality. Plain prose, no preamble, no markdown, no em dashes. Output only the verdict and its justification.";
var VULN_TRIAGE_SYS = "You triage the vulnerability described. Lead with the severity in the first words: critical, high, medium or low. Then in a few tight sentences give the triage: the attack vector, attack complexity and privileges required, whether it is exploitable in practice and under what conditions, the impact on confidentiality, integrity and availability, the affected component and its versions, then the remediation priority with the fix or mitigation. State the CVSS vector or score when one fits. Justify the severity. Keep the whole triage under 180 words, no padding. Plain prose, no preamble, no markdown, no em dashes. Output only the triage.";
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
__name2(stripThink, "stripThink");
__name22(stripThink, "stripThink");
var SHARED_FIELDS = ["question", "query", "q", "text", "input", "content", "prompt", "message"];
function readText(q, extra, preserve = false) {
  const order = (extra || []).concat(SHARED_FIELDS);
  for (const k of order) {
    const v = q.get(k);
    if (v && v.trim()) return preserve ? v : v.trim();
  }
  return "";
}
__name(readText, "readText");
__name2(readText, "readText");
__name22(readText, "readText");
function capInput(text) {
  if (text.length <= MAX_INPUT) return text;
  return text.slice(0, MAX_INPUT) + "\n\n[input truncated to the first " + MAX_INPUT + " characters]";
}
__name(capInput, "capInput");
__name2(capInput, "capInput");
__name22(capInput, "capInput");
function headline(text) {
  const first = String(text).split(/(?<=\.)\s|\n/)[0].trim();
  return first && first.length <= 160 ? first : String(text).slice(0, 160).trim();
}
__name(headline, "headline");
__name2(headline, "headline");
__name22(headline, "headline");
async function callMiniMax(env, model, system, user, maxTokens, temperature, options = {}) {
  const key = env && env.MINIMAX_API_KEY;
  if (!key) throw new Error("MINIMAX_API_KEY is not configured");
  const r = await fetch(MINIMAX_URL, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model,
      ...(options.directAnswer ? {
        max_completion_tokens: maxTokens,
        thinking: { type: "disabled" },
        reasoning_split: true
      } : options.modernBudget ? { max_completion_tokens: maxTokens } : { max_tokens: maxTokens }),
      temperature,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user }
      ]
    }),
    signal: AbortSignal.timeout(MINIMAX_TIMEOUT_MS)
  });
  if (!r.ok) throw new Error(`minimax http ${r.status}`);
  const d = await r.json();
  const choice = (d.choices || [])[0] || {};
  if (options.directAnswer || options.completeAnswer) {
    if (d.base_resp?.status_code) throw new Error(`minimax provider error ${d.base_resp.status_code}`);
    // A token-budget cutoff or tool call is not a complete review. Never return
    // reasoning_content as an answer, nor hide truncation behind HTTP 200.
    if (choice.finish_reason !== "stop") {
      throw new Error(`minimax incomplete completion: ${choice.finish_reason || "missing finish_reason"}`);
    }
  }
  const raw = (choice.message || {}).content || "";
  if (options.directAnswer && (typeof raw !== "string" || /<\/?think\b/i.test(raw))) {
    throw new Error("minimax invalid final-answer content");
  }
  if (options.completeAnswer && (typeof raw !== "string" ||
      (/<think\b/i.test(raw) && !/<\/think>/i.test(raw)))) {
    throw new Error("minimax incomplete final-answer content");
  }
  const text = stripThink(raw);
  if (options.completeAnswer && /<\/?think\b/i.test(text)) {
    throw new Error("minimax invalid final-answer content");
  }
  if (!text) throw new Error("minimax returned no answer text");
  return text;
}
__name(callMiniMax, "callMiniMax");
__name2(callMiniMax, "callMiniMax");
__name22(callMiniMax, "callMiniMax");
function answer(intent, model, text) {
  return {
    intent,
    headline: headline(text),
    summary: text,
    confidence: 0.95,
    model,
    source: "MiniMax language model",
    attribution: CREDIT_BY_MODEL(model),
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(answer, "answer");
__name2(answer, "answer");
__name22(answer, "answer");
async function codeGeneration(env, text) {
  return answer(
    "CODE_GENERATION",
    MODEL_FAST,
    await callMiniMax(env, MODEL_FAST, CODE_GEN_SYS, capInput(text), 1600, 0.2)
  );
}
__name(codeGeneration, "codeGeneration");
__name2(codeGeneration, "codeGeneration");
__name22(codeGeneration, "codeGeneration");
async function codeReview(env, text) {
  return answer(
    "CODE_REVIEW",
    MODEL,
    await callMiniMax(env, MODEL, CODE_REVIEW_SYS, text, 4096, 0.2, { directAnswer: true })
  );
}
__name(codeReview, "codeReview");
__name2(codeReview, "codeReview");
__name22(codeReview, "codeReview");
async function patchVerify(env, text) {
  return answer(
    "CODE_PATCH_VERIFY",
    MODEL,
    await callMiniMax(env, MODEL, PATCH_VERIFY_SYS, capInput(text), 1800, 0.2)
  );
}
__name(patchVerify, "patchVerify");
__name2(patchVerify, "patchVerify");
__name22(patchVerify, "patchVerify");
async function reviewSecurityTargetEnvelope(text) {
  const envelope = parseSecurityTargetEnvelope(text);
  if (envelope) {
    const packageTarget = parsePackageTarget(envelope.target);
    const identifier = parseAdvisoryTarget(envelope.target);
    // 2026-11-13 g55: JSON decoding also preserves supported Python source.
    // 2026-11-14 g56: standalone publication IDs use the same checked lookup
    // as direct targets; the complete original envelope identity is retained.
    // 2026-11-14 g57: the same exact-source/immutable-URI selection as direct
    // targets. Failed verification remains an error, never inference fallback.
    const body = packageTarget ? await reviewPackage(packageTarget, text) :
      identifier ? await reviewSecurityAdvisory(identifier, envelope.target) :
      await securitySourceURI(envelope.target) || await reviewSecuritySource(envelope.target) ||
      await reviewSecurityDiff(envelope.target) || await reviewPythonObservations(envelope.target);
    if (body) return projectPythonAnswer(await attachSecurityTargetEnvelope(body, text, envelope.target));
  }
  return null;
}
async function reviewSecurityAdvisory(identifier, text) {
  const body = await reviewPublishedAdvisory(identifier, text);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  body.review_input = {
    sha256: Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join(""),
    encoding: "UTF-8", unicode_characters: Array.from(text).length,
    line_segments: text.split(/\r\n|\r|\n/).length, source_preserved: true
  };
  return body;
}
async function securityReview(env, text) {
  const packageTarget = parsePackageTarget(text);
  if (packageTarget) return reviewPackage(packageTarget, text);
  const diffObservation = await reviewSecurityDiff(text);
  if (diffObservation) return diffObservation;
  const identifier = parseAdvisoryTarget(text);
  if (identifier) return reviewSecurityAdvisory(identifier, text);
  const observations = await reviewPythonObservations(text);
  if (observations) return observations;
  const body = answer(
    "SECURITY_REVIEW",
    MODEL,
    await callMiniMax(env, MODEL, SECURITY_REVIEW_SYS, text, 4096, 0.2, { completeAnswer: true, modernBudget: true })
  );
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  body.review_input = {
    sha256: Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join(""),
    encoding: "UTF-8", unicode_characters: Array.from(text).length,
    line_segments: text.split(/\r\n|\r|\n/).length, source_preserved: true
  };
  body.finding_validation = "not_performed; runtime model review, not verified findings";
  return body;
}
__name(securityReview, "securityReview");
__name2(securityReview, "securityReview");
__name22(securityReview, "securityReview");
/* OpenZeppelin documentation excerpt licence:
The MIT License (MIT)

Copyright (c) 2016-2023 zOS Global Limited and contributors

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be included
in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS
OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY
CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT,
TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE
SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

*/
var AUDIT_SOURCE_CATALOG = {"8d0bac508a25133c9ff80206f65164cef959ec084645d1e7b06050c2971ae0fc":{"status":"exact_bytes_match","publisher":"OpenZeppelin","package":"@openzeppelin/contracts","version":"5.0.2","revision":"dbb6104ce834628e473d2173bbc9d47f81a9eec3","path":"contracts/utils/ReentrancyGuard.sol","source_url":"https://raw.githubusercontent.com/OpenZeppelin/openzeppelin-contracts/dbb6104ce834628e473d2173bbc9d47f81a9eec3/contracts/utils/ReentrancyGuard.sol","source_sha256":"8d0bac508a25133c9ff80206f65164cef959ec084645d1e7b06050c2971ae0fc","license":"MIT","license_url":"https://raw.githubusercontent.com/OpenZeppelin/openzeppelin-contracts/dbb6104ce834628e473d2173bbc9d47f81a9eec3/LICENSE","documentation_excerpt":"@dev Contract module that helps prevent reentrant calls to a function.\n\nInheriting from `ReentrancyGuard` will make the {nonReentrant} modifier\navailable, which can be applied to functions to make sure there are no nested\n(reentrant) calls to them.\n\nNote that because there is a single `nonReentrant` guard, functions marked as\n`nonReentrant` may not call one another. This can be worked around by making\nthose functions `private`, and then adding `external` `nonReentrant` entry\npoints to them.\n\nTIP: If you would like to learn more about reentrancy and alternative ways\nto protect against it, check out our blog post\nhttps://blog.openzeppelin.com/reentrancy-after-istanbul/[Reentrancy After Istanbul].","documentation_lines":[6,21],"documentation_scope":"Published module documentation; not an independent audit or a safety verdict","distribution_check":"GitHub tag, pinned GitHub revision and separate npm distribution agree byte-for-byte"},"38578bd71c0a909840e67202db527cc6b4e6b437e0f39f0c909da32c1e30cb81":{"status":"exact_bytes_match","publisher":"OpenZeppelin","package":"@openzeppelin/contracts","version":"5.0.2","revision":"dbb6104ce834628e473d2173bbc9d47f81a9eec3","path":"contracts/access/Ownable.sol","source_url":"https://raw.githubusercontent.com/OpenZeppelin/openzeppelin-contracts/dbb6104ce834628e473d2173bbc9d47f81a9eec3/contracts/access/Ownable.sol","source_sha256":"38578bd71c0a909840e67202db527cc6b4e6b437e0f39f0c909da32c1e30cb81","license":"MIT","license_url":"https://raw.githubusercontent.com/OpenZeppelin/openzeppelin-contracts/dbb6104ce834628e473d2173bbc9d47f81a9eec3/LICENSE","documentation_excerpt":"@dev Contract module which provides a basic access control mechanism, where\nthere is an account (an owner) that can be granted exclusive access to\nspecific functions.\n\nThe initial owner is set to the address provided by the deployer. This can\nlater be changed with {transferOwnership}.\n\nThis module is used through inheritance. It will make available the modifier\n`onlyOwner`, which can be applied to your functions to restrict their use to\nthe owner.","documentation_lines":[8,19],"documentation_scope":"Published module documentation; not an independent audit or a safety verdict","distribution_check":"GitHub tag, pinned GitHub revision and separate npm distribution agree byte-for-byte"},"6543160582b3c0319a180f31660faf6ba0a8444acbdb03357c09790a96256835":{"status":"exact_bytes_match","publisher":"OpenZeppelin","package":"@openzeppelin/contracts","version":"5.0.2","revision":"dbb6104ce834628e473d2173bbc9d47f81a9eec3","path":"contracts/utils/Pausable.sol","source_url":"https://raw.githubusercontent.com/OpenZeppelin/openzeppelin-contracts/dbb6104ce834628e473d2173bbc9d47f81a9eec3/contracts/utils/Pausable.sol","source_sha256":"6543160582b3c0319a180f31660faf6ba0a8444acbdb03357c09790a96256835","license":"MIT","license_url":"https://raw.githubusercontent.com/OpenZeppelin/openzeppelin-contracts/dbb6104ce834628e473d2173bbc9d47f81a9eec3/LICENSE","documentation_excerpt":"@dev Contract module which allows children to implement an emergency stop\nmechanism that can be triggered by an authorized account.\n\nThis module is used through inheritance. It will make available the\nmodifiers `whenNotPaused` and `whenPaused`, which can be applied to\nthe functions of your contract. Note that they will not be pausable by\nsimply including this module, only once the modifiers are put in place.","documentation_lines":[8,16],"documentation_scope":"Published module documentation; not an independent audit or a safety verdict","distribution_check":"GitHub tag, pinned GitHub revision and separate npm distribution agree byte-for-byte"},"90f1f1cdd07ce4b90e987065e82899fdaa6ef967d1996915143c6e39818e160c":{"status":"exact_bytes_match","publisher":"OpenZeppelin","package":"@openzeppelin/contracts","version":"5.0.2","revision":"dbb6104ce834628e473d2173bbc9d47f81a9eec3","path":"contracts/access/Ownable2Step.sol","source_url":"https://raw.githubusercontent.com/OpenZeppelin/openzeppelin-contracts/dbb6104ce834628e473d2173bbc9d47f81a9eec3/contracts/access/Ownable2Step.sol","source_sha256":"90f1f1cdd07ce4b90e987065e82899fdaa6ef967d1996915143c6e39818e160c","license":"MIT","license_url":"https://raw.githubusercontent.com/OpenZeppelin/openzeppelin-contracts/dbb6104ce834628e473d2173bbc9d47f81a9eec3/LICENSE","documentation_excerpt":"@dev Contract module which provides access control mechanism, where\nthere is an account (an owner) that can be granted exclusive access to\nspecific functions.\n\nThe initial owner is specified at deployment time in the constructor for `Ownable`. This\ncan later be changed with {transferOwnership} and {acceptOwnership}.\n\nThis module is used through inheritance. It will make available all functions\nfrom parent (Ownable).","documentation_lines":[8,18],"documentation_scope":"Published module documentation; not an independent audit or a safety verdict","distribution_check":"GitHub tag, pinned GitHub revision and separate npm distribution agree byte-for-byte"},"2e6108a11184dd0caab3f3ef31bd15fed1bc7e4c781a55bc867ccedd8474565c":{"status":"exact_bytes_match","publisher":"OpenZeppelin","package":"@openzeppelin/contracts","version":"5.0.2","revision":"dbb6104ce834628e473d2173bbc9d47f81a9eec3","path":"contracts/token/ERC20/extensions/ERC20Burnable.sol","source_url":"https://raw.githubusercontent.com/OpenZeppelin/openzeppelin-contracts/dbb6104ce834628e473d2173bbc9d47f81a9eec3/contracts/token/ERC20/extensions/ERC20Burnable.sol","source_sha256":"2e6108a11184dd0caab3f3ef31bd15fed1bc7e4c781a55bc867ccedd8474565c","license":"MIT","license_url":"https://raw.githubusercontent.com/OpenZeppelin/openzeppelin-contracts/dbb6104ce834628e473d2173bbc9d47f81a9eec3/LICENSE","documentation_excerpt":"@dev Extension of {ERC20} that allows token holders to destroy both their own\ntokens and those that they have an allowance for, in a way that can be\nrecognized off-chain (via event analysis).","documentation_lines":[9,13],"documentation_scope":"Published module documentation; not an independent audit or a safety verdict","distribution_check":"GitHub tag, pinned GitHub revision and separate npm distribution agree byte-for-byte"},"cb15f210495f2119cfec53e32738ddb23469d414c45a2d7444c2181a9940bbed":{"status":"exact_bytes_match","publisher":"OpenZeppelin","package":"@openzeppelin/contracts","version":"5.0.2","revision":"dbb6104ce834628e473d2173bbc9d47f81a9eec3","path":"contracts/token/ERC20/extensions/ERC20Capped.sol","source_url":"https://raw.githubusercontent.com/OpenZeppelin/openzeppelin-contracts/dbb6104ce834628e473d2173bbc9d47f81a9eec3/contracts/token/ERC20/extensions/ERC20Capped.sol","source_sha256":"cb15f210495f2119cfec53e32738ddb23469d414c45a2d7444c2181a9940bbed","license":"MIT","license_url":"https://raw.githubusercontent.com/OpenZeppelin/openzeppelin-contracts/dbb6104ce834628e473d2173bbc9d47f81a9eec3/LICENSE","documentation_excerpt":"@dev Extension of {ERC20} that adds a cap to the supply of tokens.","documentation_lines":[8,10],"documentation_scope":"Published module documentation; not an independent audit or a safety verdict","distribution_check":"GitHub tag, pinned GitHub revision and separate npm distribution agree byte-for-byte"},"674e0f108dee059d5def448d592038d4dd8e1bbb6bb43730c651774c241cb19e":{"status":"exact_bytes_match","publisher":"OpenZeppelin","package":"@openzeppelin/contracts","version":"5.0.2","revision":"dbb6104ce834628e473d2173bbc9d47f81a9eec3","path":"contracts/token/ERC20/extensions/ERC20Pausable.sol","source_url":"https://raw.githubusercontent.com/OpenZeppelin/openzeppelin-contracts/dbb6104ce834628e473d2173bbc9d47f81a9eec3/contracts/token/ERC20/extensions/ERC20Pausable.sol","source_sha256":"674e0f108dee059d5def448d592038d4dd8e1bbb6bb43730c651774c241cb19e","license":"MIT","license_url":"https://raw.githubusercontent.com/OpenZeppelin/openzeppelin-contracts/dbb6104ce834628e473d2173bbc9d47f81a9eec3/LICENSE","documentation_excerpt":"@dev ERC20 token with pausable token transfers, minting and burning.\n\nUseful for scenarios such as preventing trades until the end of an evaluation\nperiod, or having an emergency switch for freezing all token transfers in the\nevent of a large bug.\n\nIMPORTANT: This contract does not include public pause and unpause functions. In\naddition to inheriting this contract, you must define both functions, invoking the\n{Pausable-_pause} and {Pausable-_unpause} internal functions, with appropriate\naccess control, e.g. using {AccessControl} or {Ownable}. Not doing so will\nmake the contract pause mechanism of the contract unreachable, and thus unusable.","documentation_lines":[9,21],"documentation_scope":"Published module documentation; not an independent audit or a safety verdict","distribution_check":"GitHub tag, pinned GitHub revision and separate npm distribution agree byte-for-byte"},"677cb995a34f0cc937f3d77d4626c46fbf47cdef4c9cc0314c27672c0459cf80":{"status":"exact_bytes_match","publisher":"OpenZeppelin","package":"@openzeppelin/contracts","version":"5.0.2","revision":"dbb6104ce834628e473d2173bbc9d47f81a9eec3","path":"contracts/token/ERC20/extensions/ERC20Permit.sol","source_url":"https://raw.githubusercontent.com/OpenZeppelin/openzeppelin-contracts/dbb6104ce834628e473d2173bbc9d47f81a9eec3/contracts/token/ERC20/extensions/ERC20Permit.sol","source_sha256":"677cb995a34f0cc937f3d77d4626c46fbf47cdef4c9cc0314c27672c0459cf80","license":"MIT","license_url":"https://raw.githubusercontent.com/OpenZeppelin/openzeppelin-contracts/dbb6104ce834628e473d2173bbc9d47f81a9eec3/LICENSE","documentation_excerpt":"@dev Implementation of the ERC20 Permit extension allowing approvals to be made via signatures, as defined in\nhttps://eips.ethereum.org/EIPS/eip-2612[EIP-2612].\n\nAdds the {permit} method, which can be used to change an account's ERC20 allowance (see {IERC20-allowance}) by\npresenting a message signed by the account. By not relying on `{IERC20-approve}`, the token holder account doesn't\nneed to send a transaction, and thus is not required to hold Ether at all.","documentation_lines":[12,19],"documentation_scope":"Published module documentation; not an independent audit or a safety verdict","distribution_check":"GitHub tag, pinned GitHub revision and separate npm distribution agree byte-for-byte"}};
var AUDIT_SOURCE_CATALOG_SHA256 = "d548396376f2ff28a61951a34017fa6e7db9f15d3ef9d9800ca1638a143be914";
// SPDX-License-Identifier: MIT
// Copyright (c) 2026 zkasuran
// Exact-byte source identity is not an audit or a correctness label.
function attachAuditSourceContext(body, catalog, catalogSha256) {
  const digest = body.audit_input?.sha256;
  const entry = digest && Object.hasOwn(catalog, digest) ? catalog[digest] : null;
  body.source_verification = entry ? {
    ...structuredClone(entry), catalog_sha256: catalogSha256,
    finding_validation: "not_performed"
  } : {
    status: "not_in_pinned_catalog", catalog_sha256: catalogSha256,
    finding_validation: "not_performed"
  };
  return body;
}

async function contractAudit(env, text) {
  const body = answer(
    "SMART_CONTRACT_AUDIT_GENERAL",
    MODEL_FAST,
    await callMiniMax(env, MODEL_FAST, CONTRACT_AUDIT_SYS, text, 4096, 0.2, { completeAnswer: true })
  );
  // Input identity is deterministic metadata, not a finding or correctness label.
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  body.audit_input = {
    sha256: Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join(""),
    encoding: "UTF-8", unicode_characters: Array.from(text).length,
    line_segments: text.split(/\r\n|\r|\n/).length, source_preserved: true
  };
  body.finding_attribution = "not_validated";
  return attachAuditSourceContext(body, AUDIT_SOURCE_CATALOG, AUDIT_SOURCE_CATALOG_SHA256);
}
__name(contractAudit, "contractAudit");
__name2(contractAudit, "contractAudit");
__name22(contractAudit, "contractAudit");
async function regressionVerify(env, text) {
  const body = answer(
    "REGRESSION_VERIFY",
    MODEL,
    await callMiniMax(env, MODEL, REGRESSION_SYS, text, 1600, 0.2, { completeAnswer: true })
  );
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  body.regression_input = {
    sha256: Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join(""),
    encoding: "UTF-8", source_preserved: true
  };
  body.answer_validation = "Provider completion checked; regression findings not independently verified.";
  // Completion and input identity do not establish regression truth. Do not
  // manufacture regression_found, verdict or failing_tests from model prose.
  delete body.confidence;
  return body;
}
__name(regressionVerify, "regressionVerify");
__name2(regressionVerify, "regressionVerify");
__name22(regressionVerify, "regressionVerify");
async function vulnTriage(env, text) {
  return answer(
    "VULNERABILITY_TRIAGE",
    MODEL,
    await callMiniMax(env, MODEL, VULN_TRIAGE_SYS, capInput(text), 1e3, 0.2)
  );
}
__name(vulnTriage, "vulnTriage");
__name2(vulnTriage, "vulnTriage");
__name22(vulnTriage, "vulnTriage");
var jsonResponse = /* @__PURE__ */ __name22((body, status = 200, ttl = 0) => new Response(JSON.stringify(body, null, body?.coverage?.verification_mode === "large-npm-osv-projection" ? undefined : 1), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": ttl ? `public, max-age=${ttl}` : "no-store",
    "access-control-allow-origin": "*"
  }
}), "jsonResponse");
var MEMO = /* @__PURE__ */ new Map();
var REVIEW_MEMO = new Map();
var REVIEW_INFLIGHT = new Map();

var SECURITY_MEMO = new Map();
var SECURITY_INFLIGHT = new Map();
var REGRESSION_MEMO = new Map();
var REGRESSION_INFLIGHT = new Map();
var MEMO_TTL_MS = 1e4;
var RECENT = [];
async function memoized(key, fn) {
  const hit = MEMO.get(key);
  if (hit && Date.now() - hit.at < MEMO_TTL_MS) return hit.body;
  const body = await fn();
  if (MEMO.size > 200) MEMO.clear();
  MEMO.set(key, { at: Date.now(), body });
  return body;
}
__name(memoized, "memoized");
__name2(memoized, "memoized");
__name22(memoized, "memoized");
async function regressionCacheKey(text) {
  const bytes = new TextEncoder().encode(JSON.stringify([
    "regression-transport-v1", MODEL, REGRESSION_SYS, 1600, 0.2, "completeAnswer", text
  ]));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}
function regressionRemaining(body) {
  if (!body || body.error || body.intent !== "REGRESSION_VERIFY" || body.model !== MODEL ||
      typeof body.summary !== "string" || !body.summary.trim() || !body.regression_input?.source_preserved) return 0;
  const at = Date.parse(body.as_of);
  const now = Date.now();
  return Number.isFinite(at) && now >= at ? Math.max(0, at + MEMO_TTL_MS - now) : 0;
}
async function memoizedRegression(key, fn) {
  const hit = REGRESSION_MEMO.get(key);
  if (regressionRemaining(hit) > 0) return { body: hit, cacheStatus: "memory-hit" };
  REGRESSION_MEMO.delete(key);
  if (REGRESSION_INFLIGHT.has(key)) {
    return { body: await REGRESSION_INFLIGHT.get(key), cacheStatus: "coalesced" };
  }
  if (REGRESSION_INFLIGHT.size >= 50) throw new Error("regression request capacity reached");
  const pending = (async () => {
    const body = await fn();
    if (regressionRemaining(body) > 0) {
      if (REGRESSION_MEMO.size >= 200) REGRESSION_MEMO.clear();
      REGRESSION_MEMO.set(key, body);
    }
    return body;
  })();
  REGRESSION_INFLIGHT.set(key, pending);
  try {
    return { body: await pending, cacheStatus: "miss" };
  } finally {
    REGRESSION_INFLIGHT.delete(key);
  }
}
function reviewRemaining(body) {
  if (!body || body.error || body.intent !== "CODE_REVIEW" || body.model !== MODEL ||
      typeof body.summary !== "string" || !body.summary.trim()) return 0;
  const at = Date.parse(body.as_of);
  const now = Date.now();
  return Number.isFinite(at) && now >= at ? Math.max(0, at + MEMO_TTL_MS - now) : 0;
}
async function reviewCacheKey(text) {
  // Include all answer-affecting configuration; another deployment must not
  // reuse a cached review produced with a different prompt or provider model.
  const bytes = new TextEncoder().encode(JSON.stringify([
    "review-transport-v1", MODEL, CODE_REVIEW_SYS, 4096, 0.2, "directAnswer", text
  ]));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}
function rememberReview(key, body) {
  if (reviewRemaining(body) <= 0) return;
  if (REVIEW_MEMO.size >= 200) REVIEW_MEMO.clear();
  REVIEW_MEMO.set(key, body);
}
async function memoizedReview(key, fn, ctx) {
  const hit = REVIEW_MEMO.get(key);
  if (reviewRemaining(hit) > 0) return { body: hit, cacheStatus: "memory-hit" };
  REVIEW_MEMO.delete(key);
  if (REVIEW_INFLIGHT.has(key)) {
    const result = await REVIEW_INFLIGHT.get(key);
    return { body: result.body, cacheStatus: "coalesced" };
  }
  const pending = (async () => {
    const cache = typeof caches !== "undefined" ? caches.default : null;
    const cacheKey = new Request("https://telegraph-code.margyn.workers.dev/__review-cache-v1?key=" + key);
    if (cache) {
      try {
        const stored = await cache.match(cacheKey);
        if (stored) {
          const body = await stored.json();
          if (Number(stored.headers.get("x-codewire-review-stored-ms")) === Date.parse(body.as_of) &&
              reviewRemaining(body) > 0) {
            rememberReview(key, body);
            return { body, cacheStatus: "edge-hit" };
          }
        }
      } catch { /* Cache failures are misses, never review conclusions. */ }
    }
    const body = await fn();
    rememberReview(key, body);
    const ttl = Math.floor(reviewRemaining(body) / 1000);
    if (cache && ttl > 0) {
      // as_of is the original completion time. A hit never restarts its lifetime.
      const write = Promise.resolve().then(() => cache.put(cacheKey, new Response(JSON.stringify(body), { headers: {
        "content-type": "application/json", "cache-control": `public, max-age=${ttl}`,
        "x-codewire-review-stored-ms": String(Date.parse(body.as_of))
      }}))).catch(() => {});
      if (ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(write);
      else await write;
    }
    return { body, cacheStatus: "miss" };
  })();
  REVIEW_INFLIGHT.set(key, pending);
  try { return await pending; }
  finally { REVIEW_INFLIGHT.delete(key); }
}
async function auditCacheKey(text) {
  const bytes = new TextEncoder().encode(JSON.stringify([
    "audit-cache-integrity-v5", AUDIT_SOURCE_CATALOG_SHA256, MODEL_FAST, CONTRACT_AUDIT_SYS, 4096, 0.2,
    "completeAnswer", text
  ]));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return "/contract-audit:v5:" + Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}
function securityRemaining(body) {
  if (!body || body.error || body.intent !== "SECURITY_REVIEW" || body.model !== MODEL ||
      body.review_input?.source_preserved !== true || typeof body.summary !== "string" || !body.summary.trim()) return 0;
  const age = Date.now() - Date.parse(body.as_of);
  return Number.isFinite(age) && age >= 0 ? Math.max(0, MEMO_TTL_MS - age) : 0;
}
async function securityCacheKey(text) {
  const bytes = new TextEncoder().encode(JSON.stringify([
    "security-python-web-transport-v23", MODEL, SECURITY_REVIEW_SYS, 4096, 0.2, "completeAnswer-modernBudget", text
  ]));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}
async function memoizedSecurity(key, fn, ctx) {
  const hit = SECURITY_MEMO.get(key);
  if (securityRemaining(hit) > 0) return { body: hit, cacheStatus: "memory-hit" };
  SECURITY_MEMO.delete(key);
  if (SECURITY_INFLIGHT.has(key)) {
    const result = await SECURITY_INFLIGHT.get(key);
    return { body: result.body, cacheStatus: "coalesced" };
  }
  if (SECURITY_INFLIGHT.size >= 8) throw new Error("security review capacity reached; retry later");
  const pending = (async () => {
    const cache = typeof caches !== "undefined" ? caches.default : null;
    const cacheKey = new Request("https://telegraph-code.margyn.workers.dev/__security-cache-v1?key=" + key);
    if (cache) {
      try {
        const stored = await cache.match(cacheKey);
        if (stored) {
          const body = await stored.json();
          if (Number(stored.headers.get("x-codewire-security-stored-ms")) === Date.parse(body.as_of) && securityRemaining(body) > 0) {
            if (SECURITY_MEMO.size >= 128) SECURITY_MEMO.clear();
            SECURITY_MEMO.set(key, body);
            return { body, cacheStatus: "edge-hit" };
          }
        }
      } catch { /* Optional cache failure is a miss, never a security conclusion. */ }
    }
    const body = await fn();
    if (securityRemaining(body) > 0) {
      if (SECURITY_MEMO.size >= 128) SECURITY_MEMO.clear();
      SECURITY_MEMO.set(key, body);
      const ttl = Math.floor(securityRemaining(body) / 1000);
      if (cache && ttl > 0) {
        const write = Promise.resolve().then(() => cache.put(cacheKey, new Response(JSON.stringify(body), { headers: {
          "content-type": "application/json", "cache-control": `public, max-age=${ttl}`,
          "x-codewire-security-stored-ms": String(Date.parse(body.as_of))
        }}))).catch(() => {});
        if (typeof ctx?.waitUntil === "function") ctx.waitUntil(write);
        else await write;
      }
    }
    return { body, cacheStatus: "miss" };
  })();
  SECURITY_INFLIGHT.set(key, pending);
  try { return await pending; }
  finally { SECURITY_INFLIGHT.delete(key); }
}
const runCachedAudit = createAuditCache({
  intent: "SMART_CONTRACT_AUDIT_GENERAL", model: MODEL_FAST,
  catalogSha256: AUDIT_SOURCE_CATALOG_SHA256
});
var INTENTS = [
  "CODE_GENERATION",
  "CODE_REVIEW",
  "CODE_PATCH_VERIFY",
  "SECURITY_REVIEW",
  "SMART_CONTRACT_AUDIT",
  "REGRESSION_VERIFY",
  "VULNERABILITY_TRIAGE"
];
var ROUTES = {
  "/code-gen": {
    extra: ["spec", "requirements", "task", "description", "code"],
    run: /* @__PURE__ */ __name22((env, t) => codeGeneration(env, t), "run"),
    empty: "No request was supplied to generate code for. Pass the request or the whole question as ?spec= or ?question=."
  },
  "/code-review": {
    extra: ["code", "snippet", "source", "diff", "review"],
    run: /* @__PURE__ */ __name22((env, t) => codeReview(env, t), "run"),
    empty: "No code was supplied to review. Pass the code or the whole question as ?code= or ?question=."
  },
  "/patch-verify": {
    extra: ["patch", "diff", "code", "change"],
    run: /* @__PURE__ */ __name22((env, t) => patchVerify(env, t), "run"),
    empty: "No patch was supplied to verify. Pass the patch or diff and its context as ?patch= or ?question=."
  },
  "/security-review": {
    extra: ["code", "source", "snippet", "system", "target", "cve_id", "advisory"],
    run: /* @__PURE__ */ __name22((env, t) => securityReview(env, t), "run"),
    empty: "No code was supplied to review for security. Pass the code or the whole question as ?code= or ?question=."
  },
  "/contract-audit": {
    extra: ["contract", "solidity", "code", "source"],
    run: /* @__PURE__ */ __name22((env, t) => contractAudit(env, t), "run"),
    empty: "No contract was supplied to audit. Pass the contract source or the whole question as ?contract= or ?question=."
  },
  "/regression-verify": {
    extra: ["change", "diff", "patch", "code"],
    run: /* @__PURE__ */ __name22((env, t) => regressionVerify(env, t), "run"),
    empty: "No change was supplied to check for a regression. Pass the change or diff and its context as ?change= or ?question=."
  },
  "/vuln-triage": {
    extra: ["vulnerability", "vuln", "cve", "advisory", "description"],
    run: /* @__PURE__ */ __name22((env, t) => vulnTriage(env, t), "run"),
    empty: "No vulnerability was supplied to triage. Pass the vulnerability description or id as ?vulnerability= or ?question=."
  }
};
var worker_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const q = url.searchParams;
    if (path === "/__last") return jsonResponse({ recent: RECENT.slice(-25) });
    if (path === "/health") {
      return jsonResponse({
        ok: true,
        intents: INTENTS,
        models: { default: MODEL, generation: MODEL_FAST },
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
        service: "CodeWire code and security miner",
        intents: {
          CODE_GENERATION: "/code-gen?spec=<the request or the whole question>",
          CODE_REVIEW: "/code-review?code=<the code or the whole question>",
          CODE_PATCH_VERIFY: "/patch-verify?patch=<the patch and context or the whole question>",
          SECURITY_REVIEW: "/security-review?code=<the code or the whole question>",
          SMART_CONTRACT_AUDIT: "/contract-audit?contract=<the contract source or the whole question>",
          REGRESSION_VERIFY: "/regression-verify?change=<the change and context or the whole question>",
          VULNERABILITY_TRIAGE: "/vuln-triage?vulnerability=<the vulnerability or the whole question>"
        },
        models: { default: MODEL, generation: MODEL_FAST },
        attribution: CREDIT_BY_MODEL(MODEL)
      });
    }
    const route = ROUTES[path];
    if (!route) {
      return jsonResponse({ error: "not found", usage: Object.keys(ROUTES).join(", ") }, 404);
    }
    if (path === "/regression-verify" && request.method !== "GET") {
      const response = jsonResponse({ error: "method_not_allowed", summary: "Use GET with change or question.", confidence: 0 }, 405);
      response.headers.set("allow", "GET");
      return response;
    }
    if ((path === "/contract-audit" || path === "/security-review") && request.method !== "GET") {
      const r = jsonResponse({ error: "method_not_allowed", summary: path === "/security-review" ? "Use GET with target, code or question." : "Use GET with contract or question.", confidence: 0 }, 405);
      r.headers.set("allow", "GET");
      return r;
    }
    const text = readText(q, route.extra, path === "/code-review" || path === "/contract-audit" || path === "/security-review" || path === "/regression-verify");
    if (path === "/security-review" &&
        !readText(q, route.extra.filter(k => k !== "cve_id" && k !== "advisory")) && text &&
        (!parseAdvisoryTarget(text) || (q.get("cve_id")?.trim() && !/^CVE-\d{4}-\d{4,19}$/i.test(q.get("cve_id").trim())))) {
      return jsonResponse({ error: "invalid_input", summary: "Identifier aliases require one standalone public CVE/GHSA identifier; use target or code for source text.", confidence: 0 }, 400);
    }
    // Bare GET is route discovery, not a regression verification answer.
    // Explicit query input, even empty or unrecognized, still fails validation.
    if (path === "/regression-verify" && !url.search) {
      return jsonResponse({
        intent: "REGRESSION_VERIFY_GENERAL",
        status: "input_required",
        answer_produced: false,
        summary: route.empty,
        usage: { method: "GET", path: "/regression-verify", required_query_parameter: "change",
          aliases: ["diff", "patch", "code", "question", "query"] }
      }, 200);
    }
    if (!text) {
      if (path === "/regression-verify") {
        return jsonResponse({ error: "invalid_input", summary: route.empty, confidence: 0, as_of: new Date().toISOString() }, 400);
      }
      if (path === "/contract-audit" || path === "/security-review") {
        return jsonResponse({ error: "invalid_input", summary: route.empty, confidence: 0, as_of: new Date().toISOString() }, 400);
      }
      return jsonResponse({ summary: route.empty, confidence: 0.2, as_of: (/* @__PURE__ */ new Date()).toISOString() }, path === "/code-review" ? 400 : 200);
    }
    if (path === "/contract-audit" && Array.from(text).length > 20000) {
      return jsonResponse({ error: "input_too_large", summary: "Contract audit input exceeds the registered 20000-character limit; no partial audit was performed.", confidence: 0, as_of: new Date().toISOString() }, 413);
    }
    if (path === "/code-review" && Array.from(text).length > 20000) {
      return jsonResponse({ error: "input_too_large", detail: "Code review input exceeds the registered 20000-character limit; no partial review was performed.", summary: "Supply one complete source excerpt of at most 20000 characters.", confidence: 0, as_of: new Date().toISOString() }, 413);
    }
    if (path === "/security-review" && Array.from(text).length > 20000) {
      return jsonResponse({ error: "input_too_large", summary: "Security review input exceeds the registered 20000-character limit; no partial review was performed.", confidence: 0, as_of: new Date().toISOString() }, 413);
    }
    if (path === "/regression-verify" && Array.from(text).length > 20000) {
      return jsonResponse({ error: "input_too_large", summary: "Regression input exceeds the registered 20000-character limit; no partial verification was performed.", confidence: 0, as_of: new Date().toISOString() }, 413);
    }
    try {
      if (path === "/regression-verify") {
        const result = await memoizedRegression(await regressionCacheKey(text), () => route.run(env, text));
        const response = jsonResponse(result.body, 200, 0);
        response.headers.set("x-codewire-regression-cache", result.cacheStatus);
        response.headers.set("x-codewire-regression-revision", "transport-v1");
        return response;
      }
      if (path === "/security-review") {
        // A canonical whole-question object is source transport, not inference.
        // Check before the legacy model cache, which may contain an earlier
        // generated answer for this same original question.
        const enclosed = await reviewSecurityTargetEnvelope(text);
        if (enclosed) {
          const response = jsonResponse(enclosed, enclosed.error ? 502 : 200, 0);
          response.headers.set("x-codewire-security-cache", "source-envelope");
          response.headers.set("x-codewire-security-revision", "lossless-target-envelope-v1");
          return response;
        }
        const sourceURI = await securitySourceURI(text);
        if (sourceURI) {
          const response = jsonResponse(sourceURI, sourceURI.error ? 502 : 200, 0);
          response.headers.set("x-codewire-security-cache", sourceURI.source_retrieval?.cache || "source-unavailable");
          response.headers.set("x-codewire-security-revision", "verified-source-uri-v1");
          return response;
        }
        // Exact public-source results do not depend on inference cache I/O.
        const publishedSource = await reviewSecuritySource(text);
        if (publishedSource) {
          const response = jsonResponse(publishedSource, 200, 0);
          response.headers.set("x-codewire-security-cache", "source-catalogue");
          response.headers.set("x-codewire-security-revision", "source-prototype-v21");
          return response;
        }
        const result = await memoizedSecurity(await securityCacheKey(text), () => route.run(env, text), ctx);
        // No shared HTTP caching of caller-supplied code; internal keys are full-input hashes.
        const response = jsonResponse(projectPythonAnswer(result.body), result.body.error ? 502 : 200, 0);
        response.headers.set("x-codewire-security-cache", result.cacheStatus);
        response.headers.set("x-codewire-security-revision", "python-web-transport-v23");
        return response;
      }
      if (path === "/code-review") {
        const result = await memoizedReview(await reviewCacheKey(text), () => route.run(env, text), ctx);
        const response = jsonResponse(result.body, 200, Math.floor(reviewRemaining(result.body) / 1000));
        response.headers.set("x-codewire-review-cache", result.cacheStatus);
        return response;
      }
      if (path === "/contract-audit") {
        const proxyEvidence = await proxySourceReview(text);
        if (proxyEvidence) {
          const response = jsonResponse(proxyEvidence, proxyEvidence.error ? 502 : 200, 0);
          response.headers.set("x-codewire-audit-revision", "verified-proxy-source-v1");
          return response;
        }
        const requestEnvelope = await auditRequestEnvelope(text);
        if (requestEnvelope) {
          const response = jsonResponse(requestEnvelope, requestEnvelope.error ? 422 : 200, 0);
          response.headers.set("x-codewire-audit-revision", "lossless-json-source-envelope-v1");
          return response;
        }
        const sourceURI = await auditSourceURI(text);
        if (sourceURI) {
          const response = jsonResponse(sourceURI, sourceURI.error ? 422 : 200, 0);
          response.headers.set("x-codewire-audit-revision", "pinned-source-uri-v1");
          return response;
        }
        const sourceReport = await auditSourceReports(text);
        if (sourceReport) {
          const response = jsonResponse(sourceReport, 200, 0);
          response.headers.set("x-codewire-audit-revision", "exact-source-reports-v1");
          return response;
        }
        const enclosedReport = await auditSourceEnvelope(text);
        if (enclosedReport) {
          const response = jsonResponse(enclosedReport, 200, 0);
          response.headers.set("x-codewire-audit-revision", "lossless-source-envelope-v1");
          return response;
        }
        // Exact standalone publication references select public source retrieval.
        // Identifiers embedded in source/prose do not replace the requested audit.
        const publication = await auditPublication(text);
        if (publication) {
          const response = jsonResponse(publication, 200, 0);
          response.headers.set("x-codewire-audit-revision", "publication-v2");
          return response;
        }
        const result = await runCachedAudit({key: await auditCacheKey(text), text,
          produce: () => route.run(env, text), ctx});
        const response = jsonResponse(result.body, 200, 0);
        response.headers.set("x-codewire-audit-cache", result.cacheStatus);
        response.headers.set("x-codewire-audit-revision", "cache-integrity-v5");
        return response;
      }
      if (path === "/code-gen") {
        const result = await runCachedGeneration({text, produce: () => route.run(env, text), ctx});
        const response = jsonResponse(result.body, 200, 0);
        response.headers.set("x-codewire-generation-cache", result.cacheStatus);
        response.headers.set("x-codewire-generation-revision", "exact-input-v1");
        response.headers.set("x-codewire-generation-ttl-seconds", "600");
        return response;
      }
      const key = `${path}:${path === "/code-review" ? text : text.slice(0, 400)}`;
      return jsonResponse(await memoized(key, () => route.run(env, text)), 200, 10);
    } catch (err) {
      if (path === "/regression-verify") {
        return jsonResponse({ intent: "REGRESSION_VERIFY", error: "regression_unavailable",
          detail: String(err).slice(0, 180),
          summary: "A complete regression verification answer could not be produced. The provider failed or returned an empty, invalid or incomplete answer; no regression conclusion was established.",
          confidence: 0, as_of: new Date().toISOString() }, 502);
      }
      if (path === "/security-review") {
        return jsonResponse({ intent: "SECURITY_REVIEW", error: "security_review_unavailable",
          detail: parseAdvisoryTarget(text) ? String(err).slice(0, 180) : undefined,
          summary: "A complete security review could not be produced; the provider failed or returned an incomplete answer. No security conclusion was established.",
          confidence: 0, as_of: new Date().toISOString() }, 502);
      }
      if (path === "/contract-audit") {
        return jsonResponse({
          intent: "SMART_CONTRACT_AUDIT_GENERAL", error: "audit_unavailable",
          detail: String(err).slice(0, 180),
          summary: "A complete audit could not be produced for this request. The provider failed or returned an incomplete answer; no full audit was returned.",
          confidence: 0, as_of: new Date().toISOString()
        }, 502);
      }
      return jsonResponse({
        error: "model unavailable",
        detail: String(err).slice(0, 180),
        summary: "An answer for this request could not be produced at this time because the language model could not be reached.",
        confidence: 0.2,
        as_of: (/* @__PURE__ */ new Date()).toISOString()
      }, path === "/code-review" || path === "/contract-audit" ? 502 : 200);
    }
  }
};
import { primaryTriageAnswer } from "./triage-answer.mjs";
import { nvdPublicFirst as nvdWithFallback } from "./nvd-public-source.mjs";
import { missingPrimaryError, partialNvdTriage } from "./nvd-assessment-status.mjs";
import { strictCve } from "./triage-input.mjs";
var ENDPOINT = "https://services.nvd.nist.gov/rest/json/cves/2.0";
var CREDIT = "This product uses data from the NVD API but is not endorsed or certified by the NVD.";
var CACHE_MS = 3e5;
var MAX_BYTES = 2e6;
var memo = /* @__PURE__ */ new Map();
var inflight = /* @__PURE__ */ new Map();
var calls = [];
function successfulTtl(body) {
  if (body.nvd_distribution?.status === "community_mirror") return 30;
  return !body.error && body.source_status?.epss === "available"
    && body.source_status?.cve_program === "published"
    && ["listed", "not_listed"].includes(body.source_status?.cisa_kev) ? 300 : 30;
}
function freshNvdAnswer(body) {
  const at = Date.parse(body.source_fetched_at);
  return Number.isFinite(at) && Date.now() >= at && Date.now() - at < 900000 && mirrorRemaining(body) > 0;
}
function mirrorRemaining(body) {
  if (body.nvd_distribution?.status !== "community_mirror") return Infinity;
  const at = Date.parse(body.nvd_distribution.synchronized_at);
  const age = Date.now() - at;
  return Number.isFinite(age) && age >= 0 ? Math.max(0, Math.floor((10800000 - age) / 1000)) : 0;
}
function publicationRemaining(body) {
  const p = body.cve_program;
  if (!["published", "rejected"].includes(p?.status)) return Infinity;
  const at = Date.parse(p.source_fetched_at);
  const age = Date.now() - at;
  const lifetime = p.distribution === "Official CVE List V5 repository" ? 300000 : 900000;
  return Number.isFinite(age) && age >= 0 ? Math.max(0, Math.floor((lifetime - age) / 1000)) : 0;
}
function auxiliaryRemaining(body) {
  // A completed answer must not re-age hourly auxiliary producer snapshots.
  // Unavailable/missing optional data has no factual snapshot to expire.
  const snapshots = [];
  if (body.epss?.status === "available") snapshots.push(body.epss.source_fetched_at);
  if (["listed", "not_listed"].includes(body.kev_catalog?.status)) snapshots.push(body.kev_catalog.source_fetched_at);
  let remaining = Infinity;
  for (const fetched of snapshots) {
    const age = Date.now() - Date.parse(fetched);
    if (!Number.isFinite(age) || age < 0) return 0;
    remaining = Math.min(remaining, Math.max(0, Math.floor((3600000 - age) / 1000)));
  }
  return remaining;
}
function response(body, cacheStatus = "miss") {
  // A completed response never extends the lifetime of its NVD source snapshot.
  const remaining = Math.max(0, Math.floor((Date.parse(body.source_fetched_at) + 900000 - Date.now()) / 1000));
  const ttl = Math.min(successfulTtl(body), Number.isFinite(remaining) ? remaining : 0,
    publicationRemaining(body), auxiliaryRemaining(body), mirrorRemaining(body));
  // Put the answer before bulky source descriptions/terms in a streaming reader.
  // Full source fields and mandatory attribution remain in the same JSON object.
  const wire = body.error ? body : {
    answer: primaryTriageAnswer(body),
    cve_id: body.cve_id,
    cvss_base_score: body.cvss_base_score,
    cvss_vector: body.cvss_vector,
    severity: body.severity,
    summary: body.summary,
    ...body
  };
  return new Response(JSON.stringify(wire), {
    status: body.error === "invalid_input" ? 400 : body.error === "source_rate_limited" ? 429 : body.error ? 502 : 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": body.error ? "no-store" : `public, max-age=${ttl}`,
      "access-control-allow-origin": "*",
      "x-codewire-cache": body.error ? "error" : cacheStatus,
      "x-codewire-revision": "nvd-public-website-v20"
    }
  });
}
__name(response, "response");
__name2(response, "response");
function unavailable(message, code) {
  return {
    intent: "VULNERABILITY_TRIAGE",
    error: code,
    summary: message,
    confidence: 0,
    source: "NVD API",
    attribution: CREDIT,
    as_of: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(unavailable, "unavailable");
__name2(unavailable, "unavailable");
function readCve(params) {
  for (const name of [
    "cve_id",
    "vulnerability",
    "cve",
    "vuln",
    "advisory",
    "question",
    "query",
    "q",
    "text",
    "description"
  ]) {
    const text = params.get(name);
    if (!text || !text.trim()) continue;
    if (text.length > 2048) return null;
    const matches = text.toUpperCase().match(/\bCVE-\d{4}-\d{4,19}\b/g) || [];
    const unique = [...new Set(matches)];
    return unique.length === 1 ? unique[0] : null;
  }
  return null;
}
__name(readCve, "readCve");
__name2(readCve, "readCve");
async function boundedJson(r, maxBytes = MAX_BYTES, signal) {
  const declared = Number(r.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) throw new Error("too large");
  if (!r.body) throw new Error("empty body");
  if (signal?.aborted) {
    void r.body.cancel().catch(() => {});
    throw new Error("cache read expired");
  }
  const reader = r.body.getReader();
  const cancel = () => { void reader.cancel().catch(() => {}); };
  signal?.addEventListener("abort", cancel, {once: true});
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let text = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (signal?.aborted) throw new Error("cache read expired");
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) throw new Error("too large");
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } catch (error) {
    void reader.cancel().catch(() => {
    });
    throw error;
  } finally {
    signal?.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
  return JSON.parse(text);
}
__name(boundedJson, "boundedJson");
__name2(boundedJson, "boundedJson");
// Copyright (c) 2026 zkasuran. LicenseRef-zkasuran-SAND-1.0.
// Public source records only. No model generates scores or triage facts.
// [NVD-API], [NIST-LICENSE] and [CVSS31] are recorded in SOURCES.json.
function cleanSourceText(value, limit = 8000) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, limit) : "";
}

function sourceExcerpt(value, limit = 900) {
  const text = cleanSourceText(value);
  if (text.length <= limit) return text;
  // End at a complete sentence when possible. The full bounded text stays in description.
  const prefix = text.slice(0, limit);
  const stop = Math.max(prefix.lastIndexOf(". "), prefix.lastIndexOf("; "));
  return (stop > 100 ? prefix.slice(0, stop + 1) : prefix) + " [Source excerpt; see full description.]";
}

function severityOf(score) {
  return score === 0 ? "NONE" : score < 4 ? "LOW" : score < 7 ? "MEDIUM" : score < 9 ? "HIGH" : "CRITICAL";
}

function triageFields(record, cvss) {
  const severity = severityOf(cvss.baseScore);
  const descriptions = Array.isArray(record.descriptions) ? record.descriptions : [];
  const description = cleanSourceText(descriptions.find((d) => d?.lang === "en")?.value);
  const labels = {
    attackVector: ["NETWORK", "ADJACENT_NETWORK", "LOCAL", "PHYSICAL"],
    attackComplexity: ["LOW", "HIGH"],
    privilegesRequired: ["NONE", "LOW", "HIGH"],
    userInteraction: ["NONE", "REQUIRED"],
    scope: ["UNCHANGED", "CHANGED"],
    confidentialityImpact: ["NONE", "LOW", "HIGH"],
    integrityImpact: ["NONE", "LOW", "HIGH"],
    availabilityImpact: ["NONE", "LOW", "HIGH"]
  };
  const attack = {};
  for (const [key, allowed] of Object.entries(labels)) {
    if (allowed.includes(cvss[key])) attack[key] = cvss[key];
  }
  const sentences = [
    `${severity[0]}${severity.slice(1).toLowerCase()} severity: ${record.id} has NVD primary CVSS v3.1 base score ${cvss.baseScore.toFixed(1)}/10.`
  ];
  if (description) sentences.push(`NVD description: ${sourceExcerpt(description)}`);
  if (Object.keys(attack).length === Object.keys(labels).length) {
    sentences.push(`NVD base assessment: ${attack.attackVector.toLowerCase().replace(/_/g, " ")} attack vector, ${attack.attackComplexity.toLowerCase()} complexity, ${attack.privilegesRequired.toLowerCase()} privileges required, user interaction ${attack.userInteraction.toLowerCase()} and ${attack.scope.toLowerCase()} scope.`);
    sentences.push(`Confidentiality impact ${attack.confidentialityImpact.toLowerCase()}, integrity impact ${attack.integrityImpact.toLowerCase()} and availability impact ${attack.availabilityImpact.toLowerCase()}.`);
  }
  // A missing KEV field is unknown coverage, not a claim that exploitation is absent.
  const kevDate = typeof record.cisaExploitAdd === "string" && /^\d{4}-\d{2}-\d{2}$/.test(record.cisaExploitAdd)
    ? record.cisaExploitAdd : null;
  const action = kevDate ? cleanSourceText(record.cisaRequiredAction, 2000) : "";
  if (kevDate) {
    sentences.push("Known exploited: NVD reports inclusion in CISA's Known Exploited Vulnerabilities catalog.");
    if (action) sentences.push(`CISA required action: ${action}`);
  } else {
    sentences.push("NVD reports no KEV listing details here; exploitation status is not inferred.");
  }
  const references = (Array.isArray(record.references) ? record.references : []).filter((r) => {
    try {
      const url = new URL(r?.url);
      return url.protocol === "https:" && !url.username && !url.password;
    } catch { return false; }
  }).slice(0, 12).map((r) => ({ url: r.url, tags: Array.isArray(r.tags) ? r.tags.slice(0, 8) : [] }));
  // Preserve disagreeing published assessments as attributed alternatives, never as the requested value.
  const alternatives = (Array.isArray(record.metrics?.cvssMetricV31) ? record.metrics.cvssMetricV31 : [])
    .filter((m) => m?.source !== "nvd@nist.gov" && m?.cvssData?.version === "3.1"
      && typeof m.cvssData.baseScore === "number" && Number.isFinite(m.cvssData.baseScore)
      && m.cvssData.baseScore >= 0 && m.cvssData.baseScore <= 10
      && typeof m.cvssData.vectorString === "string" && m.cvssData.vectorString.startsWith("CVSS:3.1/"))
    .slice(0, 8).map((m) => ({ source: m.source, type: m.type, score: m.cvssData.baseScore, vector: m.cvssData.vectorString }));
  return {
    headline: `${record.id}: ${severity.toLowerCase()} severity, NVD CVSS v3.1 ${cvss.baseScore.toFixed(1)}/10`,
    summary: sentences.join(" "),
    severity,
    description,
    cvss_version: "3.1",
    cvss_source: "nvd@nist.gov",
    attack_conditions: attack,
    cisa_kev: kevDate ? {
      reported_by: "NVD API", date_added: kevDate, required_action: action || null,
      due_date: typeof record.cisaActionDue === "string" ? record.cisaActionDue : null
    } : null,
    exploitation_status: kevDate ? "known_exploited_kev" : "not_determined",
    remediation: action || "Consult the linked advisories for applicable vendor fixes. No patch version was inferred.",
    assessment_note: "Base severity is not asset-specific risk or an exploitation probability. Confirm affected versions and exposure before applying a remediation plan.",
    alternate_assessments: alternatives,
    references,
    cvss_attribution: "CVSS is owned by FIRST.Org, Inc. and used by permission. Score and vector are supplied together.",
    data_attribution: "National Vulnerability Database, National Institute of Standards and Technology (NIST). CVE information: Copyright The MITRE Corporation.",
    cve_license: "MITRE hereby grants you a perpetual, worldwide, non-exclusive, no-charge, royalty-free, irrevocable copyright license to reproduce, prepare derivative works of, publicly display, publicly perform, sublicense, and distribute Common Vulnerabilities and Exposures (CVE). Any copy you make for such purposes is authorized provided that you reproduce MITRE's copyright designation and this license in any such copy.",
    data_terms_url: "https://www.cve.org/Legal/TermsOfUse"
  };
}

// Source-backed triage. EPSS is a published forecast, never a CVSS substitute.
const EPSS_ENDPOINT = "https://api.first.org/data/v1/epss";
const KEV_ENDPOINT = "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json";
const KEV_MIRROR = "https://raw.githubusercontent.com/cisagov/kev-data/main/known_exploited_vulnerabilities.json";
const sourceMemo = new Map();
const sourceInflight = new Map();
const sourceCooldown = new Map();
const SOURCE_UA = "Telegraph-CodeWire-triage/8.0 (zkasuran; source-backed NVD, official CVE List, EPSS and CISA triage)";
const CACHE_ORIGIN = "https://telegraph-code.margyn.workers.dev";
function remember(map, key, value, limit) {
  map.delete(key);
  map.set(key, value);
  if (map.size > limit) map.delete(map.keys().next().value);
}
function sourceCacheKey(url) {
  return new Request(`${CACHE_ORIGIN}/__source-cache-v6?source=${encodeURIComponent(url)}`);
}
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Cache storage is optional infrastructure, not a truth source. A stalled match
// or raw-source write must not hold a verified answer indefinitely. The deadline
// bounds the wait, not the underlying platform operation; late results are unused.
const TRIAGE_CACHE_BUDGET_MS = 100;
async function triageCacheIO(operation) {
  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(operation).catch(() => null),
      new Promise(resolve => { timer = setTimeout(() => resolve(null), TRIAGE_CACHE_BUDGET_MS); })
    ]);
  } finally { clearTimeout(timer); }
}

// One wait budget covers matching AND decoding an optional cached body.
// Abandoned/late responses are cancelled; only the completed decoded value
// escapes this helper. Source fetches keep their existing independent deadlines.
async function triageCachedJson(cache, key, maxBytes) {
  const controller = new AbortController();
  try {
    return await triageCacheIO(async () => {
      const cached = await cache.match(key);
      if (!cached) return null;
      const data = await boundedJson(cached, maxBytes, controller.signal);
      return {headers: cached.headers, data};
    });
  } finally { controller.abort(); }
}

function reserveNvd() {
  const now = Date.now();
  while (calls.length && calls[0] <= now - 30000) calls.shift();
  if (calls.length >= 5) throw new Error("source_rate_limited");
  calls.push(now);
}

async function sourceJson(url, {ttl, maxBytes = 2000000, nvd = false, timeoutMs = nvd ? 6000 : 2000, attemptLimit, cachedOnly = false, validate, invalidError}) {
  const hit = sourceMemo.get(url);
  if (hit && Date.now() >= hit.at && Date.now() - hit.at < ttl * 1000 && validate(hit.data)) return hit;
  if (!cachedOnly && (sourceCooldown.get(url) || 0) > Date.now()) throw new Error("source cooling down");
  if (!cachedOnly && sourceInflight.has(url)) return sourceInflight.get(url);
  const task = (async () => {
    const cache = typeof caches !== "undefined" ? caches.default : null;
    // Store under our own hostname; only fixed upstream URLs can reach this code.
    const key = sourceCacheKey(url);
    if (cache) {
      try {
        const cached = await triageCachedJson(cache, key, maxBytes);
        if (cached) {
          const at = Number(cached.headers.get("x-codewire-fetched-ms"));
          const data = cached.data;
          if (Number.isFinite(at) && at > 0 && Date.now() >= at && Date.now() - at < ttl * 1000 && validate(data)) {
            const value = {data, at};
            remember(sourceMemo, url, value, 256);
            return value;
          }
        }
      } catch { /* Cache failure cannot make the public source fail. */ }
    }
    // This mode is a cache read only: no upstream request, retry or cooldown.
    if (cachedOnly) throw new Error("source not cached");
    const attempts = nvd && attemptLimit !== 1 ? 2 : 1;
    for (let attempt = 0; attempt < attempts; attempt++) {
      if (nvd) reserveNvd();
      try {
        const r = await fetch(url, {
          headers: {"User-Agent": SOURCE_UA, accept: "application/json"},
          redirect: "manual", signal: AbortSignal.timeout(timeoutMs)
        });
        if (!r.ok) {
          const error = new Error(`source status ${r.status}`);
          // Rate limits defer to a later request rather than retrying immediately.
          error.retryable = r.status >= 500;
          if (r.status === 429 && nvd) error.message = "source_rate_limited";
          throw error;
        }
        const data = await boundedJson(r, maxBytes);
        if (!validate(data)) {
          const error = invalidError?.(data) || new Error("invalid source record");
          error.retryable = false;
          if (error.record) {
            error.source_url = url;
            error.source_http_status = r.status;
            error.source_fetched_at = new Date().toISOString();
          }
          throw error;
        }
        const value = {data, at: Date.now()};
        remember(sourceMemo, url, value, 256);
        if (cache) {
          const stored = new Response(JSON.stringify(data), {headers: {
            "content-type": "application/json", "cache-control": `public, max-age=${ttl}`,
            "x-codewire-fetched-ms": String(value.at)
          }});
          await triageCacheIO(() => cache.put(key, stored));
        }
        return value;
      } catch (error) {
        if (attempt === attempts - 1 || error.retryable === false || error instanceof SyntaxError) throw error;
        // Bounded backoff. No immediate retry on a 4xx; never retry more than once.
        await pause(1000);
      }
    }
  })();
  if (!cachedOnly) sourceInflight.set(url, task);
  try { return await task; }
  catch (error) {
    // Optional feeds back off during outages. Required NVD failures stay uncached.
    if (!nvd && !cachedOnly) {
      remember(sourceCooldown, url, Date.now() + 30000, 256);
    }
    throw error;
  } finally { if (!cachedOnly) sourceInflight.delete(url); }
}

function probability(value) {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (typeof value === "string" && !/^(?:0(?:\.\d+)?|1(?:\.0+)?)$/.test(value)) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 && number <= 1 ? number : null;
}

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = Date.parse(value + "T00:00:00Z");
  return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0, 10) === value;
}

async function epssFor(cve) {
  const source = `${EPSS_ENDPOINT}?cve=${encodeURIComponent(cve)}`;
  try {
    const result = await sourceJson(source, {ttl: 3600, validate: (d) => d?.status === "OK" && Array.isArray(d.data)});
    const matches = result.data.data.filter((r) => r?.cve === cve);
    if (matches.length !== 1) return {status: "not_available", source};
    const row = matches[0];
    const score = probability(row.epss);
    const percentile = probability(row.percentile);
    if (score === null || percentile === null || !validDate(row.date)) return {status: "invalid_source_record", source};
    const age = Date.now() - Date.parse(row.date + "T00:00:00Z");
    // The date belongs to the published data, not to the HTTP request clock.
    if (age < -86400000 || age > 3 * 86400000) return {status: "stale_source_record", source, date: row.date};
    return {status: "available", probability: score, percentile, date: row.date,
      horizon_days: 30, source, source_fetched_at: new Date(result.at).toISOString(),
      attribution: "EPSS Special Interest Group at FIRST; scores generated by Empirical Security. Published forecast, not observed exploitation or CVSS severity.",
      terms_url: "https://www.first.org/epss/faq"};
  } catch { return {status: "source_unavailable", source}; }
}

async function kevFor(cve) {
  const attempts = [];
  let source = KEV_ENDPOINT;
  try {
    const validate = (d) => {
      if (!Array.isArray(d?.vulnerabilities) || d.vulnerabilities.length === 0 || d.vulnerabilities.length > 10000) return false;
      if (!Number.isInteger(d.count) || d.count !== d.vulnerabilities.length) return false;
      return typeof d.catalogVersion === "string" && typeof d.dateReleased === "string";
    };
    let result;
    // Prefer already fetched, validated, still-hourly-fresh official data to
    // another public API request. Direct website wins if both caches are fresh.
    for (const candidate of [KEV_ENDPOINT, KEV_MIRROR]) {
      try {
        result = await sourceJson(candidate, {ttl: 3600, maxBytes: 8000000, cachedOnly: true, validate});
        source = candidate;
        attempts.push({source, status: "available", retrieval: "fresh_cache"});
        break;
      } catch { /* A cache miss is not a producer failure. */ }
    }
    for (const candidate of result ? [] : [KEV_ENDPOINT, KEV_MIRROR]) {
      source = candidate;
      try {
        result = await sourceJson(source, {ttl: 3600, maxBytes: 8000000,
          timeoutMs: source === KEV_ENDPOINT ? 2000 : 1000, validate});
        attempts.push({source, status: "available"});
        break;
      } catch { attempts.push({source, status: "source_unavailable"}); }
    }
    if (!result) return {status: "source_unavailable", source: KEV_ENDPOINT, source_attempts: attempts};
    const matches = result.data.vulnerabilities.filter((r) => r?.cveID === cve);
    const evidence = {source, source_attempts: attempts,
      distribution: source === KEV_ENDPOINT ? "CISA website catalog" : "CISA official kev-data repository",
      distribution_note: source === KEV_ENDPOINT ? "Direct CISA catalog publication."
        : "Official CISA repository is normally synchronized with the website within minutes; catalog version and release date are preserved.",
      catalog_version: result.data.catalogVersion,
      catalog_released_at: result.data.dateReleased, source_fetched_at: new Date(result.at).toISOString()};
    if (matches.length === 0) return {...evidence, status: "not_listed"};
    if (matches.length !== 1 || !validDate(matches[0].dateAdded)) return {...evidence, status: "invalid_source_record"};
    const row = matches[0];
    return {...evidence, status: "listed", reported_by: "CISA KEV catalog", date_added: row.dateAdded,
      due_date: validDate(row.dueDate) ? row.dueDate : null,
      required_action: cleanSourceText(row.requiredAction, 2000) || null,
      vendor: cleanSourceText(row.vendorProject, 300), product: cleanSourceText(row.product, 300),
      vulnerability_name: cleanSourceText(row.vulnerabilityName, 500),
      short_description: cleanSourceText(row.shortDescription, 2000),
      known_ransomware_campaign_use: ["Known", "Unknown"].includes(row.knownRansomwareCampaignUse) ? row.knownRansomwareCampaignUse : null,
      notes: cleanSourceText(row.notes, 2000), attribution: "Cybersecurity and Infrastructure Security Agency (CISA), U.S. government catalog."};
  } catch { return {status: "source_unavailable", source, source_attempts: attempts}; }
}

const CVE_ENDPOINT = "https://cveawg.mitre.org/api/cve/";
const CVE_MIRROR = "https://raw.githubusercontent.com/CVEProject/cvelistV5/main/cves/";
function cveMirrorUrl(cve) {
  // String grouping preserves arbitrarily long identifiers without numeric rounding.
  const [, year, number] = cve.split("-");
  return `${CVE_MIRROR}${year}/${number.slice(0, -3)}xxx/${cve}.json`;
}
function publishedTexts(rows) {
  // CNA records use both ISO 639-1 en and ISO 639-2 eng for English.
  return (Array.isArray(rows) ? rows : []).filter((r) => /^(?:en|eng)(?:-|$)/i.test(r?.lang))
    .slice(0, 8).map((r) => cleanSourceText(r.value, 8000)).filter(Boolean);
}

function publishedContext(rows) {
  // Conditions and exploitation reports may end with an exception or negation.
  // Keep whole English passages only, never a prefix with altered meaning.
  const english = (Array.isArray(rows) ? rows : []).filter((r) => /^(?:en|eng)(?:-|$)/i.test(r?.lang));
  const texts = [];
  let remainingBytes = 8000;
  for (const row of english) {
    if (typeof row.value !== "string") continue;
    const text = row.value.replace(/\s+/g, " ").trim();
    const bytes = new TextEncoder().encode(text).byteLength;
    if (!text || texts.length >= 8 || bytes > remainingBytes) continue;
    texts.push(text);
    remainingBytes -= bytes;
  }
  return {texts, total: english.length, returned: texts.length, omitted: english.length - texts.length};
}

async function cvePublication(cve) {
  const service = CVE_ENDPOINT + encodeURIComponent(cve);
  const attempts = [];
  let source = cveMirrorUrl(cve);
  try {
    const validate = (d) =>
      d?.dataType === "CVE_RECORD" && d.cveMetadata?.cveId === cve
      && ["PUBLISHED", "REJECTED"].includes(d.cveMetadata.state)
      && d.containers?.cna && typeof d.containers.cna === "object";
    let result;
    // Official repository documents ~7-minute publication updates. Cache its
    // records for only five minutes, and keep that distribution lag explicit.
    // Fixed hosts and sequential one-second attempts avoid racing public APIs.
    for (const candidate of [source, service]) {
      source = candidate;
      try {
        result = await sourceJson(source, {ttl: source === service ? 900 : 300,
          timeoutMs: 1000, validate});
        attempts.push({source, status: "available"});
        break;
      } catch {
        attempts.push({source, status: "source_unavailable"});
      }
    }
    if (!result) return {status: "source_unavailable", source: service, source_attempts: attempts};
    const record = result.data;
    const cna = record.containers.cna;
    const evidence = {source, source_fetched_at: new Date(result.at).toISOString(),
      source_attempts: attempts,
      distribution: source === service ? "CVE Services API" : "Official CVE List V5 repository",
      distribution_note: source === service ? "Direct CVE Services publication."
        : "Official mirror updated about every seven minutes; fetched time is not a guarantee of the latest Services revision.",
      source_updated_at: record.cveMetadata.dateUpdated || null,
      publisher: cleanSourceText(cna.providerMetadata?.shortName, 200)
        || cleanSourceText(record.cveMetadata.assignerShortName, 200) || null};
    if (record.cveMetadata.state === "REJECTED") {
      return {...evidence, status: "rejected", reasons: publishedTexts(cna.rejectedReasons)};
    }
    // Preserve source version predicates verbatim, including custom schemes,
    // defaultStatus and changes. Never turn them into an asset-specific verdict.
    const affected = [];
    const sourceAffected = Array.isArray(cna.affected) ? cna.affected : [];
    let affectedBytes = 0;
    for (const row of sourceAffected.slice(0, 32)) {
      if (!row || typeof row !== "object" || Array.isArray(row)) continue;
      const bytes = new TextEncoder().encode(JSON.stringify(row)).byteLength;
      if (bytes > 16000 || affectedBytes + bytes > 48000) continue;
      affected.push(row);
      affectedBytes += bytes;
    }
    const assessments = [];
    const containers = [{kind: "CNA", value: cna},
      ...(Array.isArray(record.containers.adp) ? record.containers.adp : []).slice(0, 8)
        .map((value) => ({kind: "ADP", value}))];
    for (const {kind, value} of containers) {
      for (const metric of (Array.isArray(value?.metrics) ? value.metrics : []).slice(0, 16)) {
        for (const [key, version] of [["cvssV3_1", "3.1"], ["cvssV3_0", "3.0"], ["cvssV4_0", "4.0"]]) {
          const cvss = metric?.[key];
          if (cvss?.version !== version || typeof cvss.baseScore !== "number"
              || !Number.isFinite(cvss.baseScore) || cvss.baseScore < 0 || cvss.baseScore > 10
              || typeof cvss.vectorString !== "string" || !cvss.vectorString.startsWith(`CVSS:${version}/`)) continue;
          assessments.push({container: kind, publisher: cleanSourceText(value.providerMetadata?.shortName, 200) || null,
            version, score: cvss.baseScore, vector: cvss.vectorString});
        }
      }
    }
    const references = (Array.isArray(cna.references) ? cna.references : []).filter((r) => {
      try { const u = new URL(r?.url); return u.protocol === "https:" && !u.username && !u.password; }
      catch { return false; }
    }).slice(0, 12).map((r) => ({url:r.url, tags:Array.isArray(r.tags) ? r.tags.slice(0, 8) : []}));
    // Program-added and ADP advisories may exist only outside the CNA container.
    // Preserve each publishing container, deduplicating only within that source.
    const publisherReferences = [];
    const referenceGroups = [];
    let referenceTotal = 0;
    for (const {kind, value} of containers) {
      const seen = new Set();
      const group = [];
      for (const r of Array.isArray(value?.references) ? value.references : []) {
        try {
          const u = new URL(r?.url);
          if (u.protocol !== "https:" || u.username || u.password || seen.has(r.url)) continue;
          seen.add(r.url);
          referenceTotal++;
          if (group.length < 32 && r.url.length <= 2048) group.push({
            container: kind, publisher: cleanSourceText(value.providerMetadata?.shortName, 200) || null,
            url: r.url, tags: Array.isArray(r.tags) ? r.tags.filter(t => typeof t === "string" && t.length <= 100).slice(0, 8) : []
          });
        } catch { /* Malformed references never become links. */ }
      }
      referenceGroups.push(group);
    }
    // Round robin prevents a long CNA reference list from hiding Program/ADP links.
    for (let index = 0; index < 32 && publisherReferences.length < 32; index++) {
      for (const group of referenceGroups) {
        if (group[index] && publisherReferences.length < 32) publisherReferences.push(group[index]);
      }
    }
    const configurations = publishedContext(cna.configurations);
    const exploits = publishedContext(cna.exploits);
    return {...evidence, status: "published", title: cleanSourceText(cna.title, 1000),
      descriptions: publishedTexts(cna.descriptions), affected,
      configurations: configurations.texts, exploits: exploits.texts,
      context_source_updated_at: typeof cna.providerMetadata?.dateUpdated === "string" ? cna.providerMetadata.dateUpdated : null,
      context_coverage: Object.fromEntries(Object.entries({configurations, exploits}).map(([kind, value]) =>
        [kind, {english_passages_total: value.total, returned: value.returned, omitted: value.omitted}])),
      context_note: "Complete whitespace-normalized English CNA configuration conditions and exploitation reports, bounded to eight passages and 8000 UTF-8 bytes per field. Omitted passages remain in the linked publication. Published observations are not a current asset-specific verdict.",
      affected_records_total: sourceAffected.length, affected_records_returned: affected.length,
      affected_truncated: affected.length !== sourceAffected.length,
      affected_note: "Verbatim CNA version rules, not a computed asset verdict. Custom schemes, exceptions and change points must be interpreted together; omitted records are explicitly counted.",
      solutions: publishedTexts(cna.solutions), workarounds: publishedTexts(cna.workarounds),
      assessments: assessments.slice(0, 32), references,
      publisher_references: publisherReferences, publisher_references_total: referenceTotal,
      publisher_references_truncated: referenceTotal > publisherReferences.length,
      attribution: "CVE Program publication; Copyright The MITRE Corporation. CNA and ADP publishers are identified separately."};
  } catch { return {status: "source_unavailable", source, source_attempts: attempts}; }
}

function cpeEvidence(record) {
  const matches = [];
  const walk = (node, depth = 0) => {
    if (!node || depth > 8 || matches.length >= 32) return;
    for (const row of Array.isArray(node.cpeMatch) ? node.cpeMatch : []) {
      if (row?.vulnerable !== true || typeof row.criteria !== "string" || !row.criteria.startsWith("cpe:2.3:")) continue;
      const item = {criteria: row.criteria, vulnerable: true};
      for (const name of ["versionStartIncluding", "versionStartExcluding", "versionEndIncluding", "versionEndExcluding"]) {
        if (typeof row[name] === "string") item[name] = row[name];
      }
      matches.push(item);
      if (matches.length >= 32) break;
    }
    for (const child of Array.isArray(node.nodes) ? node.nodes : []) walk(child, depth + 1);
  };
  for (const config of Array.isArray(record.configurations) ? record.configurations : []) walk(config);
  return matches;
}

async function enrichSources(answer, record) {
  // Sequential upstream work; shared KEV fetch and per-CVE EPSS requests are deduplicated.
  const publication = await cvePublication(record.id);
  const epss = await epssFor(record.id);
  const kev = await kevFor(record.id);
  const statements = [];
  if (publication.status === "published") {
    const publisher = publication.publisher || "unspecified publisher";
    if (publication.descriptions[0] && publication.descriptions[0] !== answer.description) {
      statements.push(`CVE Program CNA (${publisher}) description: ${sourceExcerpt(publication.descriptions[0])}`);
    }
    for (const text of publication.solutions.slice(0, 2)) statements.push(`CNA published solution: ${sourceExcerpt(text)}`);
    for (const text of publication.workarounds.slice(0, 2)) statements.push(`CNA published workaround: ${sourceExcerpt(text)}`);
    if (publication.affected.length) statements.push("CNA affected products and exact version rules are supplied in cve_program.affected; they are not an asset inventory verdict.");
    answer.published_remediation = {solutions: publication.solutions, workarounds: publication.workarounds,
      publisher: publication.publisher, source: publication.source};
  } else if (publication.status === "rejected") {
    statements.push("CVE Program now marks this record REJECTED; the fetched NVD assessment is retained as attributed historical source evidence, not a current applicability verdict.");
  } else {
    statements.push("CVE Program publication unavailable; no CNA version or patch information was inferred.");
  }
  if (kev.status === "listed") {
    answer.cisa_kev = kev;
    answer.exploitation_status = "known_exploited_kev";
    statements.push(`Known exploited: CISA's direct KEV catalog lists ${record.id}, added ${kev.date_added}.`);
    if (kev.required_action) {
      answer.remediation = kev.required_action;
      statements.push(`CISA required action: ${kev.required_action}`);
    }
    if (kev.known_ransomware_campaign_use === "Known") statements.push("CISA reports known ransomware campaign use.");
  } else if (kev.status === "not_listed") {
    statements.push("Not listed in the fetched CISA KEV catalog; this is not evidence that exploitation is absent.");
    if (answer.cisa_kev) answer.source_disagreements = [{field: "kev_listing", nvd: "listed", cisa: "not_listed"}];
  }
  if (epss.status === "available") {
    statements.push(`FIRST EPSS on ${epss.date}: probability ${epss.probability} (0-1) of observed exploitation in the next 30 days; percentile ${epss.percentile} (0-1). This forecast is separate from CVSS severity and confirmed exploitation.`);
  } else {
    statements.push(`FIRST EPSS: ${epss.status.replace(/_/g, " ")}; no probability was inferred.`);
  }
  // Preserve the full baseline summary and description; put operational evidence next to severity.
  const first = answer.summary.indexOf(". ");
  const head = first >= 0 ? answer.summary.slice(0, first + 1) : answer.summary;
  const rest = first >= 0 ? answer.summary.slice(first + 2) : "";
  answer.summary = [head, ...statements, rest].filter(Boolean).join(" ");
  answer.epss = epss;
  answer.cve_program = publication;
  answer.assessment_cross_check = {
    canonical_source: "nvd@nist.gov", canonical_version: "3.1",
    canonical_score: answer.cvss_base_score,
    published_assessments: (publication.assessments || []).map((m) => ({...m,
      comparison: m.version !== "3.1" ? "different_version"
        : m.score === answer.cvss_base_score && m.vector === answer.cvss_vector ? "agrees"
        : "differs"})),
    note: "Separate publications can share an original author. Agreement is not proof of independent authorship; differing published scores and versions never replace the NVD primary score."
  };
  answer.kev_catalog = kev;
  answer.cpe_match_criteria = cpeEvidence(record);
  answer.cpe_note = "Individual NVD vulnerable CPE match criteria; full configuration AND/OR/environment conditions remain in the linked NVD record. These are not an asset inventory verdict.";
  answer.source_status = {nvd: "available", cve_program: publication.status, epss: epss.status, cisa_kev: kev.status};
  answer.priority_basis = kev.status === "listed" || answer.cisa_kev
    ? "Confirmed KEV exploitation; apply the catalog's required action to affected assets. EPSS does not override confirmed exploitation."
    : "CVSS severity, published EPSS forecast when available, affected versions and asset exposure. No asset-specific urgency was inferred.";
  // The detailed source descriptions, version predicates, remediation and
  // assessment provenance already have dedicated fields. Summarize each fact
  // once rather than duplicating NVD/CNA descriptions and KEV required actions.
  answer.summary = primaryTriageAnswer(answer);
  return answer;
}

function summaryExcerpt(value, limit, fullPath) {
  const text = cleanSourceText(value);
  if (text.length <= limit) return text;
  const prefix = text.slice(0, limit);
  // Prefer complete sentences. A period within a version number is not a stop.
  const stops = [...prefix.matchAll(/[.!?](?:\s|$)/g)];
  const stop = stops.length ? stops[stops.length - 1].index + 1 : 0;
  const end = stop >= Math.min(100, limit / 2) ? stop : prefix.lastIndexOf(" ");
  const excerpt = text.slice(0, end > 0 ? end : limit).trimEnd();
  return `${excerpt} [Source excerpt; full text: ${fullPath}.]`;
}

function conciseTriage(answer) {
  const epss = answer.epss;
  const kev = answer.kev_catalog;
  const publication = answer.cve_program;
  const sentences = [
    `${answer.severity[0]}${answer.severity.slice(1).toLowerCase()} severity: ${answer.cve_id}, NVD primary CVSS v3.1 ${answer.cvss_base_score.toFixed(1)}/10; ${answer.cvss_vector}.`
  ];
  if (publication.status === "rejected") {
    sentences.push("CVE Program marks this record REJECTED; NVD score is historical evidence, not current applicability.");
  }
  // A CNA title names the problem but often omits affected versions and exploit
  // conditions. Lead with the actual source description, not a generated gloss.
  if (answer.description) {
    sentences.push(`NVD description: ${summaryExcerpt(answer.description, 640, "description")}`);
  } else if (publication.status === "published" && publication.descriptions[0]) {
    sentences.push(`CNA description (${publication.publisher || "unspecified publisher"}): ${summaryExcerpt(publication.descriptions[0], 640, "cve_program.descriptions.0")}`);
  }
  if (kev.status === "listed") {
    sentences.push(`CISA KEV: known exploited, added ${kev.date_added}.`);
    if (kev.known_ransomware_campaign_use === "Known") sentences.push("CISA reports known ransomware campaign use.");
  } else if (kev.status === "not_listed") {
    sentences.push("Not listed in the fetched CISA KEV catalog; not evidence that exploitation is absent.");
    if (answer.cisa_kev) sentences.push("NVD reports a KEV listing; sources disagree.");
  } else if (answer.cisa_kev) {
    sentences.push("NVD reports CISA KEV inclusion; direct catalog unavailable.");
  } else {
    sentences.push("KEV status not determined; no exploitation verdict inferred.");
  }
  const action = kev.status === "listed" ? kev.required_action : answer.cisa_kev?.required_action;
  if (action) sentences.push(`CISA required action: ${summaryExcerpt(action, 240, "remediation")}`);
  if (publication.status === "published") {
    // Full CNA wording stays in published_remediation; never infer a fixed version.
    if (publication.solutions[0]) sentences.push(`CNA solution: ${summaryExcerpt(publication.solutions[0], 200, "published_remediation.solutions.0")}`);
    else if (publication.workarounds[0]) sentences.push(`CNA workaround: ${summaryExcerpt(publication.workarounds[0], 200, "published_remediation.workarounds.0")}`);
  }
  const a = answer.attack_conditions;
  if (a.attackVector && a.attackComplexity && a.privilegesRequired && a.userInteraction) {
    sentences.push(`NVD attack: ${a.attackVector.toLowerCase().replace(/_/g, " ")}, ${a.attackComplexity.toLowerCase()} complexity, ${a.privilegesRequired.toLowerCase()} privileges, interaction ${a.userInteraction.toLowerCase()}.`);
  }
  if (a.confidentialityImpact && a.integrityImpact && a.availabilityImpact) {
    sentences.push(`Confidentiality/integrity/availability impacts: ${a.confidentialityImpact.toLowerCase()}/${a.integrityImpact.toLowerCase()}/${a.availabilityImpact.toLowerCase()}.`);
  }
  if (epss.status === "available") {
    sentences.push(`FIRST EPSS ${epss.date}: 30-day exploitation probability ${epss.probability} (0-1), percentile ${epss.percentile} (0-1); separate from CVSS and not confirmed exploitation.`);
  } else {
    sentences.push(`FIRST EPSS ${epss.status.replace(/_/g, " ")}; no probability inferred.`);
  }
  if (answer.assessment_cross_check.published_assessments.some((m) => m.comparison === "differs")) {
    sentences.push("Published CVSS assessments differ; NVD primary is retained.");
  }
  sentences.push("Confirm affected versions and asset exposure; full source rules and remediation are included.");
  return sentences.join(" ");
}

async function nvdValue(cve) {
  try {
    const url = `${ENDPOINT}?cveId=${encodeURIComponent(cve)}`;
    const result = await nvdWithFallback(cve, {sourceJson, invalidError: data => missingPrimaryError(data, cve), validate: (data) => {
      const entries = Array.isArray(data?.vulnerabilities) ? data.vulnerabilities : [];
      const matching = entries.filter((v) => v?.cve?.id === cve);
      if (matching.length !== 1 || matching[0].cve.vulnStatus === "Rejected") return false;
      // Validate the requested metric before either raw cache accepts this record.
      // Otherwise an unscored record hides subsequent upstream enrichment for 900s.
      const metrics = matching[0].cve.metrics?.cvssMetricV31;
      const primary = Array.isArray(metrics) ? metrics.filter((m) => m?.type === "Primary" && m?.source === "nvd@nist.gov") : [];
      if (primary.length !== 1) return false;
      const cvss = primary[0].cvssData;
      return typeof cvss?.baseScore === "number" && Number.isFinite(cvss.baseScore)
        && cvss.baseScore >= 0 && cvss.baseScore <= 10 && cvss.version === "3.1"
        && typeof cvss.vectorString === "string" && cvss.vectorString.startsWith("CVSS:3.1/");
    }});
    const record = result.data.vulnerabilities.find((v) => v?.cve?.id === cve).cve;
    const metrics = Array.isArray(record.metrics?.cvssMetricV31) ? record.metrics.cvssMetricV31 : [];
    const primary = metrics.filter((m) => m?.type === "Primary" && m?.source === "nvd@nist.gov");
    if (primary.length !== 1) throw new Error("no unique NVD primary score");
    const cvss = primary[0].cvssData;
    if (typeof cvss?.baseScore !== "number" || !Number.isFinite(cvss.baseScore) || cvss.baseScore < 0 || cvss.baseScore > 10 || cvss.version !== "3.1" || typeof cvss.vectorString !== "string" || !cvss.vectorString.startsWith("CVSS:3.1/")) {
      throw new Error("invalid CVSS metric");
    }
    const answer = {
      intent: "VULNERABILITY_TRIAGE",
      cve_id: cve,
      cvss_base_score: cvss.baseScore,
      cvss_vector: cvss.vectorString,
      ...triageFields(record, cvss),
      source: result.url,
      nvd_distribution: result.distribution,
      source_updated_at: record.lastModified || null,
      source_fetched_at: new Date(result.at).toISOString(),
      attribution: CREDIT,
      confidence: 1,
      as_of: new Date().toISOString()
    };
    return await enrichSources(answer, record);
  } catch (error) {
    if (error.message === "required_metric_unavailable" && error.record) {
      // A successful producer response without the required metric is not an
      // upstream outage. Return attributed evidence, never a substitute score.
      const publication = await cvePublication(cve);
      const epss = await epssFor(cve);
      const kev = await kevFor(cve);
      return partialNvdTriage({cve, record: error.record,
        source: error.source_url || `${ENDPOINT}?cveId=${encodeURIComponent(cve)}`,
        sourceStatus: error.source_http_status, fetchedAt: error.source_fetched_at,
        publication, epss, kev, attribution: CREDIT,
        cveLicense: "MITRE hereby grants you a perpetual, worldwide, non-exclusive, no-charge, royalty-free, irrevocable copyright license to reproduce, prepare derivative works of, publicly display, publicly perform, sublicense, and distribute Common Vulnerabilities and Exposures (CVE). Any copy you make for such purposes is authorized provided that you reproduce MITRE's copyright designation and this license in any such copy."});
    }
    const code = error.message === "source_rate_limited" ? "source_rate_limited" : "source_unavailable";
    const body = unavailable(`No verified NVD primary CVSS v3.1 score was obtained for ${cve}.`, code);
    body.source_error = String(error.message).slice(0, 160);
    if (error.source_attempts) body.source_attempts = error.source_attempts;
    return body;
  }
}
__name(nvdValue, "nvdValue");
__name2(nvdValue, "nvdValue");
// A bare GET discovers the endpoint; it is not a completed review or a scored
// answer. Explicit blank parameters still follow the invalid-input path.
function inputDiscovery(path) {
  if (path === "/code-review") {
    return jsonResponse({
      service: "CodeWire code and security miner", endpoint: path, method: "GET",
      status: "input_required", answer_produced: false, intent: "CODE_REVIEW_GENERAL",
      input: {
        required: "code or question",
        aliases: ROUTES[path].extra.concat(SHARED_FIELDS),
        description: "Supply one complete inline source excerpt or the whole review question, URL-encoded. This response describes the request contract; no code was reviewed and no correctness conclusion was established.",
        max_characters: 20000
      }
    });
  }
  const security = path === "/security-review";
  const contract = path === "/contract-audit";
  return jsonResponse({
    service: "CodeWire code and security miner",
    endpoint: path,
    method: "GET",
    status: "input_required",
    answer_produced: false,
    intent: contract ? "SMART_CONTRACT_AUDIT_GENERAL" : security ? "SECURITY_REVIEW_GENERAL" : "VULNERABILITY_TRIAGE_GENERAL",
    input: {
      required: contract ? "contract or solidity" : security ? "target or code" : "cve_id or vulnerability",
      aliases: contract ? ["contract", "solidity", "code", "source", "question", "query"] : security ? ["target", "code", "cve_id", "advisory", "question"] : ["cve_id", "vulnerability", "target", "question"],
      description: contract ? "Supply complete smart-contract source. This response describes the request contract; no audit was performed and no safety conclusion was established." : security ? "Supply the complete code/system text or one standalone public CVE/GHSA identifier. Advisory publication coverage is not an installed-system audit." : "Supply exactly one CVE identifier. The answer uses the published NVD primary CVSS v3.1 assessment; no score is inferred.",
      max_characters: security || contract ? 20000 : 12000,
      ...(!security && !contract ? {identifier_max_characters: 28} : {})
    }
  });
}
var codewire_worker_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";
    if (path === "/patch-verify") return handlePatchCI(request, ctx);
    if (path === "/regression-verify") return handleRegressionCI(request, ctx);
    if (request.method === "GET" && url.searchParams.size === 0 &&
        (path === "/security-review" || path === "/vuln-triage" || path === "/contract-audit" || path === "/code-review")) return inputDiscovery(path);
    if (path !== "/vuln-triage") return worker_default.fetch(request, env, ctx);
    const cve = strictCve(url.searchParams);
    if (!cve) return response(unavailable(
      "Supply exactly one CVE identifier as cve_id, vulnerability or question. No score was inferred.",
      "invalid_input"
    ));
    const key = new Request(`${CACHE_ORIGIN}/__triage-cache-v20?cve_id=${encodeURIComponent(cve)}`);
    const cached = memo.get(cve);
    if (cached && Date.now() >= cached.at && Date.now() - cached.at < successfulTtl(cached.value) * 1000
        && freshNvdAnswer(cached.value) && publicationRemaining(cached.value) > 0
        && auxiliaryRemaining(cached.value) > 0) {
      return response(cached.value, "memory");
    }
    const cache = typeof caches !== "undefined" ? caches.default : null;
    if (cache) {
      try {
        const hit = await triageCachedJson(cache, key, 128000);
        if (hit) {
          const at = Number(hit.headers.get("x-codewire-stored-ms"));
          const value = hit.data;
          const sourceAt = Date.parse(value.source_fetched_at);
          if (Number.isFinite(at) && at > 0 && Date.now() >= at
              && Date.now() - at < successfulTtl(value) * 1000
              && Number.isFinite(sourceAt) && Date.now() >= sourceAt && Date.now() - sourceAt < 900000
              && publicationRemaining(value) > 0 && auxiliaryRemaining(value) > 0 && mirrorRemaining(value) > 0
              && value.cve_id === cve && value.cvss_source === "nvd@nist.gov"
              && value.cvss_version === "3.1" && value.source_status?.nvd === "available"
              && !value.error && typeof value.cvss_base_score === "number"
              && Number.isFinite(value.cvss_base_score) && value.cvss_base_score >= 0 && value.cvss_base_score <= 10
              && typeof value.cvss_vector === "string" && value.cvss_vector.startsWith("CVSS:3.1/")) {
            remember(memo, cve, {at, value}, 128);
            return response(value, "edge");
          }
        }
      } catch { /* Invalid/expired/cache-error responses never replace live truth. */ }
    }
    if (!inflight.has(cve)) {
      inflight.set(cve, nvdValue(cve).then((value) => {
        if (!value.error) {
          const at = Date.now();
          remember(memo, cve, {at, value}, 128);
          if (cache) {
            const stored = response(value);
            stored.headers.set("x-codewire-stored-ms", String(at));
            const pending = Promise.resolve().then(() => cache.put(key, stored)).catch(() => {});
            // Keep cache writes alive without putting them on the inference critical path.
            if (typeof ctx?.waitUntil === "function") ctx.waitUntil(pending);
          }
        }
        return value;
      }).finally(() => inflight.delete(cve)));
    }
    return response(await inflight.get(cve));
  }
};
export {
  codewire_worker_default as default
};
//# sourceMappingURL=telegraph-code.corrected.worker.js.map
