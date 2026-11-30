// SPDX-License-Identifier: MIT
// Google's object selfLink/mediaLink can use www.googleapis.com. Resolve only
// the same generation-pinned public DOCCI objects as the existing verifier.
import { fromDocci as previousDocci } from "./docci-virtual-evidence.js";
import { docciImage } from "./docci-evidence.js";
export { docciSummary } from "./docci-virtual-evidence.js";

export function docciJsonHostUrl(url) {
  if (url.protocol !== "https:" || url.hostname !== "www.googleapis.com" || url.username || url.password || url.port || url.hash) return null;
  // Never normalize arbitrary Google APIs or path-style/cropped image objects.
  if (!/^\/(?:download\/)?storage\/v1\/b\/docci\/o\/thumbnails%2[fF](?:train|test|qual_dev|qual_test)_\d{5}\.jpg$/.test(url.pathname)) return null;
  const canonical = new URL(url.href);
  canonical.hostname = "storage.googleapis.com";
  return docciImage(canonical) ? canonical : null;
}

export async function fromDocci(url) {
  if (url.hostname !== "www.googleapis.com") return previousDocci(url);
  const canonical = docciJsonHostUrl(url);
  return canonical ? previousDocci(canonical) : null;
}
