// RFC 8484 GET queries and bounded RFC 1035 response decoding. No inferred threat labels.
export function dnsQuery(host, type = "A") {
  const labels = host.split(".");
  if (!labels.length || host.length > 253 || labels.some(s => !s.length || s.length > 63 || !/^[a-z0-9_-]+$/i.test(s))) {
    throw new Error("Invalid DNS wire hostname");
  }
  if (!["A", "AAAA"].includes(type)) throw new Error("Unsupported DNS question type");
  const bytes = [0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0];
  for (const label of labels) bytes.push(label.length, ...new TextEncoder().encode(label));
  bytes.push(0, 0, type === "A" ? 1 : 28, 0, 1);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function parseDnsMessage(buffer, host, type = "A") {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 12 || bytes.length > 65535) throw new Error("Invalid DNS message size");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  function requireBytes(at, length) {
    if (at < 0 || length < 0 || at + length > bytes.length) throw new Error("Truncated DNS message");
  }
  function name(at) {
    let cursor = at, end = null, size = 1;
    const labels = [], seen = new Set();
    for (let steps = 0; steps < 128; steps++) {
      requireBytes(cursor, 1);
      if (seen.has(cursor)) throw new Error("DNS compression loop");
      seen.add(cursor);
      const n = bytes[cursor++];
      if ((n & 0xc0) === 0xc0) {
        requireBytes(cursor, 1);
        const pointer = ((n & 0x3f) << 8) | bytes[cursor++];
        if (end === null) end = cursor;
        cursor = pointer;
        continue;
      }
      if (n & 0xc0) throw new Error("Unsupported DNS label encoding");
      if (!n) return { value: labels.join(".").toLowerCase(), end: end ?? cursor };
      requireBytes(cursor, n);
      size += n + 1;
      if (size > 255) throw new Error("DNS name exceeds size limit");
      labels.push(String.fromCharCode(...bytes.subarray(cursor, cursor + n)));
      cursor += n;
    }
    throw new Error("DNS compression limit exceeded");
  }
  const flags = view.getUint16(2), qd = view.getUint16(4);
  const counts = [view.getUint16(6), view.getUint16(8), view.getUint16(10)];
  if (view.getUint16(0) !== 0 || !(flags & 0x8000) || (flags & 0x7a00) || qd !== 1 ||
      counts.reduce((a, b) => a + b, 0) > 512) throw new Error("Invalid DNS response header");
  const question = name(12);
  let at = question.end;
  requireBytes(at, 4);
  const expectedType = type === "A" ? 1 : type === "AAAA" ? 28 : 0;
  if (question.value !== host || !expectedType || view.getUint16(at) !== expectedType || view.getUint16(at + 2) !== 1) {
    throw new Error("DNS question mismatch");
  }
  at += 4;
  const answer = [], errors = [];
  let extendedRcode = 0, optSeen = false;
  for (let section = 0; section < 3; section++) {
    for (let i = 0; i < counts[section]; i++) {
      const owner = name(at); at = owner.end;
      requireBytes(at, 10);
      const recordType = view.getUint16(at), cls = view.getUint16(at + 2);
      const ttl = view.getUint32(at + 4), length = view.getUint16(at + 8);
      at += 10; requireBytes(at, length);
      const end = at + length;
      if (recordType === 41) {
        if (section !== 2 || owner.value !== "" || optSeen || ((ttl >>> 16) & 0xff)) throw new Error("Invalid EDNS record");
        optSeen = true; extendedRcode = ttl >>> 24;
        for (let option = at; option < end;) {
          if (option + 4 > end) throw new Error("Truncated EDNS option");
          const code = view.getUint16(option), size = view.getUint16(option + 2);
          option += 4;
          if (option + size > end) throw new Error("Truncated EDNS data");
          if (code === 15) {
            if (size < 2) throw new Error("Invalid extended DNS error");
            errors.push({ code: view.getUint16(option), text: new TextDecoder().decode(bytes.subarray(option + 2, option + size)).slice(0, 256) });
          }
          option += size;
        }
      } else if (section === 0 && cls === 1) {
        let data;
        if (recordType === 1) {
          if (length !== 4) throw new Error("Invalid A record");
          data = [...bytes.subarray(at, end)].join(".");
        } else if (recordType === 28) {
          if (length !== 16) throw new Error("Invalid AAAA record");
          data = Array.from({ length: 8 }, (_, j) => view.getUint16(at + j * 2).toString(16)).join(":");
        } else if (recordType === 5) {
          const target = name(at);
          if (target.end !== end) throw new Error("Invalid CNAME record");
          data = target.value;
        }
        // Retain other answer TTLs too: a cache must not outlive a chain record.
        answer.push({ name: owner.value, type: recordType, TTL: ttl, ...(data === undefined ? {} : { data }) });
      }
      at = end;
    }
  }
  if (at !== bytes.length) throw new Error("Trailing DNS data");
  return { Status: (extendedRcode << 4) | (flags & 15), TC: false,
    Question: [{ name: host, type: expectedType }], Answer: answer,
    authority_count: counts[1], extended_errors: errors };
}
