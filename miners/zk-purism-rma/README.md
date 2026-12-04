# Purism Primary Return Policy Candidate

Registration `5007`, slug `zk-purism-rma`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-extracted Purism product return and refund policy only. The numeric value is the RMA-request deadline measured from delivery, with shipment deadlines, fees and exclusions preserved. Other retailers are unsupported. No scenario eligibility or independent corroboration is claimed. Policy text is attributed to Purism under CC BY-SA 4.0. This candidate is not deployed or registered. Serves RETURN_POLICY_VERIFY. Mission fit: Consumer Automation (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trip.margyn.workers.dev/retailer-return-policy?retailer=Arduino" 2. Expect HTTP 200 and JSON with fields applicable_purchase_window_days, attribution, category_policy_statements, checked_at, conditions, eligibility_status. 3. Through Telegraph the node routes RETURN_POLICY_VERIFY questions to this miner (registration 5007, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 5007 (zk-purism-rma) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: RETURN_POLICY_VERIFY: rank 15, score 0.0456, epoch 115. Checked on 2026-12-04: the access link returns HTTP 200 with JSON fields applicable_purchase_window_days, attribution, category_policy_statements, checked_at, conditions, eligibility_status. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (RETURN_POLICY_VERIFY) was disqualified up to epoch 68 after the miner refused a question with primary_policy_unavailable_changed_or_unparseable. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-04: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-purism-rma.

## Where the code is

The Worker that serves this miner is `telegraph-trip`. Its bundled modules are in `../../workers/telegraph-trip/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/0ff8a554f736efcf29800bb494c059407450cfd6/s2/zk-purism-rma.yaml.
