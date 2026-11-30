// SPDX-License-Identifier: MIT
// Select a complete published human caption for a narrow object-count request.
import { fromCoco as originalCoco, cocoImage, cocoSummary } from "./coco-evidence.js";
import { COUNT_REFERENCES } from "./coco-count-index.js";
export { cocoImage, cocoSummary } from "./coco-evidence.js";

const SOURCE = "https://s3.amazonaws.com/images.cocodataset.org/annotations/annotations_trainval2017.zip";
const INSTANCE_HASH = "e8c7f7908f1d7278341fae127d0da654f102f11bd7b21d8aeefa635b8c810b6f";
const ANIMALS = Object.freeze({birds: "bird", cats: "cat", dogs: "dog", horses: "horse", sheep: "sheep",
  cows: "cow", elephants: "elephant", bears: "bear", zebras: "zebra", giraffes: "giraffe"});

export function countCategory(q, imageUrl) {
  const question = q?.get("question");
  if (typeof question !== "string" || question.length > 16000) return null;
  // Remove only this verified image's literal URL. Another URL, extra clause,
  // regional qualifier, comparison, negation or multiple object query fails closed.
  const text = question.replace(imageUrl, "").trim().replace(/\s+/g, " ");
  const match = text.match(/^how many (birds|cats|dogs|horses|sheep|cows|elephants|bears|zebras|giraffes) (?:are (?:there )?in (?:this|the) (?:image|picture|photo)|are there)[?.!]?$/i);
  return match ? ANIMALS[match[1].toLowerCase()] : null;
}

export async function fromCoco(url, q) {
  // Original verifier enforces exact indexed URL, ETag, size, MIME, actual MD5
  // and SHA-256 with its existing bounded one-hour isolate cache.
  const evidence = await originalCoco(url);
  if (!evidence) return evidence;
  const category = countCategory(q, url.href);
  if (!category) return evidence;
  const image = cocoImage(url);
  const reference = COUNT_REFERENCES[image.id]?.[category];
  if (!reference) return evidence;
  const selected = image.row[7].find(([id]) => id === reference.caption_annotation_id);
  if (!selected || reference.caption_annotation_ids.length < 2 ||
      reference.instance_annotation_ids.length !== reference.annotated_instances) return evidence;
  return { ...evidence, caption: selected[1],
    other_annotation_ids: image.row[7].filter(([id]) => id !== selected[0]).map(([id]) => id),
    modification_notice: "Human caption copied verbatim, including source spelling and whitespace. For this recognized object-count question, primary publisher order is restricted to captions with an explicit requested-category count supported by at least two human captions and separate noncrowd human instance annotations. All parsed explicit count references agree. No scene facts generated or source text rewritten.",
    count_reference: { category, ...reference,
      source_kind: "dataset", description_source_url: SOURCE,
      archive_member: "annotations/instances_val2017.json", description_source_sha256: INSTANCE_HASH,
      text_license: "CC BY 4.0", text_license_url: "https://creativecommons.org/licenses/by/4.0/",
      scope: "Count of published noncrowd human instance annotations corroborated by human captions; not new pixel analysis or a guarantee of exhaustive scene labeling." },
    sources: evidence.sources.map(source => ({ ...source,
      annotation_id: selected[0], raw_description: selected[1] })) };
}
