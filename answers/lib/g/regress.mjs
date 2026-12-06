// REGRESSION_VERIFY: test262-fyi/data engine comparisons are measured from the pinned data files, other change reviews are written by the model.
import { getJson, cached, UA } from "../util.mjs";
import { makeRoute, S, B, L, E, clip } from "../engine.mjs";

const RAW = "https://raw.githubusercontent.com/test262-fyi/data";
async function fetchJson(url) {
  return cached(`t262:${url}`, 6 * 3600e3, async () => {
    const r = await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(12000) });
    if (!r.ok) throw Object.assign(new Error(`http ${r.status}`), { status: r.status });
    return r.json();
  });
}
// All leaf test files under a folder: the folder json lists children, children without .js are folders with their own json.
async function leaves(sha, path, budget) {
  let node;
  try { node = await fetchJson(`${RAW}/${sha}/${path}.json`); } catch (e) { if (e.status === 404 && /\.js$/.test(path)) return null; throw e; }
  const out = [];
  const subs = [];
  for (const [k, v] of Object.entries(node.files || {})) {
    if (/\.js$/.test(k)) out.push({ path: k, ...v });
    else if (budget.left > 0) { budget.left--; subs.push(leaves(sha, k, budget).then((l) => l || [{ path: k, ...v }]).catch(() => [{ path: k, ...v }])); }
    else out.push({ path: k, ...v, folder: true });
  }
  for (const l of await Promise.all(subs)) out.push(...l);
  return out;
}

export const regression = makeRoute({
  intent: "REGRESSION_VERIFY",
  params: ["change"],
  persona: "a release engineer who reviews test-result comparisons between a baseline and a target build",
  guide: `Report the verdict of the comparison first: "pass" when no test that passed on the baseline fails on the target (pass coverage retained), "fail" when at least one regressed, "inconclusive" only when the request offers no way to compare. Name the baseline and the target, the scope that was checked and the counts. regression_found is true only when a regression exists. failing_tests lists the exact tests that lost their passing result (empty when none). When FACTS hold a measured comparison, use its numbers exactly; for a comparison of artefacts you cannot read (report hashes, CI runs without data) say which evidence would decide it and give the verdict the stated facts support.`,
  words: 120,
  fields: [B("regression_found"), E("verdict", ["pass", "fail", "inconclusive"]), L("failing_tests"), S("summary", "one or two sentences")],
  async run(input) {
    const text = input.text;
    const sha = /test262-fyi\/data@([0-9a-f]{7,40})/i.exec(text)?.[1];
    const eng = /\b([a-z][a-z0-9_]*)\s+v?[\d][\w.+-]*\s*(?:->|\u2192|to|vs\.?|versus)\s*([a-z][a-z0-9_]*)\s+v?[\d][\w.+-]*/i.exec(text);
    const path = /\b((?:built-ins|language|annexB|intl402|staging|harness)(?:\/[\w.\-]+)*)/.exec(text)?.[1]?.replace(/[.,;:)]+$/, "");
    if (!sha || !eng || !path) return { facts: [] };
    const base = eng[1].toLowerCase(), target = eng[2].toLowerCase();
    let full = sha;
    if (sha.length < 40) { const c = await getJson(`https://api.github.com/repos/test262-fyi/data/commits/${sha}`, { timeout: 8000, retries: 0 }).catch(() => null); if (c?.sha) full = c.sha; }
    const meta = await fetchJson(`${RAW}/${full}/meta.json`).catch(() => null);
    const verOf = (e) => meta?.engines?.[e];
    const clean = path.replace(/\.js$/, "").replace(/\/$/, "");
    let list;
    try { list = await leaves(full, clean, { left: 60 }); } catch (e) { return { facts: [`The data file ${clean}.json could not be read at commit ${sha} (${e.message}).`], found: false }; }
    if (!list || !list.length) return { facts: [`No test files were found under ${clean} at commit ${sha}.`], found: false };
    const passes = (x, e) => (x.engines?.[e] ?? 0) >= x.total && x.total > 0;
    const lost = list.filter((x) => passes(x, base) && !passes(x, target));
    const gained = list.filter((x) => !passes(x, base) && passes(x, target));
    const baseP = list.filter((x) => passes(x, base)).length, targetP = list.filter((x) => passes(x, target)).length;
    const tests = list.reduce((a, x) => a + x.total, 0);
    const reg = lost.length > 0;
    const reason = `${reg ? "Regression found" : "No regression"}: comparing ${base}${verOf(base) ? ` (${verOf(base)})` : ""} with ${target}${verOf(target) ? ` (${verOf(target)})` : ""} in test262-fyi/data at commit ${full.slice(0, 7)} for ${clean}, ${list.length} test file${list.length === 1 ? "" : "s"} (${tests} test cases) were compared. The baseline fully passes ${baseP} of ${list.length} files and the target ${targetP} of ${list.length}. ${reg ? `${lost.length} file${lost.length === 1 ? "" : "s"} that passed on the baseline no longer ${lost.length === 1 ? "has" : "have"} a passing file result on the target: ${lost.slice(0, 12).map((x) => x.path).join(", ")}${lost.length > 12 ? ", ..." : ""}.` : `Every file that passes on ${base} also passes on ${target}, so pass coverage is retained for all ${baseP} passing files.`}${gained.length ? ` The target additionally passes ${gained.length} file${gained.length === 1 ? "" : "s"} the baseline fails.` : ""} Source: the per-engine pass counts published in test262-fyi/data.`;
    return { direct: true, reason, fields: { regression_found: reg, verdict: reg ? "fail" : "pass", failing_tests: lost.map((x) => x.path).slice(0, 50), summary: `${reg ? `${lost.length} test file(s) regressed` : "No test file regressed"} between ${base} and ${target} in ${clean} (${baseP}/${list.length} vs ${targetP}/${list.length} passing).` }, sources: [`https://github.com/test262-fyi/data/tree/${full}`], confidence: 0.96 };
  },
});
