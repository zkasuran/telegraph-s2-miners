// Lossless selected-field lookup of DB-IP City Lite, November 2026 (CC BY 4.0).
// IP Geolocation by DB-IP https://db-ip.com/ ; source attribution accompanies answers.
import runsData from './city-runs.bin';
import indexBytes from './city-index.bin';
import recordBytes from './city-records.bin';
import stringBytes from './city-strings.bin';
import indexData from './city-meta.mjs';

async function inflate(bytes) {
  const compressed = new Response(bytes).body;
  return new Uint8Array(await new Response(compressed.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
const runs = new Uint8Array(runsData);
const view = new DataView(indexBytes);
const aliases = indexData.aliases.map(([depth, hi, lo]) => ({ depth, value: BigInt('0x' + hi) << 64n | BigInt('0x' + lo) }));
let names;
const recordCache = new Map();
const compressedRecords = new Uint8Array(recordBytes);
async function table(id) {
  const selected = Math.floor((id-1)/indexData.record_block_size);
  if (recordCache.has(selected)) return recordCache.get(selected);
  if (recordCache.size >= 8) recordCache.delete(recordCache.keys().next().value);
  const promise = inflate(compressedRecords.subarray(indexData.record_offsets[selected],indexData.record_offsets[selected+1])).then(bytes=>new DataView(bytes.buffer));
  recordCache.set(selected,promise);
  try { return await promise; }
  catch (error) { recordCache.delete(selected); throw error; }
}
const nameTable = () => names ||= inflate(stringBytes);
const decoder = new TextDecoder();
async function name(id) {
  const bytes = await nameTable(), data = new DataView(bytes.buffer);
  const count = data.getUint32(0,true), base = 4 + (count+1)*4;
  const start = data.getUint32(4+id*4,true), end = data.getUint32(8+id*4,true);
  return end > start ? decoder.decode(bytes.subarray(base+start,base+end)) : null;
}
const blockCache = new Map();
const blockAddress = i => view.getBigUint64(i * 24, true) << 64n | view.getBigUint64(i * 24 + 8, true);

async function block(i) {
  if (blockCache.has(i)) return blockCache.get(i);
  if (blockCache.size >= 16) blockCache.delete(blockCache.keys().next().value);
  const start = view.getUint32(i*24+16,true);
  const end = i+1<indexData.blocks ? view.getUint32((i+1)*24+16,true) : runs.length;
  const promise = inflate(runs.subarray(start,end));
  blockCache.set(i, promise);
  try { return await promise; }
  catch (error) { blockCache.delete(i); throw error; }
}

export async function cityLookup(address) {
  let value = address.value;
  if (address.version === 6) {
    for (const alias of aliases) {
      const shift = BigInt(128 - alias.depth);
      if (value >> shift === alias.value >> shift) {
        value = value >> BigInt(128 - alias.depth - 32) & 0xffffffffn;
        break;
      }
    }
  }
  let lo = 0, hi = indexData.blocks;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (blockAddress(mid) <= value) lo = mid + 1; else hi = mid;
  }
  const selected = lo - 1;
  if (selected < 0) return null;
  const bytes = await block(selected), count = view.getUint32(selected * 24 + 20, true);
  let at = 0;
  function integer() {
    let n = 0n, shift = 0n;
    for (let size = 0; size < 19; size++) {
      if (at >= bytes.length) throw new Error('Truncated city lookup block');
      const b = bytes[at++];
      n |= BigInt(b & 127) << shift;
      if (!(b & 128)) return n;
      shift += 7n;
    }
    throw new Error('Invalid city lookup integer');
  }
  let current = blockAddress(selected), id = Number(integer());
  for (let i = 1; i < count; i++) {
    current += integer();
    const next = Number(integer());
    if (current > value) break;
    id = next;
  }
  if (!id) return null;
  const data = await table(id), offset = ((id - 1) % indexData.record_block_size) * 24;
  if (offset + 24 > data.byteLength) throw new Error('City record out of bounds');
  const country = indexData.countries[data.getUint8(offset)];
  const cityID = data.getUint8(offset+1) | data.getUint8(offset+2) << 8 | data.getUint8(offset+3) << 16;
  const flags = data.getUint8(offset+6);
  return { country_code: country[0], country: country[1], city: await name(cityID),
    region: await name(indexData.region_offset + data.getUint16(offset+4, true)),
    latitude: flags & 1 ? data.getFloat64(offset+8, true) : null,
    longitude: flags & 2 ? data.getFloat64(offset+16, true) : null };
}
