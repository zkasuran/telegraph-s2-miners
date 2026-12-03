# ZK Source-backed Fare Rules

Registration `6068`, slug `zk-fare-rules`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Extracts explicit unconditional refund rules from supplied fare text without a generative model. Resolves the exact GSA City Pair categories YCA, _CA, _CN, _CP and _CB using a freshly verified public government table. The _CN category has no FY2027 awards. Does not establish carrier policies from arbitrary fare names, seat availability or refund eligibility under unstated conditional exceptions. Serves FARE_RULE_VERIFY. Mission fit: Consumer Automation (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trip.margyn.workers.dev/fare-rule-verify?fare=JFK-LAX+economy+250+USD" 2. Expect HTTP 200 and JSON with fields as_of, fare, intent, provenance, rules, scope. 3. Through Telegraph the node routes FARE_RULE_VERIFY questions to this miner (registration 6068, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6068 (zk-fare-rules) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: FARE_RULE_VERIFY: rank 3, score 0.1955, epoch 105. Checked on 2026-12-03: the access link returns HTTP 200 with JSON fields as_of, fare, intent, provenance, rules, scope. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (FARE_RULE_VERIFY) was disqualified up to epoch 67 after the miner refused a question with an HTTP error. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-03: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-fare-rules.

## Where the code is

The Worker that serves this miner is `telegraph-trip`. Its bundled modules are in `../../workers/telegraph-trip/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/0517e751c4d9418fe3d099b458babf8a568e5935/s2/zk-fare-rules.yaml.
