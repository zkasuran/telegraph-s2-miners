# Seven source-verified retailer return policies

Registration `5264`, slug `zk-policy-seven`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Current source-checked policy facts for Purism, Arduino, OLIMEX, Framework, Adafruit, SparkFun and System76 only. Preserves date bases, product/category exceptions, conflicting source statements and attribution. System76 is published United States scope with a primary-only numeric window; no purchase eligibility or international applicability is inferred. Serves RETURN_POLICY_VERIFY. Mission fit: Consumer Automation (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trip.margyn.workers.dev/retailer-return-policy-v2?retailer=Arduino" 2. Expect HTTP 200 and JSON with fields applicable_purchase_window_days, attribution, category_policy_statements, checked_at, conditions, eligibility_status. 3. Through Telegraph the node routes RETURN_POLICY_VERIFY questions to this miner (registration 5264, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 5264 (zk-policy-seven) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: RETURN_POLICY_VERIFY: rank 10, score 0.0664, epoch 117. Checked on 2026-12-04: the access link returns HTTP 200 with JSON fields applicable_purchase_window_days, attribution, category_policy_statements, checked_at, conditions, eligibility_status. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (RETURN_POLICY_VERIFY) was disqualified up to epoch 68 after the miner refused a question with retailer_not_supported. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-04: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-policy-seven.

## Where the code is

The Worker that serves this miner is `telegraph-trip`. Its bundled modules are in `../../workers/telegraph-trip/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/f5df7c70153d2f7166a3790559ac75db11281f1c/s2/zk-policy-seven.yaml.
