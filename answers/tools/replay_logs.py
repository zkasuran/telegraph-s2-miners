#!/usr/bin/env python3
"""Read the node's recent requests to our endpoints from the Vercel runtime logs and run each one through the local handler."""
import json, re, subprocess, sys, urllib.parse
since = sys.argv[1] if len(sys.argv) > 1 else "20m"
routes = set(sys.argv[2:])
out = subprocess.run(["vercel", "logs", "--scope", "zkasuran1", "--no-branch", "--environment", "production", "--since", since, "--limit", "300", "-x", "-j"], cwd=__file__.replace("replay_logs.py", "telegraph-answers"), capture_output=True, text=True, timeout=120).stdout
import os
SEEN = __file__.replace("replay_logs.py", "logs/replayed.json")
prev = set(map(tuple, json.load(open(SEEN)))) if (os.path.exists(SEEN) and not os.environ.get("REPLAY_ALL")) else set()
reqs = []; seen = set()
for line in out.splitlines():
    for m in re.finditer(r'\{\\?"route\\?":.*?\\?"ua\\?":\\?"[^"\\]*\\?"\}', line):
        try: j = json.loads(m.group(0).replace('\\"', '"'))
        except Exception: continue
        if "curl" in j.get("ua", "") or "test" == j.get("ua"): continue
        key = (j["route"], j["q"])
        if key in seen: continue
        seen.add(key)
        if key not in prev: reqs.append(key)
print(len(reqs), "new node requests")
for route, q in reqs:
    if routes and route not in routes: continue
    qs = urllib.parse.parse_qs(q.lstrip("?"), keep_blank_values=True)
    question = qs.get("question", [""])[0]
    others = " ".join(f"{k}={v[0]}" for k, v in qs.items() if k != "question")
    script = f'''
import handler from "./api/index.js";
const res = {{ setHeader() {{}}, end(b) {{ this.body = b; }} }};
await handler({{ url: "/{route}" + {json.dumps(q)}, headers: {{ "x-forwarded-for": "10.1.1.1" }} }}, res);
const j = JSON.parse(res.body); console.log(JSON.stringify({{ a: String(j.answer).slice(0, 230), r: j.reason_code || "" }}));
'''
    env = dict(__import__("os").environ)
    r = subprocess.run(["bash", "/tmp/bm/with_env.sh", "node", "--input-type=module", "-e", script], cwd=__file__.replace("replay_logs.py", "telegraph-answers"), capture_output=True, text=True, timeout=120, env=env)
    last = [l for l in r.stdout.splitlines() if l.startswith("{") and '"a"' in l]
    print(f"[{route}] {question[:150]!r} {others}\n    -> {last[-1] if last else r.stderr[-200:]}")

json.dump(sorted(prev | seen), open(SEEN, "w"))
