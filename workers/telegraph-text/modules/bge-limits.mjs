// BAAI bge-base-en-v1.5 uses uncased BERT WordPiece (MIT upstream vocabulary).
// Preserve the previous ASCII and short UTF-8 policies. Longer mixed prose uses
// a per-chunk bound; source text is never normalized or rewritten for inference.
import { VOCAB, TOKENIZER_SHA256 } from "./bge-vocab.mjs";

function wordPieces(word) {
  if (word.length > 100) return 1; // upstream WordPiece max_input_chars_per_word
  let start = 0;
  let count = 0;
  while (start < word.length) {
    let end = word.length;
    while (end > start && !VOCAB.has((start ? "##" : "") + word.slice(start, end))) end--;
    if (end === start) return 1; // the entire word becomes the single [UNK]
    count++;
    start = end;
  }
  return count;
}

function punctuationBound(text) {
  let count = 2;
  for (const chunk of text.split(/[ \t\r\n]+/)) {
    // BERT necessarily isolates Unicode punctuation (category P). This lets
    // typographic quotes/dashes stop making the adjacent ASCII word byte-bounded.
    // Retain byte bounds for the punctuation and all other non-ASCII segments;
    // do not split on controls or marks that normalization could remove/join.
    for (const segment of chunk.split(/([\p{P}])/u)) {
      if (/^[\x20-\x7e]*$/.test(segment)) {
        const words = segment.toLowerCase().match(/[a-z0-9]+|[^a-z0-9\s]/g) || [];
        for (const word of words) count += wordPieces(word);
      } else {
        count += new TextEncoder().encode(segment).length;
      }
    }
  }
  return count;
}

export function bgeInputLimit(text) {
  const bytes = new TextEncoder().encode(text).length;
  if (!/^[\x20-\x7e\t\r\n]*$/.test(text)) {
    if (bytes <= 500) return { allowed: true, bytes, token_upper_bound: bytes + 2,
      token_limit_method: "conservative_utf8_bytes", tokenizer_sha256: TOKENIZER_SHA256 };
    // Only split on ASCII whitespace that BERT necessarily treats as a boundary.
    // Do not split on other Unicode whitespace/control characters: BERT can remove
    // them and join adjacent letters. Non-ASCII/non-printable chunks retain the
    // existing conservative UTF-8-byte bound for that entire chunk. BERT's
    // lowercasing, canonical decomposition and accent stripping do not leave
    // more tokenizable code points than these UTF-8 bytes. WordPiece consumes at
    // least one code point per token; added special tokens can only reduce this.
    // Thus summing the chunk bounds plus CLS/SEP cannot undercount the input.
    let count = 2;
    for (const chunk of text.split(/[ \t\r\n]+/)) {
      if (/^[\x20-\x7e]*$/.test(chunk)) {
        const words = chunk.toLowerCase().match(/[a-z0-9]+|[^a-z0-9\s]/g) || [];
        for (const word of words) count += wordPieces(word);
      } else {
        count += new TextEncoder().encode(chunk).length;
      }
    }
    // Previously accepted inputs retain their exact limits and metadata. Only
    // retry a rejected, in-cap passage with this tighter conservative bound.
    if (text.length <= 8000 && count > 512) count = Math.min(count, punctuationBound(text));
    return { allowed: text.length <= 8000 && count <= 512, bytes, token_upper_bound: count,
      token_limit_method: "mixed_ascii_wordpiece_utf8_upper_bound", tokenizer_sha256: TOKENIZER_SHA256 };
  }
  // BERT separates all ASCII punctuation, lowercases letters, and adds CLS/SEP.
  // Added tokens such as literal [MASK] are counted as their individual pieces;
  // this overestimates their one-token representation, never underestimates it.
  const words = text.toLowerCase().match(/[a-z0-9]+|[^a-z0-9\s]/g) || [];
  let count = 2;
  for (const word of words) count += wordPieces(word);
  return { allowed: text.length <= 8000 && count <= 512, bytes, token_upper_bound: count,
    token_limit_method: "ascii_wordpiece_upper_bound", tokenizer_sha256: TOKENIZER_SHA256 };
}
