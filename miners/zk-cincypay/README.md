# CincyPay Public Purchase Payment Verification

Registration `914733`, slug `zk-cincypay`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Verifies a published City of Cincinnati purchase PAYMENT REFERENCE against the official public-domain Cincinnati Financial System vendor-payment ledger. Requires exact TRANS_ID and complete VENDOR_NAME; aggregates every positive payment line and confirms only consistent identities and documented purchase categories. Serves COMMERCE_PURCHASE_VERIFY. Mission fit: Consumer Automation (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-cincypay.margyn.workers.dev/verify?order_id=1001&merchant=Acme+Corporation" 2. Expect HTTP 200 and JSON with fields as_of, as_of_basis, merchant, order_id, source, source_dataset. 3. Through Telegraph the node routes COMMERCE_PURCHASE_VERIFY questions to this miner (registration 914733, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 914733 (zk-cincypay) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: COMMERCE_PURCHASE_VERIFY: rank 8, score 0.1328, epoch 87. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, as_of_basis, merchant, order_id, source, source_dataset. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-cincypay.

## Where the code is

The Worker that serves this miner is `telegraph-s2-cincypay`. Its bundled modules are in `../../workers/telegraph-s2-cincypay/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/7baf7009fd1a93ce4ae60bf5d82137604cda79da/s2/zk-cincypay.yaml.
