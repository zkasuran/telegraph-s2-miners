# ZK Fare Clause Verification

Registration `78073`, slug `zk-fare-clause`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Extracts unambiguous supplied ticket-refund rules and verifies GSA City Pair categories against a live public government table. Accepts exact codes and explicitly GSA-scoped category identifiers. Purchase requirements, unresolved conditions and conflicting assertions do not establish ticket refundability. Unknown or failed sources return no refund boolean. Does not infer carrier rules or inventory. Serves FARE_RULE_VERIFY. Mission fit: Consumer Automation (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trip.margyn.workers.dev/fare-rule-verify?fare=JFK-LAX+economy+250+USD" 2. Expect HTTP 200 and JSON with fields as_of, fare, intent, provenance, rules, scope. 3. Through Telegraph the node routes FARE_RULE_VERIFY questions to this miner (registration 78073, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 78073 (zk-fare-clause) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: FARE_RULE_VERIFY: rank 15, score 0, epoch 67. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, fare, intent, provenance, rules, scope. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-fare-clause.

## Where the code is

The Worker that serves this miner is `telegraph-trip`. Its bundled modules are in `../../workers/telegraph-trip/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/809d7c32aeaa5737eb480b3ae9d5c07073cddb79/s2/zk-fare-clause.yaml.
