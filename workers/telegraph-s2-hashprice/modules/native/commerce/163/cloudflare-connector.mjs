// SPDX-License-Identifier: LicenseRef-zkasuran-SAND-1.0
import { connect } from 'cloudflare:sockets';
import { HOST } from './worker.mjs';
import { requireValue } from '../common.mjs';

export function createConnector(dial = connect) {
 return async function connectOne(host, port, timeoutMs) {
  requireValue(host === HOST, 'target_not_authorized', 403);
  const start = Date.now();
  const socket = dial({ hostname: host, port }, { secureTransport: 'off' });
  socket.closed.catch(() => {});
  let timer;
  try {
    const state = await Promise.race([
      socket.opened.then(() => 'open', () => 'unknown'),
      new Promise(resolve => { timer = setTimeout(() => resolve('unknown'), timeoutMs); }),
    ]);
    return { state, evidence: state === 'open' ? 'TCP connection established' : 'runtime failure or timeout; closed state not inferred',
      observed_at: new Date(start).toISOString(), elapsed_ms: Date.now() - start };
  } finally {
    clearTimeout(timer);
    await socket.close().catch(() => {});
  }
 };
}
export const connectOne = createConnector();
