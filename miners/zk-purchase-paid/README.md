# TradeWire Public Invoice Purchase Verification

Registration `174531`, slug `zk-purchase-paid`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Checks exact published invoice and vendor identities against City of Chicago Vendor Payments, New Arrivals expenditure records. Confirms only a unique positive expenditure with consistent invoice, goods-received and check dates. Missing, unsupported or ambiguous records remain unknown. This service does not access private retail orders or independently authenticate receipts. Serves COMMERCE_PURCHASE_VERIFY. Mission fit: Consumer Automation (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trade.margyn.workers.dev/purchase-verify?order_id=1001&merchant=Acme+Corporation" 2. Expect HTTP 200 and JSON with fields amount, answered_from, as_of, attribution, cache_hit, currency. 3. Through Telegraph the node routes COMMERCE_PURCHASE_VERIFY questions to this miner (registration 174531, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 174531 (zk-purchase-paid) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: COMMERCE_PURCHASE_VERIFY: rank 6, score 0.145, epoch 87. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields amount, answered_from, as_of, attribution, cache_hit, currency. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-purchase-paid.

## Where the code is

The Worker that serves this miner is `telegraph-trade`. Its bundled modules are in `../../workers/telegraph-trade/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/5c8f1937e74fe087b5c09e4f6f8d2fc3e93fc99d/s2/zk-purchase-paid.yaml.
