#!/usr/bin/env python3
"""Call every route of the deployed project with fresh questions and print answer and time."""
import json, sys, time, urllib.parse, urllib.request
BASE = sys.argv[1] if len(sys.argv) > 1 else "https://telegraph-answers.vercel.app"
CASES = [
 ("hashprice", "What is the subsidy-only hashprice in USD per TH/s per day on 2026-05-14 with 925.5 EH/s of hashrate and BTC at $61,800?"),
 ("hashprice", "What was the Bitcoin hashprice in sats per PH/s per day at block height 880000?"),
 ("payment", "Hi, is DE89 3704 0044 0532 0130 00 a well-formed international bank account number? Yes or no first."),
 ("payment", "Payments ops: Is 011401533 a valid ABA routing number?"),
 ("payment", "BIN lookup please: 526219. Network, issuer, country."),
 ("macro", "What was Poland's annual consumer price inflation in 2022?"),
 ("macro", "What was the unemployment rate in Italy in 2021?"),
 ("validator", "Is validator index 345678 slashed, and what is its current status and effective balance?"),
 ("cve", "What is the CVSS v3.1 base score of CVE-2022-22965?"),
 ("yield", "Current yield for USDC on aave-v3, Base?"),
 ("finance", "What is the all-time high price of Litecoin in USD?"),
 ("research", "Summarize what the two WDI longevity series show for Turkey between 2000 and 2020, including the change in their sex gap."),
 ("knowledge", "What is the difference between a prefix and an intent in Telegraph?"),
 ("filing", "As of 2026-12-02, which fiscal year does the latest 10-K of Intel Corp cover, and what is its filing date?"),
 ("audit", "Assess an authorization check written as `require(tx.origin == admin, 'no');` inside a fee withdrawal function."),
 ("code", "Write a function to reverse the words in a sentence. Python 3.11 interface: def rev_words(s). Example: assert rev_words('a b c')=='c b a'"),
]
for route, q in CASES:
    u = f"{BASE}/{route}?question=" + urllib.parse.quote(q)
    t = time.time()
    try:
        d = json.load(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "curl/8.5.0"}), timeout=60))
        print(f"{time.time()-t:5.1f}s {route:9} {d.get('status')} found={d.get('found')} | {str(d.get('answer'))[:150]!r}")
    except Exception as e:
        print(f"{time.time()-t:5.1f}s {route:9} ERROR {str(e)[:120]}")
