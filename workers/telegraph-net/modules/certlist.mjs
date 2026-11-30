// CERT's documented active-only TXT representation, validated before membership use.
// No security labels are inferred; this parses the publisher's domain records only.
export function activeTextDomains(text) {
  if (typeof text !== "string" || !text.length || text.length > 20 * 1024 * 1024) {
    throw new Error("Empty or oversized warning list");
  }
  let count = 0;
  for (let start = 0; start < text.length;) {
    let end = text.indexOf("\n", start);
    if (end < 0) end = text.length;
    const line = text.slice(start, end).replace(/\r$/, "").replace(/\.$/, "");
    start = end + 1;
    // Reject error documents, metadata, whitespace and malformed domain rows.
    if (!line || line.length > 253 || !/^[a-z0-9_-]+(?:\.[a-z0-9_-]+)+$/i.test(line) ||
        line.split(".").some(label => label.length > 63)) {
      throw new Error("Malformed active warning-list domain");
    }
    count++;
  }
  if (!count) throw new Error("Empty warning list");
  const normalized = text.toLowerCase().replace(/\.?(?:\r\n|\n)/g, "\n").replace(/\.$/, "");
  const compact = "\n" + normalized + (normalized.endsWith("\n") ? "" : "\n");
  return { compact, count, hosts: { has: host => compact.includes("\n" + host + "\n") } };
}
