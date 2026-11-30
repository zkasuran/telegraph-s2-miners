// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
import { Refusal } from './transport/worker.mjs';
export const DB_NOW = "CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)";
export const LEASE_KEY = 'lichess-global';
export const LEASE_TTL_MS = 90000;
export const WHOLE_CALL_MS = 12000;
export const D1_DEADLINE_MS = 6000;
export const ACQUIRE_SQL = `INSERT INTO source_lease(lease_key, owner, expires_at, blocked_until)
 VALUES (?, ?, ${DB_NOW} + ?, 0)
 ON CONFLICT(lease_key) DO UPDATE SET owner=excluded.owner, expires_at=excluded.expires_at
 WHERE source_lease.expires_at <= ${DB_NOW} AND source_lease.blocked_until <= ${DB_NOW}
 RETURNING owner, expires_at`;
export const RELEASE_SQL = 'UPDATE source_lease SET owner=NULL, expires_at=0 WHERE lease_key=? AND owner=?';
export const COOLDOWN_SQL = `UPDATE source_lease SET blocked_until=MAX(blocked_until, ${DB_NOW} + ?, ?)
 WHERE lease_key=? AND owner=? RETURNING blocked_until`;
async function deadline(task, ms) {
  let timer;
  try { return await Promise.race([task, new Promise((_, reject) => { timer = setTimeout(() => reject(new Refusal('persistent_source_deadline', 504)), ms); })]); }
  finally { clearTimeout(timer); }
}
export function retryWindow(value) {
  if (typeof value !== 'string' || !value.trim()) return { duration: 60000, absolute: 0 };
  value = value.trim();
  if (/^\d+$/.test(value)) {
    const seconds = Number(value);
    return { duration: Number.isSafeInteger(seconds * 1000) ? Math.max(60000, seconds * 1000) : 0,
      absolute: Number.isSafeInteger(seconds * 1000) ? 0 : Number.MAX_SAFE_INTEGER };
  }
  const at = Date.parse(value);
  return { duration: 60000, absolute: Number.isSafeInteger(at) ? Math.max(0, at) : 0 };
}
export async function withSportsLease(db, call) {
  if (!db?.withSession) throw new Refusal('persistent_sports_database_not_bound', 503);
  const session = db.withSession('first-primary'), owner = crypto.randomUUID();
  const lease = await deadline(session.prepare(ACQUIRE_SQL).bind(LEASE_KEY, owner, LEASE_TTL_MS).first(), D1_DEADLINE_MS);
  if (!lease || lease.owner !== owner) throw new Refusal('global_lichess_busy_or_cooldown', 429);
  // A fresh acquire can take at most D1_DEADLINE_MS, leaving more than the full
  // upstream deadline. No release on uncertain timeout or cooldown write failure.
  let settled = false, cooldownSaved = true;
  const guard = { busy: false, blockedUntil: 0, async onRateLimit(value) {
    cooldownSaved = false;
    const window = retryWindow(value);
    const saved = await deadline(session.prepare(COOLDOWN_SQL).bind(window.duration, window.absolute, LEASE_KEY, owner).first(), D1_DEADLINE_MS);
    if (!saved) throw new Refusal('persistent_cooldown_not_saved', 503);
    cooldownSaved = true;
  } };
  const task = Promise.resolve().then(() => call(guard)).finally(() => { settled = true; });
  try { return await deadline(task, WHOLE_CALL_MS); }
  finally {
    if (settled && cooldownSaved) await deadline(session.prepare(RELEASE_SQL).bind(LEASE_KEY, owner).run(), D1_DEADLINE_MS);
  }
}
