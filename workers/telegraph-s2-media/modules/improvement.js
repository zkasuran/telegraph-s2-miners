import { ingredientSummary } from "./ingredient-history.js";
// Source-derived explanations; cryptographic integrity is not scene authenticity.
const bounded = value => typeof value === "string"
  ? value.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 100) : "";

export function assetSummary(result, metadata, byteLength) {
  const format = metadata.format === "image/jpeg" ? "JPEG" : metadata.format === "image/webp" ? "WebP" : "PNG";
  const dimensions = Number.isInteger(metadata.width) && metadata.width > 0 &&
    Number.isInteger(metadata.height) && metadata.height > 0
    ? `, ${metadata.width} × ${metadata.height} stored pixels` : "";
  const details = [`Inspected ${format}${dimensions} (${byteLength} bytes)`];
  const display = metadata.display;
  if (display?.orientation_state === "EXIF_DECLARED_ONLY" && metadata.exif.orientation !== 1) {
    let detail = `unsigned EXIF orientation ${metadata.exif.orientation} declares ${display.transform.replaceAll("_", " ")}`;
    if (display.width && display.height) detail += ` with ${display.width} × ${display.height} display pixels`;
    details.push(detail);
  } else if (display?.orientation_state === "INVALID") {
    details.push("unsigned EXIF orientation is invalid, so display orientation is unspecified");
  }
  const provenance = result.c2pa;
  // The SDK reports a declared external location separately from invalid credentials.
  // Preserve it as evidence only: neither fetch nor endorse the untrusted reference.
  if (provenance?.present === null && typeof provenance.error === "string") {
    const remote = /^C2pa\(RemoteManifestUrl\(("(?:[^"\\]|\\.)*")\)\)$/.exec(provenance.error);
    if (remote) {
      try {
        const uri = JSON.parse(remote[1]);
        if (typeof uri === "string" && uri.length <= 2048 && !/[\u0000-\u001f\u007f]/.test(uri)) {
          provenance.remote_manifest = { uri, state: "DECLARED_ONLY", fetched: false, validated: false };
          result.summary = "Inconclusive: the image declares a remote Content Credentials manifest; that manifest was not fetched or validated, so the reference does not establish authenticity or manipulation.";
        }
      } catch {
        // An unparseable diagnostic remains an ordinary unvalidated-record finding.
      }
    }
  }
  if (provenance?.present === true) {
    details.push(...ingredientSummary(provenance.ingredient_history));
    // Report separate checks even when the signature and binding disagree.
    const states = { VERIFIED: "verified", CONTRADICTED: "failed", INSUFFICIENT: "not established" };
    details.push(`claim signature ${states[provenance.signature] || "not established"}`);
    details.push(`asset hash ${states[provenance.binding] || "not established"}`);
    const failures = [...new Set((provenance.failures || [])
      .map(f => f.code).filter(code => typeof code === "string" && /^[a-zA-Z][\w.-]{0,99}$/.test(code)))];
    if (failures.length) details.push(`validation findings: ${failures.slice(0, 4).join(", ")}`);
    const intact = provenance.signature === "VERIFIED" && provenance.binding === "VERIFIED" &&
      !failures.includes("assertion.hashedURI.mismatch");
    if (intact) {
      const signer = bounded(provenance.signer?.issuer);
      if (signer) details.push(`signer certificate issuer: ${signer}`);
      const actions = [...new Set((provenance.declarations || [])
        .filter(d => d.state === "SIGNER_DECLARED" && /^c2pa\.[a-z0-9_.-]{1,64}$/.test(d.action))
        .map(d => d.action))].slice(0, 4);
      if (actions.length) details.push(`active signer-declared actions: ${actions.join(", ")}`);
      const types = [...new Set((provenance.declarations || [])
        .filter(d => d.state === "SIGNER_DECLARED")
        .map(d => bounded(d.digital_source_type)).filter(Boolean))].slice(0, 2);
      if (types.length) details.push(`signer-declared digital source types: ${types.join(", ")}`);
    }
  } else if (provenance?.present === false) {
    // EXIF is editable, so never use it to infer a camera origin or authentic scene.
    const declared = [metadata.exif?.model, metadata.exif?.software].map(bounded).filter(Boolean);
    if (declared.length) details.push(`unsigned EXIF declares ${declared.join(" / ")}`);
  }
  return result.summary + " " + details.join("; ") + ".";
}

export function retrievalFailure(url, stage, response, error) {
  const reason = String(error?.message || error).replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 256);
  return {
    type: "retrieval", state: "FAILED", stage, source_url: url.href, method: "GET",
    upstream_status: response?.status ?? null,
    upstream_content_type: response?.headers.get("content-type") ?? null,
    upstream_declared_content_length: response?.headers.get("content-length") ?? null,
    reason, fetched_at: new Date().toISOString(), bytes_inspected_for_c2pa: false,
    redirects_followed: false
  };
}
