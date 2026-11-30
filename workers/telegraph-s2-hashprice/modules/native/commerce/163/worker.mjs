// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
import { bounded, guarded, params, requireValue, text } from '../common.mjs';
export const HOST = 'scanme.nmap.org';
export const PORTS = Object.freeze([22, 80, 443, 9929, 31337]);
export const CONNECT_MS = 1800;
export const QUOTA_SQL = "INSERT INTO port_scan_quota(day, scans) VALUES (strftime('%Y-%m-%d', 'now'), 1) ON CONFLICT(day) DO UPDATE SET scans = scans + 1 WHERE scans < 3 RETURNING scans";
export async function audit(host, connectOne, now = Date.now()) {
  requireValue(text(host, 'host').toLowerCase() === HOST, 'target_not_authorized', 403);
  const observations = [];
  for (const port of PORTS) {
    const result = await bounded(connectOne(HOST, port, CONNECT_MS), CONNECT_MS + 250);
    requireValue(result && ['open', 'closed', 'unknown'].includes(result.state), 'invalid_connector_result', 502);
    observations.push({ port, state: result.state, evidence: result.evidence,
      observed_at: result.observed_at, elapsed_ms: result.elapsed_ms });
  }
  return { host: HOST, open_ports: observations.filter(x => x.state === 'open').map(x => x.port), observations,
    scope: 'TCP connect observations for five listed ports only; unknown is not closed; no vulnerability or daemon identification',
    as_of: new Date(now).toISOString(), permission_url: 'http://scanme.nmap.org/', source_kind: 'observed_authorized_tcp_connect' };
}
export async function handle(request, env, connector, now = Date.now()) {
  return guarded(async () => {
    const p = params(request, ['host']), host = text(p.get('host'), 'host').toLowerCase();
    requireValue(host === HOST, 'target_not_authorized', 403);
    requireValue(env.COMMERCE_DB?.withSession, 'persistent_scan_budget_not_bound', 503);
    const db = env.COMMERCE_DB.withSession('first-primary');
    const quota = await bounded(db.prepare(QUOTA_SQL).first());
    requireValue(quota && Number.isSafeInteger(quota.scans) && quota.scans >= 1 && quota.scans <= 3, 'daily_authorized_scan_limit', 429);
    return audit(host, connector, now);
  });
}
