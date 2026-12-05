#!/usr/bin/env python3
"""Build telegraph-answers/lib/docs-corpus.mjs from the public Telegraph docs (docs.telegraphprotocol.com/docs/*)."""
import json, re, sys, time, html, urllib.request
BASE = "https://docs.telegraphprotocol.com"
def get(path):
    return urllib.request.urlopen(urllib.request.Request(BASE + path, headers={"User-Agent": "curl/8.5.0"}), timeout=40).read().decode("utf8", "replace")
home = get("/")
paths = sorted(set(re.findall(r'href="(/docs/[^"#?]*)"', home)))
paths = [p for p in paths if p != "/docs"]
pages = []
for p in paths:
    try: h = get(p)
    except Exception as e: print("skip", p, e); continue
    title = re.search(r"<title>(.*?)</title>", h, re.S)
    title = html.unescape(title.group(1)).replace(" - Anjoman Docs", "").strip() if title else p
    h = re.sub(r"<script[\s\S]*?</script>|<style[\s\S]*?</style>|<svg[\s\S]*?</svg>", "", h)
    h = re.sub(r"</(p|div|li|h\d|tr|pre|section|table)>", "\n", h)
    h = re.sub(r"</t[dh]>", " | ", h)
    h = re.sub(r"<br\s*/?>", "\n", h)
    t = html.unescape(re.sub(r"<[^>]+>", "", h))
    t = re.sub(r"[ \t]+", " ", t); t = re.sub(r"\n\s*\n+", "\n", t).strip()
    m = re.search(r"Copy page\n", t)
    if m: t = t[m.end():]
    end = t.find("Was this helpful?")
    if end > 0: t = t[:end]
    end2 = t.find("\nPrevious")
    if end2 > 0: t = t[:end2]
    pages.append({"url": BASE + p, "title": title, "text": t.strip()})
    time.sleep(0.15)
# Hackathon pages on anjoman.ai (public)
import os
def text_of(h):
    h = re.sub(r"<script[\s\S]*?</script>|<style[\s\S]*?</style>|<svg[\s\S]*?</svg>", "", h)
    h = re.sub(r"</(p|div|li|h\d|tr|pre|section|table)>", "\n", h); h = re.sub(r"<br\s*/?>", "\n", h)
    t = html.unescape(re.sub(r"<[^>]+>", "", h)); t = re.sub(r"[ \t]+", " ", t); return re.sub(r"\n\s*\n+", "\n", t).strip()
for path in ["/dashboard/hackathon", "/dashboard/hackathon/season-2/rules"]:
    try:
        h = urllib.request.urlopen(urllib.request.Request("https://anjoman.ai" + path, headers={"User-Agent": "curl/8.5.0"}), timeout=40).read().decode("utf8", "replace")
        t = text_of(h); i = t.find("Season II")
        pages.append({"url": "https://anjoman.ai" + path, "title": "Telegraph Hackathon Season II" + (" rules" if "rules" in path else ""), "text": t[max(0, i - 200):] if i >= 0 else t})
    except Exception as e: print("skip", path, e)
# Public repositories of the telegraphprotocol organisation, read from local clones
REF = os.path.expanduser("~/Downloads/hackathon-hq/work/telegraph-s2/ref")
REPOS = {"telegraph-foundation": "telegraph-foundation", "telegraph-wasm-baseline": "telegraph-wasm-baseline", "telegraph-examples": "telegraph-examples", "tg-miner-integration": "tg-miner-integration", "bounties": "bounties"}
for repo, d in REPOS.items():
    root = os.path.join(REF, d)
    for dirpath, dirs, files in os.walk(root):
        dirs[:] = [x for x in dirs if x not in ("node_modules", ".git", "target", "dist")]
        for f in files:
            if not f.endswith(".md") or f.upper().startswith(("LICENSE", "CHANGELOG")): continue
            full = os.path.join(dirpath, f)
            t = open(full, encoding="utf8", errors="replace").read().strip()
            if len(t) < 200: continue
            rel = os.path.relpath(full, root)
            pages.append({"url": f"https://github.com/telegraphprotocol/{repo}/blob/main/{rel}", "title": f"{repo} {rel}", "text": t[:30000]})
total = sum(len(x["text"]) for x in pages)
print(len(pages), "pages", total, "chars")
out = "// Public Telegraph documentation, fetched from docs.telegraphprotocol.com. Rebuilt by build_docs_corpus.py.\nexport const FETCHED_AT = %s;\nexport const DOCS = %s;\n" % (json.dumps(time.strftime("%Y-%m-%dT%H:%MZ", time.gmtime())), json.dumps(pages, ensure_ascii=False))
open("telegraph-answers/lib/docs-corpus.mjs", "w").write(out)
print("wrote", len(out), "bytes")
