// Restore the deployed task-handler chain while retaining the current shared entry.
import current from './entry.mjs';
import task from './dependencies-entry.mjs';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname.replace(/\/+$/, '') === '/task-quality')
      return task.fetch(request, env, ctx);
    return current.fetch(request, env, ctx);
  }
};
