#!/usr/bin/env python3
"""Read the node's view of the twelve new registrations: activation and per-intent validation."""
import json, sys, urllib.request
node = "https://devnode.telegraphprotocol.com"
def get(u):
    try: return json.load(urllib.request.urlopen(urllib.request.Request(node + u, headers={"User-Agent": "curl/8.5.0"}), timeout=40))
    except Exception as e: return {"error": str(e)[:80]}
manifest = json.load(open(__file__.replace("status_new.py", "manifest.json")))
base = 6327
for i, m in enumerate(manifest):
    rid = base + i
    d = get(f"/api/miners/{rid}")
    v = get(f"/api/miners/{rid}/validation")
    act = d.get("activation_status") or d.get("error")
    summary = ""
    if isinstance(v, dict):
        pairs = v.get("intents") or v.get("results") or v.get("validation") or v
        summary = json.dumps(pairs)[:230] if not v.get("error") else v["error"]
    print(f"{rid} {m['slug'][:24]:24} act={str(act)[:10]:10} | {summary}")
