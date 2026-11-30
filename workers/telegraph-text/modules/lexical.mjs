// Shared lexical units: preserve original offsets while comparing NFC/lowercase.
// Punctuation/whitespace are not lexical units; CJK scripts use character units.
// Script=Han also includes combining annotation marks. Those are attached
// marks, not independent character units or boundaries within another word.
const CJK = "(?=[\\p{L}\\p{N}])[\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Hangul}]";
// Canonical Hangul composition is L + V + optional T, or LV + T. Keep
// neighboring syllables separate while consuming the original composed unit.
// Only the 399 LV syllables can compose with a trailing conjoining jamo.
const HANGUL_LV = Array.from({ length: 399 }, (_, i) => String.fromCodePoint(0xac00 + 28 * i)).join("");
const HANGUL_COMPOSITION = `[\\u1100-\\u1112][\\u1161-\\u1175][\\u11a8-\\u11c2]?|[${HANGUL_LV}][\\u11a8-\\u11c2]`;
const LEXICAL_PATTERN = `(?:${HANGUL_COMPOSITION}|${CJK})\\p{M}*|(?!${CJK})[\\p{L}\\p{N}](?:(?!${CJK})[\\p{L}\\p{M}\\p{N}])*`;

export function* lexicalTokens(text) {
  // A Latin/number-starting word must not swallow following CJK characters.
  // Keep the existing single-character CJK branch and all non-CJK word rules.
  // Kana voicing marks and other combining marks belong to the original CJK
  // unit. Normalize after finding its full boundary, retaining every original
  // UTF-16 code unit in the evidence rather than dropping the combining mark.
  const re = new RegExp(LEXICAL_PATTERN, "gu");
  for (const m of text.matchAll(re)) {
    yield { value: m[0].normalize("NFC").toLowerCase(), start: m.index,
      end: m.index + m[0].length };
  }
}
