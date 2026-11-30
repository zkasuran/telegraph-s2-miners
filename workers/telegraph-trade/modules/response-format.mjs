// Copyright (c) 2026 zkasuran. SPDX-License-Identifier: MIT
// Literal presentation directives only. The full event proposition is preserved.
import {statement} from './event-language.mjs';
const binary = '(?:yes\\s*(?:or|/)\\s*no)';
const directive = `(?:(?:answer|respond|reply)(?:\\s+only)?(?:\\s+(?:with|in))?\\s+(${binary}|JSON)(?:\\s+only)?|return(?:\\s+only)?\\s+(JSON)(?:\\s+only)?)`;
const prefix = new RegExp(`^${directive}\\s*:\\s*(.+)$`, 'i');
const suffix = new RegExp(`^(.+[?.!])\\s+${directive}[.!]?$`, 'i');
export function presentation(event) {
  if (typeof event !== 'string' || event.length > 300 || /[\x00-\x1f]/.test(event)) return null;
  let m, proposition, token;
  if ((m = event.trim().match(prefix))) { token = m[1] || m[2]; proposition = m[3]; }
  else if ((m = event.trim().match(suffix))) { proposition = m[1]; token = m[2] || m[3]; }
  else return null;
  // One complete literal envelope; no stacked instructions or omitted conditions.
  if (prefix.test(proposition) || suffix.test(proposition) ||
      (!/^(?:Did|Has|Was|Were|Will|Who|What|Is it true that|Resolve|Verify|Determine|Check|True or false:)\s/i.test(proposition) && !statement(proposition))) return null;
  return {proposition, format: token.toLowerCase() === 'json' ? 'json' : 'yes-no'};
}
