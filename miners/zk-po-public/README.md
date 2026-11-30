# ZK Public Purchase Order Identity

Registration `731454`, slug `zk-po-public`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Verify an exact PO/contract number and full vendor name against the City of Chicago Procurement Services public FMPS registry. A match verifies only the published PO/vendor identity. Nonmatches are scoped vendor discrepancies. Missing, ambiguous, private, unsupported or unavailable records are unknown and omit verified. No generated verification labels or model probabilities. Serves PURCHASE_ORDER_VERIFY. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trade.margyn.workers.dev/po-verify?po_number=PO-1001&vendor=Acme+Corporation" 2. Expect HTTP 200 and JSON with fields amount, answered_from, as_of, attribution, cache_hit, checks_passed. 3. Through Telegraph the node routes PURCHASE_ORDER_VERIFY questions to this miner (registration 731454, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 731454 (zk-po-public) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: PURCHASE_ORDER_VERIFY: rank 4, score 0.1418, epoch 87. The node counts 1 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields amount, answered_from, as_of, attribution, cache_hit, checks_passed. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-po-public.

## Where the code is

The Worker that serves this miner is `telegraph-trade`. Its bundled modules are in `../../workers/telegraph-trade/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/dca3bf044c8807271fc21932f81e086ab9eb78df/s2/zk-po-public.yaml.
