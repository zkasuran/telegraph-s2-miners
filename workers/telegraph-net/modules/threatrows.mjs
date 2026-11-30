// Original bounded row validator; no I/O or per-domain JS objects.
import compiled from './threatrows.wasm';
const instance = new WebAssembly.Instance(compiled);
const encoder = new TextEncoder();
const LIMIT = 8 * 1024 * 1024;
export function validatedThreatRows(text) {
  if (typeof text !== 'string' || text.length > LIMIT) throw new Error('Invalid TIF size');
  const memory = instance.exports.memory;
  // Valid domains are ASCII; comments may be UTF-8. encodeInto supplies the exact
  // byte length and rejects a publication whose encoded bytes exceed the bound.
  const capacity = Math.min(LIMIT, text.length * 3);
  if (memory.buffer.byteLength < capacity) memory.grow(Math.ceil((capacity - memory.buffer.byteLength) / 65536));
  const { read, written } = encoder.encodeInto(text, new Uint8Array(memory.buffer, 0, capacity));
  if (read !== text.length) throw new Error('TIF encoded size limit exceeded');
  const count = instance.exports.validate(written);
  if (count < 0) throw new Error('Invalid TIF domain row');
  return count;
}
