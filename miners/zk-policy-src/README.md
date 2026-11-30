# Source-verified Purism and Arduino Return Policies

Registration `78041`, slug `zk-policy-src`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Current primary-source lookup for Purism and Arduino Store returns only. Extracts the return-request deadline and original conditions from explicitly CC BY-SA 4.0 sources. Unknown retailers and changed/unavailable source documents produce errors without a guessed return window. No model generates policy facts. Serves RETURN_POLICY_VERIFY. Mission fit: Consumer Automation (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trip.margyn.workers.dev/retailer-return-policy?retailer=Arduino" 2. Expect HTTP 200 and JSON with fields applicable_purchase_window_days, attribution, category_policy_statements, checked_at, conditions, eligibility_status. 3. Through Telegraph the node routes RETURN_POLICY_VERIFY questions to this miner (registration 78041, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 78041 (zk-policy-src) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: RETURN_POLICY_VERIFY: rank 14, score 0, epoch 68. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields applicable_purchase_window_days, attribution, category_policy_statements, checked_at, conditions, eligibility_status. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-policy-src.

## Where the code is

The Worker that serves this miner is `telegraph-trip`. Its bundled modules are in `../../workers/telegraph-trip/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/0fb1d0f6e4e07c038220f6aad1faf39eea3159a9/s2/zk-policy-src.yaml.
