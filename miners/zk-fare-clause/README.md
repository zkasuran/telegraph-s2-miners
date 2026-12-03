# ZK Fare Clause Verification

Registration `6069`, slug `zk-fare-clause`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Extracts unambiguous supplied ticket-refund rules and verifies GSA City Pair categories against a live public government table. Accepts exact codes and explicitly GSA-scoped category identifiers. Purchase requirements, unresolved conditions and conflicting assertions do not establish ticket refundability. Unknown or failed sources return no refund boolean. Does not infer carrier rules or inventory. Serves FARE_RULE_VERIFY. Mission fit: Consumer Automation (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trip.margyn.workers.dev/fare-rule-verify?fare=JFK-LAX+economy+250+USD" 2. Expect HTTP 200 and JSON with fields as_of, fare, intent, provenance, rules, scope. 3. Through Telegraph the node routes FARE_RULE_VERIFY questions to this miner (registration 6069, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6069 (zk-fare-clause) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: FARE_RULE_VERIFY: rank 4, score 0.1948, epoch 105. Checked on 2026-12-03: the access link returns HTTP 200 with JSON fields as_of, fare, intent, provenance, rules, scope. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (FARE_RULE_VERIFY) was disqualified up to epoch 67 after the miner refused a question with an HTTP error. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-03: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-fare-clause.

## Where the code is

The Worker that serves this miner is `telegraph-trip`. Its bundled modules are in `../../workers/telegraph-trip/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/809d7c32aeaa5737eb480b3ae9d5c07073cddb79/s2/zk-fare-clause.yaml.
