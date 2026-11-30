// Canonical non-witness encoding of public Esplora coinbase JSON.
// Adapted from this team's generation-10 coinbase.mjs, not a rival miner.
const requireValue = (ok, code) => { if (!ok) throw new Error(code); };
export function serializedCoinbase(tx) {
  requireValue(tx && /^[a-f0-9]{64}$/.test(tx.txid), 'invalid_coinbase_identity');
  requireValue(Number.isInteger(tx.version) && tx.version >= -2147483648 && tx.version <= 4294967295, 'invalid_coinbase_version');
  requireValue(Number.isInteger(tx.locktime) && tx.locktime >= 0 && tx.locktime <= 4294967295, 'invalid_coinbase_locktime');
  requireValue(Array.isArray(tx.vin) && tx.vin.length === 1 && tx.vin[0].is_coinbase === true, 'not_coinbase');
  requireValue(Array.isArray(tx.vout) && tx.vout.length > 0 && tx.vout.length <= 10000, 'invalid_coinbase_outputs');
  const vin = tx.vin[0];
  requireValue(vin.txid === '0'.repeat(64) && vin.vout === 4294967295, 'not_coinbase');
  requireValue(Number.isInteger(vin.sequence) && vin.sequence >= 0 && vin.sequence <= 4294967295, 'invalid_coinbase_sequence');
  const number = (n, size) => {
    const b = new Uint8Array(size); let v = BigInt.asUintN(size * 8, BigInt(n));
    for (let i = 0; i < size; i++) { b[i] = Number(v & 255n); v >>= 8n; }
    return b;
  };
  const variable = n => n < 253 ? number(n, 1) : n <= 65535 ? new Uint8Array([253, ...number(n, 2)]) : new Uint8Array([254, ...number(n, 4)]);
  const script = text => {
    requireValue(typeof text === 'string' && text.length <= 262144 && /^(?:[a-f0-9]{2})*$/.test(text), 'invalid_coinbase_script');
    const b = text.length ? Uint8Array.from(text.match(/../g), x => parseInt(x, 16)) : new Uint8Array();
    return [variable(b.length), b];
  };
  const chunks = [number(tx.version, 4), number(1, 1), new Uint8Array(32), number(vin.vout, 4), ...script(vin.scriptsig), number(vin.sequence, 4), variable(tx.vout.length)];
  for (const out of tx.vout) {
    requireValue(Number.isSafeInteger(out.value) && out.value >= 0 && out.value <= 2100000000000000, 'invalid_coinbase_value');
    chunks.push(number(out.value, 8), ...script(out.scriptpubkey));
  }
  chunks.push(number(tx.locktime, 4));
  const size = chunks.reduce((sum, b) => sum + b.length, 0);
  requireValue(size <= 131072, 'invalid_coinbase_length');
  const bytes = new Uint8Array(size); let at = 0;
  for (const b of chunks) { bytes.set(b, at); at += b.length; }
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}
