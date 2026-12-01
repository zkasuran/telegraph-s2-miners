import worker from "../../lib/mix.mjs";
import { run } from "../../lib/adapt.mjs";
export const config = { maxDuration: 30 };
export default (req, res) => run((r) => worker.fetch(r), req, res);
