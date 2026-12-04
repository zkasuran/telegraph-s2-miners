#!/usr/bin/env python3
"""Local checks of the descriptors, taken from the registration rules in the Telegraph docs (yaml-config page)."""
import json, sys, urllib.request, yaml
from pathlib import Path
HERE = Path(__file__).resolve().parent
ROOT = {"version","kind","id","slug","protocol","name","description","base_url","auth","docs","limitations","errors","endpoints","semantics","intent_mapping","input_schema","output_schema","polling","cache_ttl_sec","rate_limit_per_sec","circuit_threshold","circuit_cooldown_seconds"}
EP = {"path","external_path","method","description","intents","params","param_map","endpoint_base_url","content_type","multipart_fields"}
node = "https://devnode.telegraphprotocol.com"
def get(u): return json.load(urllib.request.urlopen(urllib.request.Request(node + u, headers={"User-Agent": "curl/8.5.0"}), timeout=60))
intents = {i["intent_id"]: i for i in get("/engine/v1/intents?limit=1000")["intents"]}
bad = 0
for f in sorted((HERE / "out").glob("*.yaml")):
    text = f.read_text()
    y = yaml.safe_load(text); problems = []
    if "&id0" in text or "*id0" in text: problems.append("yaml anchors present")
    for k in y:
        if k not in ROOT: problems.append(f"unknown top-level key {k}")
    for k in ("version","kind","slug","name","base_url"):
        if not y.get(k): problems.append(f"{k} missing")
    if not y["base_url"].startswith("https://"): problems.append("base_url not https")
    sup = y["semantics"]["supported_intents"]
    for i in sup:
        if i not in intents: problems.append(f"{i} is not a canonical intent")
    for e in y["endpoints"]:
        for k in e:
            if k not in EP: problems.append(f"endpoint key {k} not allowed")
        if not e.get("description") or not e.get("intents"): problems.append("endpoint needs description and intents")
        for i in e["intents"]:
            if i not in sup: problems.append(f"{i} not in supported_intents")
        for grp in e["params"].values():
            for kind, lst in grp.items():
                for p in lst:
                    if not (p.get("name") and p.get("type") and p.get("intents")): problems.append(f"param {p.get('name')} incomplete")
                    if "accepted_fields" in p: problems.append("accepted_fields rejected by node")
    for k in y["semantics"]["signal_mapping"]:
        if k not in ("confidence_field","label_field","reason_field"): problems.append(f"signal_mapping.{k}")
    try:
        r = urllib.request.urlopen(urllib.request.Request(node + f"/engine/validator/v1/miners/{y['slug']}", headers={"User-Agent": "curl/8.5.0"}), timeout=30).read().decode()
        if "not found" not in r: problems.append("slug already used: " + r[:80])
    except urllib.error.HTTPError as e:
        if e.code != 404: problems.append(f"slug probe http {e.code}")
    print(("FAIL " if problems else "ok   ") + y["slug"], ("; ".join(problems)))
    bad += bool(problems)
sys.exit(1 if bad else 0)
