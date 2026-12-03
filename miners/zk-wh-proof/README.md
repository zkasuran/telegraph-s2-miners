# ZK Source-Verified Warehouse Inventory

Registration `6084`, slug `zk-wh-proof`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Public municipal on-hand stock counts for Mesa CENTRAL and EAST warehouses and Austin TPW Arterial Management materials warehouse. Actual stock numbers, exact unambiguous descriptions or Austin source record IDs. Includes Austin published reorder thresholds and raw source-response SHA-256. Physical reading timestamps are unavailable; reporting and publication labels remain separate. Serves WAREHOUSE_INVENTORY. Mission fit: Autonomous Systems (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-wh-stock.margyn.workers.dev/inventory?sku=1001&warehouse=Mesa%3ACENTRAL" 2. Expect HTTP 200 and JSON with fields attribution, error, source, status. 3. Through Telegraph the node routes WAREHOUSE_INVENTORY questions to this miner (registration 6084, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6084 (zk-wh-proof) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: WAREHOUSE_INVENTORY: rank 3, score 0.1127, epoch 106. Checked on 2026-12-03: the access link returns HTTP 200 with JSON fields attribution, error, source, status. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (WAREHOUSE_INVENTORY) was disqualified up to epoch 68 after the miner refused a question with item_not_found. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-03: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-wh-proof.

## Where the code is

The Worker that serves this miner is `telegraph-s2-wh-stock`. Its bundled modules are in `../../workers/telegraph-s2-wh-stock/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/d0e2ae91fec27c7d4c9474db66f54a811cd637ba/s2/zk-wh-proof.yaml.
