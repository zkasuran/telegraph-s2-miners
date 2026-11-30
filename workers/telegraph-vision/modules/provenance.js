// Copyright 2026 zkasuran. SPDX-License-Identifier: MIT
// Inspect actual bytes with the official MIT C2PA Rust/WASM SDK.
import { initSync, WasmReader } from "./c2pa-sdk.js";
import module from "./c2pa-module.js";
import snapshot from "./c2pa-trust.js";

let initialized = false;
const settings = JSON.stringify({
  core: { allowed_network_hosts: [], allow_redirects: false, decode_identity_assertions: false, max_decompressed_manifest_size_in_mb: 8 },
  verify: { verify_after_reading: true, verify_trust: true, verify_timestamp_trust: true, remote_manifest_fetch: false, ocsp_fetch: false, ocsp_fetch_should_override: false },
  trust: { anchors: [
    { trust_anchors: snapshot.signer_pem, trust_kind: "manifest" },
    { trust_anchors: snapshot.tsa_pem, trust_kind: "tsa" },
  ] },
});

export async function inspectProvenance(bytes, mime) {
  const base = { sdk: "@contentauth/c2pa-wasm 0.14.0", trust_snapshot: snapshot.provenance,
    network_policy: "No SDK network hosts allowed; remote manifests, OCSP fetches, redirects and identity decoding disabled",
    scope: "Embedded manifest signature, assertions and asset binding relative to signer declarations; not scene-truth or calibrated authenticity" };
  if (!["image/jpeg", "image/png", "image/webp", "image/avif", "video/mp4"].includes(mime)) return { ...base, status: "not_checked", reason: "unsupported_provenance_format" };
  let reader;
  try {
    if (!initialized) { initSync({ module }); initialized = true; }
    reader = await WasmReader.fromBytes(mime, bytes, settings);
    const store = reader.manifestStore();
    const active = store.validation_results?.activeManifest;
    const codes = entries => [...new Set((entries || []).map(entry => entry.code).filter(code => typeof code === "string"))].slice(0, 64);
    const details = entries => (entries || []).slice(0, 64).map(entry => ({
      code: boundedText(entry.code), explanation: boundedText(entry.explanation), url: boundedText(entry.url, 512),
    }));
    const manifest = store.manifests?.[store.active_manifest];
    const declared = declaredEvidence(manifest);
    const ingredientDeltas = (store.validation_results?.ingredientDeltas || []).slice(0, 32).map(delta => ({
      ingredient_assertion_uri: boundedText(delta.ingredientAssertionURI, 512),
      failure_codes: codes(delta.validationDeltas?.failure),
      failure_details: details(delta.validationDeltas?.failure),
      informational_codes: codes(delta.validationDeltas?.informational),
    }));
    return { ...base, status: "embedded_manifest_checked", active_manifest: store.active_manifest || null,
      sdk_validation_state: store.validation_state || "Unspecified",
      success_codes: codes(active?.success), failure_codes: codes(active?.failure), informational_codes: codes(active?.informational),
      validation_status_codes: codes(store.validation_status),
      failure_details: details(active?.failure), ingredient_deltas: ingredientDeltas,
      declared_evidence: declared, declared_manifest_graph: declaredManifestGraph(store),
      validation_results_scope: "Active manifest checks and SDK ingredient deltas are separate from creator-recorded ingredient validation statuses; success never overrides failure" };
  } catch (error) {
    const message = String(error);
    if (message === "C2pa(JumbfNotFound)") return { ...base, status: "no_embedded_manifest", reason: message,
      interpretation: "Absence of an embedded manifest does not establish authentic, manipulated or AI-generated media; external provenance is not fetched" };
    return { ...base, status: "verification_unavailable", reason: message.slice(0, 240) };
  } finally { reader?.free(); }
}

function boundedText(value, max = 240) {
  return typeof value === "string" ? value.slice(0, max) : null;
}

export function declaredEvidence(manifest) {
  const actions = [];
  const metadata = {};
  for (const assertion of (manifest?.assertions || []).slice(0, 64)) {
    if (/^c2pa\.actions(?:\.v\d+)?$/.test(assertion.label || "")) {
      for (const action of (assertion.data?.actions || []).slice(0, 32)) {
        if (typeof action.action !== "string") continue;
        actions.push({action: boundedText(action.action),
          ...(typeof action.parameters?.name === "string" ? {parameter_name: boundedText(action.parameters.name)} : {}),
          ...(typeof action.digitalSourceType === "string" ? {digital_source_type: boundedText(action.digitalSourceType)} : {})});
      }
    }
    if (assertion.label === "stds.exif") {
      for (const [key, value] of Object.entries(assertion.data || {})) {
        if (!/^(?:exif|EXIF|tiff|xmp|QuickTime):(?:Make|Model|DateTimeOriginal|CreateDate|ModifyDate|CreatorTool|Duration)$/.test(key)) continue;
        if (typeof value !== "string" && typeof value !== "number") continue;
        const observed = typeof value === "string" ? value.slice(0, 240) : value;
        if (!(key in metadata)) metadata[key] = [observed];
        else if (!metadata[key].includes(observed)) metadata[key].push(observed);
      }
    }
  }
  return {scope: "Unverified creator declarations read from the active embedded manifest; not observed capture or editing facts",
    claim_generator: boundedText(manifest?.claim_generator), signature_issuer: boundedText(manifest?.signature_info?.issuer),
    actions: actions.slice(0, 32), metadata,
    ingredient_count: manifest?.ingredients?.length || 0,
    ingredients: (manifest?.ingredients || []).slice(0, 32).map(ingredient => ({
      title: boundedText(ingredient.title), relationship: boundedText(ingredient.relationship),
      recorded_validation_codes: [...new Set((ingredient.validation_status || []).map(item => item.code).filter(code => typeof code === "string"))].slice(0, 32),
      validation_scope: "Creator-recorded validation at ingredient incorporation; not a fresh validation of the original ingredient asset",
     }))};
}

// Preserve declared ancestry without treating links as verified source assets.
// Counts cover the parsed store; returned graph detail has explicit bounds.
export function declaredManifestGraph(store) {
  const entries = Object.entries(store.manifests || {});
  const active = store.manifests?.[store.active_manifest];
  const relationships = new Map();
  for (const item of active?.ingredients || []) {
    const name = typeof item.relationship === "string" ? item.relationship : "unspecified";
    relationships.set(name, (relationships.get(name) || 0) + 1);
  }
  const ordered = entries.filter(([label]) => label === store.active_manifest)
    .concat(entries.filter(([label]) => label !== store.active_manifest));
  const nodes = [], links = [];
  let linkCount = 0;
  for (const [, manifest] of entries) linkCount += manifest.ingredients?.length || 0;
  for (const [label, manifest] of ordered.slice(0, 32)) {
    nodes.push({ manifest_label: boundedText(label, 512), title: boundedText(manifest.title),
      active: label === store.active_manifest, declared_actions: declaredEvidence(manifest).actions,
      ingredient_count: manifest.ingredients?.length || 0 });
    for (const ingredient of manifest.ingredients || []) {
      if (links.length >= 128) break;
      const target = typeof ingredient.active_manifest === "string" ? ingredient.active_manifest : null;
      links.push({ from_manifest: boundedText(label, 512), to_manifest: boundedText(target, 512),
        title: boundedText(ingredient.title), relationship: boundedText(ingredient.relationship),
        referenced_manifest_present: target === null ? null : Object.hasOwn(store.manifests, target) });
    }
  }
  return { scope: "Creator-declared embedded manifest and ingredient links, not verified original assets, unique source images, or a proven editing history",
    embedded_manifest_count: entries.length, active_ingredient_count: active?.ingredients?.length || 0,
    active_relationship_counts: Object.fromEntries(relationships), ingredient_link_count: linkCount,
    nodes, links, nodes_truncated: entries.length > nodes.length, links_truncated: linkCount > links.length };
}

export function provenanceSummary(result) {
  if (result.status === "no_embedded_manifest") return "official SDK found no embedded C2PA manifest; external provenance was not fetched";
  if (result.status !== "embedded_manifest_checked") return "embedded C2PA verification unavailable: " + (result.reason || result.status);
  const segments = ["embedded C2PA SDK state " + result.sdk_validation_state];
  if (result.failure_codes.length) segments.push("active failures " + result.failure_codes.join(", "));
  const explanations = result.failure_details?.filter(item => item.code !== "signingCredential.untrusted" && item.explanation).map(item => item.explanation);
  if (explanations?.length) segments.push("SDK details " + JSON.stringify(explanations.slice(0, 2)));
  const declared = result.declared_evidence;
  const recorded = [...new Set((declared?.ingredients || []).flatMap(item => item.recorded_validation_codes))];
  if (recorded.length) segments.push("ingredient creator-recorded statuses " + recorded.join(", ") + " (not fresh checks)");
  const delta = [...new Set((result.ingredient_deltas || []).flatMap(item => item.failure_codes))];
  if (delta.length) segments.push("SDK ingredient-delta failures " + delta.join(", "));
  if (declared?.actions.length) segments.push("unverified declared actions " + [...new Set(declared.actions.map(item => item.action + (item.parameter_name ? " [" + item.parameter_name + "]" : "")))].slice(0, 6).join(", "));
  const device = Object.entries(declared?.metadata || {}).filter(([key]) => /:(?:Make|Model|Duration)$/.test(key));
  if (device.length) segments.push("unverified manifest metadata " + device.slice(0, 3).map(([key, values]) => key + "=" + JSON.stringify(values)).join(", "));
  return segments.join("; ");
}

export function provenanceOverview(result) {
  if (result.status === "no_embedded_manifest") return "no embedded C2PA manifest found (external provenance not fetched)";
  if (result.status !== "embedded_manifest_checked") return "embedded provenance verification unavailable";
  const failure = result.failure_codes;
  const observations = [];
  if (result.sdk_validation_state === "Invalid") observations.push("overall C2PA SDK state Invalid");
  if (result.success_codes.includes("claimSignature.validated") && !failure.includes("claimSignature.mismatch")) observations.push("active C2PA cryptographic claim-signature check passed");
  if (result.success_codes.some(code => /^(?:assertion\.dataHash|assertion\.bmffHash)\.match$/.test(code)) && !failure.some(code => /(?:dataHash|bmffHash)/.test(code))) observations.push("active C2PA asset-hash check passed");
  if (failure.includes("claimSignature.mismatch")) observations.push("C2PA claim signature verification failed");
  if (failure.some(code => /(?:dataHash|bmffHash).*mismatch/.test(code))) {
    const detail = result.failure_details?.find(item => /(?:dataHash|bmffHash).*mismatch/.test(item.code));
    observations.push("C2PA asset-binding validation reported an error" + (detail?.explanation ? " (" + JSON.stringify(detail.explanation) + ")" : ""));
  }
  if (failure.includes("signingCredential.expired")) observations.push("C2PA signing credential is expired");
  if (failure.includes("signingCredential.untrusted")) observations.push("C2PA signer is not trusted by the pinned trust list");
  const other = failure.filter(code => !["claimSignature.mismatch", "signingCredential.expired", "signingCredential.untrusted"].includes(code) && !/(?:dataHash|bmffHash).*mismatch/.test(code));
  if (other.length) observations.push("active C2PA checks report " + other.map(failureDescription).join(", "));
  const recorded = (result.declared_evidence?.ingredients || []).flatMap(item => item.recorded_validation_codes);
  if (recorded.includes("claimSignature.mismatch")) observations.push("manifest records an ingredient signature failure (historical status, not a fresh source-asset check)");
  const deltas = [...new Set((result.ingredient_deltas || []).flatMap(item => item.failure_codes))]
    .filter(code => code !== "signingCredential.untrusted" || !failure.includes(code));
  if (deltas.length) observations.push("current embedded-ingredient checks report " + deltas.map(failureDescription).join(", ") + " (SDK deltas, not original-asset checks)");
  const graph = result.declared_manifest_graph;
  if (graph) {
    const relations = Object.entries(graph.active_relationship_counts).map(([name, count]) => count + " " + JSON.stringify(name));
    observations.push("embedded provenance contains " + graph.embedded_manifest_count + " manifest(s); the active manifest declares " + graph.active_ingredient_count + " ingredient link(s)" + (relations.length ? " (" + relations.join(", ") + ")" : ""));
  }
  const actions = (result.declared_evidence?.actions || []).filter(item => item.action !== "c2pa.opened");
  if (actions.length) {
    const counted = new Map();
    for (const item of actions) {
      const name = item.action.replace(/^c2pa\./, "") + (item.parameter_name ? " (" + item.parameter_name + ")" : "");
      counted.set(name, (counted.get(name) || 0) + 1);
    }
    observations.push("creator-declared actions: " + [...counted].slice(0, 4).map(([name, count]) => JSON.stringify(name) + (count > 1 ? " (" + count + " declarations)" : "")).join(", "));
  }
  if (!observations.length) observations.push("embedded C2PA SDK state " + result.sdk_validation_state);
  return observations.join("; ");
}

// Plain-English descriptions of SDK observations; raw codes/details stay intact.
function failureDescription(code) {
  const descriptions = {
    "assertion.hashedURI.mismatch": "an assertion-hash mismatch",
    "ingredient.manifest.missing": "a missing referenced ingredient manifest",
    "claimSignature.mismatch": "a claim-signature mismatch",
    "signingCredential.untrusted": "a signer outside the pinned trust list",
  };
  return Object.hasOwn(descriptions, code) ? descriptions[code] : code;
}

export function provenanceFinding(result) {
  if (result.status === "no_embedded_manifest") return "Official C2PA SDK found no embedded manifest in the fetched bytes; this is not evidence of an authentic or fabricated scene, and external provenance was not fetched.";
  if (result.status === "embedded_manifest_checked") {
    const graph = result.declared_manifest_graph;
    const chain = graph ? "; declared chain contains " + graph.embedded_manifest_count + " embedded manifests and " + graph.ingredient_link_count + " ingredient links across the store; these are declarations, not independently verified original assets" : "";
    return provenanceSummary(result) + "; active success codes " + result.success_codes.join(", ") + chain + ". Signer declarations do not independently establish scene truth, and SDK state Valid does not imply a trusted signer or an error-free ingredient history.";
  }
  return "Embedded C2PA verification unavailable: " + (result.reason || result.status) + "; no provenance validity is inferred.";
}
