// SPDX-License-Identifier: MIT
// Google's documented virtual-host and path endpoints identify the same object.
// Reuse the deployed exact-record/generation/hash verifier without changing text.
import { fromDocci as previousDocci, docciImage } from "./docci-evidence.js";
export { docciSummary } from "./docci-evidence.js";

export function docciVirtualUrl(url) {
  if (url.protocol !== "https:" || url.hostname !== "docci.storage.googleapis.com" || url.username || url.password || url.port || url.hash) return null;
  // Only official, whole-frame thumbnails in the existing public source index.
  // Query/generation validation is delegated to the identical deployed matcher.
  if (!/^\/thumbnails\/(?:train|test|qual_dev|qual_test)_\d{5}\.jpg$/.test(url.pathname)) return null;
  const canonical = new URL(url.href);
  canonical.hostname = "storage.googleapis.com";
  canonical.pathname = "/docci" + url.pathname;
  return docciImage(canonical) ? canonical : null;
}

export async function fromDocci(url) {
  if (url.hostname !== "docci.storage.googleapis.com") return previousDocci(url);
  const canonical = docciVirtualUrl(url);
  return canonical ? previousDocci(canonical) : null;
}
