// Version 4: preserve the downloaded v3 handler and add explicit trace-row input.
import {cloudUsage as version3} from "./cloud-v3.mjs";
import {traceUsage} from "./trace.mjs";
export async function cloudUsage(q, fetcher = fetch) {
  return traceUsage(q) || await version3(q, fetcher);
}
