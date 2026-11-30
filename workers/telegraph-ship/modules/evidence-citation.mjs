// Only explicitly approved evidence URLs are metadata, never extra event dates.
// Unknown URLs and a citation belonging to another selected fact are declined.
export function separateEvidenceCitations(subject, approved) {
  if (typeof subject !== 'string') return null;
  const allowed = new Set(approved);
  const citations = [];
  let invalid = false;
  const text = subject.replace(/https?:\/\/[^\s<>"'`]+/gi, raw => {
    const url = raw.replace(/[)\]},.;:!?]+$/, '');
    if (!allowed.has(url)) {
      invalid = true;
      return raw;
    }
    citations.push(url);
    return raw.slice(url.length);
  });
  return invalid ? null : { subject: text, citations };
}
