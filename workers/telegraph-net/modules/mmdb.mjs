// Minimal bounded MaxMind DB reader. Format: https://maxmind.github.io/MaxMind-DB/
const text = new TextDecoder();

export class MMDB {
  constructor(bytes) {
    this.bytes = bytes;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    this.base = 0;
    const marker = [0xab, 0xcd, 0xef, ...new TextEncoder().encode('MaxMind.com')];
    let at = -1;
    for (let i = bytes.length - marker.length; i >= Math.max(0, bytes.length - 131072); i--) {
      if (marker.every((v, j) => bytes[i + j] === v)) { at = i + marker.length; break; }
    }
    if (at < 0) throw new Error('MMDB metadata marker missing');
    this.metadata = this.decode(at)[0];
    this.count = this.metadata.node_count;
    this.bits = this.metadata.record_size;
    if (![24, 28, 32].includes(this.bits) || !(this.count > 0)) throw new Error('Invalid MMDB tree');
    this.nodeBytes = this.bits / 4;
    this.treeSize = this.count * this.nodeBytes;
    this.base = this.treeSize + 16;
  }
  uint(at, n) {
    if (at < 0 || at + n > this.bytes.length) throw new Error('MMDB read out of bounds');
    let value = 0;
    for (let i = 0; i < n; i++) value = value * 256 + this.bytes[at + i];
    return value;
  }
  decode(at, depth = 0) {
    if (depth > 64 || at < 0 || at >= this.bytes.length) throw new Error('Invalid MMDB value');
    const ctrl = this.bytes[at++];
    let type = ctrl >>> 5;
    if (type === 1) {
      const n = ((ctrl >>> 3) & 3) + 1;
      const offset = n === 4 ? this.uint(at, n) :
        (ctrl & 7) * 2 ** (n * 8) + this.uint(at, n) + [0, 0, 2048, 526336][n];
      return [this.decode(this.base + offset, depth + 1)[0], at + n];
    }
    if (type === 0) type = this.bytes[at++] + 7;
    let size = ctrl & 31;
    if (size === 29) { size = 29 + this.uint(at, 1); at++; }
    else if (size === 30) { size = 285 + this.uint(at, 2); at += 2; }
    else if (size === 31) { size = 65821 + this.uint(at, 3); at += 3; }
    if (type === 7 || type === 11) {
      if (size > 10000) throw new Error('Oversized MMDB collection');
      const value = type === 7 ? {} : [];
      for (let i = 0; i < size; i++) {
        if (type === 7) {
          const [key, next] = this.decode(at, depth + 1); at = next;
          const [v, end] = this.decode(at, depth + 1); at = end;
          value[key] = v;
        } else {
          const [v, end] = this.decode(at, depth + 1); at = end; value.push(v);
        }
      }
      return [value, at];
    }
    if (type === 14) return [Boolean(size), at];
    if (at + size > this.bytes.length) throw new Error('Truncated MMDB value');
    let value;
    if (type === 2) value = text.decode(this.bytes.subarray(at, at + size));
    else if ([5, 6, 9, 10].includes(type)) value = this.uint(at, size);
    else if (type === 8) { value = this.uint(at, size); if (size === 4 && value >= 2 ** 31) value -= 2 ** 32; }
    else if (type === 3 && size === 8) value = this.view.getFloat64(at);
    else if (type === 15 && size === 4) value = this.view.getFloat32(at);
    else if (type === 4) value = this.bytes.slice(at, at + size);
    else throw new Error(`Unsupported MMDB type ${type}`);
    return [value, at + size];
  }
  branch(node, bit) {
    const at = node * this.nodeBytes;
    if (this.bits === 24) return this.uint(at + bit * 3, 3);
    if (this.bits === 32) return this.uint(at + bit * 4, 4);
    return bit === 0 ? this.uint(at, 3) + (this.bytes[at + 3] >>> 4) * 2 ** 24 :
      this.uint(at + 4, 3) + (this.bytes[at + 3] & 15) * 2 ** 24;
  }
  lookup(address) {
    const bits = this.metadata.ip_version === 6 ? 128 : 32;
    if (bits === 32 && address.version === 6) return null;
    let node = 0, consumed = 0;
    for (; consumed < bits && node < this.count; consumed++) {
      const bit = Number((address.value >> BigInt(bits - consumed - 1)) & 1n);
      node = this.branch(node, bit);
    }
    if (node <= this.count) return null;
    const prefixLength = consumed - (bits === 128 && address.version === 4 ? 96 : 0);
    return { record: this.decode(node - this.count + this.treeSize)[0], prefix_length: Math.max(0, prefixLength) };
  }
}

export async function fromGzipBase64(encoded) {
  // Avoid Uint8Array.from(string), whose iterator creates a large temporary
  // collection in memory-constrained Worker isolates.
  let binary = atob(encoded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  binary = null;
  const stream = new Response(bytes).body.pipeThrough(new DecompressionStream('gzip'));
  return new MMDB(new Uint8Array(await new Response(stream).arrayBuffer()));
}
