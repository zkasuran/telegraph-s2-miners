// Bound actual RPC request starts, including simultaneous token assessments.
// Network response time counts toward the interval; retries use the same gate.
export function createRpcStartGate({interval = 250, now = Date.now,
  sleep = ms => new Promise(resolve => setTimeout(resolve, ms))} = {}) {
  const providers = new Map();
  return async function pace(endpoint, deadline) {
    let state = providers.get(endpoint);
    if (!state) {
      state = {tail: Promise.resolve(), lastStart: null};
      providers.set(endpoint, state);
    }
    const turn = state.tail.then(async () => {
      const wait = state.lastStart === null ? 0 : Math.max(0, state.lastStart + interval - now());
      if (now() + wait >= deadline) throw new Error('Public-evidence deadline exceeded while pacing RPC');
      if (wait) await sleep(wait);
      if (now() >= deadline) throw new Error('Public-evidence deadline exceeded while pacing RPC');
      state.lastStart = now();
    });
    // A timed-out queued caller must not poison the endpoint for later callers.
    state.tail = turn.catch(() => {});
    await turn;
  };
}
