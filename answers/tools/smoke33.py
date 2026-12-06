#!/usr/bin/env python3
"""Calls every intent route on the live URL with one fresh question each. Usage: smoke33.py [base_url]"""
import sys, json, time, urllib.parse, urllib.request, concurrent.futures as cf
BASE = sys.argv[1] if len(sys.argv) > 1 else "https://telegraph-answers.vercel.app"
Q = {
 "product": "Assess whether this 'Barbour' jacket is authentic: the zipper pull is unbranded, the lining tartan is misaligned at the seams and the seller ships from overseas at 60% below retail.",
 "shipment": "Shipping 40 containers from Shanghai to Rotterdam departing 12 December. What is the delay risk?",
 "game": "Who won between Kansas City Chiefs and Denver Broncos on 2025-11-16 and by what score?",
 "regression": "State the verdict and exact tests that no longer have a passing file result. Verify retained pass coverage in built-ins/Array/prototype/map for test262-fyi/data@31fe33c5a8e7ab1256380fc626e018473b1c8680 v8 16.0.10 -> v8_exp 16.0.11.",
 "loan": "What was the 30-year fixed mortgage rate on 2025-09-18?",
 "threat": "Is 45.155.205.233 reported in public threat feeds?",
 "purchase-order": "Does the published record support HARBOUR PLANT HIRE LTD as the supplier on PO ZZH750001? Register rows: Order ZZH750001; supplier HARBOUR PLANT HIRE LTD; dated 05/08/2024.",
 "extract": "Please list the main ingredients in a classic Caesar salad.",
 "synthesis": "Compare evidence from both sex-specific longevity series for Brazil, using 2000 as baseline and 2020 as endpoint.",
 "air": "What was the overall US AQI for Cook, Illinois (AQS state/county key 17031) on 2025-08-12?",
 "event": "Will Real Madrid win the 2025 UEFA Champions League?",
 "text-authenticity": "Is this quote authentic? 'The definition of insanity is doing the same thing over and over and expecting different results.' - Albert Einstein",
 "dns": "Look up the TXT records of github.com.",
 "summarize": "Summarize the water cycle.",
 "weather": "What was the high and low in Denver on 2025-02-14?",
 "chat": "How do I make a good cup of pour-over coffee?",
 "audit": "Assess an authorization check written as `require(msg.sender == owner);` inside a withdraw function that uses call.value.",
 "datacenter": "Machine: c01srv01 at the WEDISTRICT data-centre site at RISE, Luleå. Historical reference: RISE's Zenodo release 14163174 (ServerData_v2.xlsx), local time March 05, 2023 (10:00). Return kW with CPU temperatures in Celsius.",
 "security": "Security review of this code: list any vulnerability and its CWE: import os def run(cmd): os.system(cmd)",
 "route": "Swap 40 ETH/USDC at the best price available on Ethereum right now; report the route and amount out.",
 "uptime": "Our status page needs a fresh reading. Hit https://www.wikipedia.org/ and report back.",
 "caption": "Caption this image: https://httpbin.org/image/png",
 "fare": "Is a United Basic Economy fare refundable and what is the change fee?",
 "vendor": "Verify the vendor Nestle S.A.: give the registration verdict, LEI and jurisdiction from the primary registry.",
 "papers": "Find peer-reviewed academic research papers about protein folding prediction.",
 "vessel": "Validate current AIS speed_knots, coordinates, course_deg and observed_at for FINNLADY (IMO 9336268).",
 "query": "What impact did the invention of the telegraph have on commerce?",
 "plagiarism": "Trace the source of this passage. Passage: Two roads diverged in a yellow wood, And sorry I could not travel both And be one traveler, long I stood",
 "task-quality": "Task: Look up the city of Canberra and report its country. Result: Canberra is the capital of Australia. Does the result satisfy the task? Answer satisfies, partially_satisfies or fails.",
 "fraud": "Analyze the fraud risk of the domain uniswap-airdrop-claim.xyz",
 "storm": "Storm risk for Tampa, Florida over the next 48 hours?",
 "credit": "FICO 742, DTI 31%, utilization 18%, no late payments. Grade this profile.",
 "email": "Assess the email security posture (SPF, DKIM, DMARC) of the domain stripe.com.",
}
def call(route):
    u = f"{BASE}/{route}?" + urllib.parse.urlencode({"question": Q[route]})
    t = time.time()
    try:
        d = json.load(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "curl/8.5.0"}), timeout=60))
        return route, round(time.time() - t, 1), d
    except Exception as e:
        return route, round(time.time() - t, 1), {"error": str(e)[:100]}
with cf.ThreadPoolExecutor(8) as ex:
    res = list(ex.map(call, Q))
bad = 0
for route, sec, d in res:
    r = str(d.get("reason") or d.get("answer") or d.get("error") or "")[:110].replace("\n", " ")
    flag = "OK " if d.get("found") is not False and "error" not in d and d.get("verdict") != "Insufficient data" else "!! "
    bad += flag == "!! "
    print(f"{flag}{route:18} {sec:5}s conf={d.get('confidence')} ai={d.get('ai_generated')} | {r}")
print("problems:", bad, "of", len(res))
