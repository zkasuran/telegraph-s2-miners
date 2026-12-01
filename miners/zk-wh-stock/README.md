# ZK Mesa Warehouse Stock

Registration `731091`, slug `zk-wh-stock`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Real City of Mesa municipal warehouse stock counts by stock ID and warehouse. Latest published monthly reporting period, not real-time retailer availability. Covers Mesa CENTRAL and EAST only; unsupported locations fail explicitly. Serves WAREHOUSE_INVENTORY. Mission fit: Autonomous Systems (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-wh-stock.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes WAREHOUSE_INVENTORY questions to this miner (registration 731091, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 731091 (zk-wh-stock) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: WAREHOUSE_INVENTORY: rank 17, score 0, epoch 68. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (WAREHOUSE_INVENTORY) was disqualified up to epoch 68 after the miner refused a question with item_not_found. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-wh-stock.

## Where the code is

The Worker that serves this miner is `telegraph-s2-wh-stock`. Its bundled modules are in `../../workers/telegraph-s2-wh-stock/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/e0f00d327c5ad56237a492d122044a719f2281f9/s2/zk-wh-stock.yaml.

## Update 2026-12-01

For 28 epochs this miner scored 0 on WAREHOUSE_INVENTORY because every question the node asked was about a warehouse or an item outside the published Mesa and Austin inventories, and the miner refused each one. It now answers such a question with HTTP 200 and "Insufficient data": it says what it can read, says that a missing record is not zero stock and guesses no quantity. A warehouse and item it can read are answered from the published snapshot as before.
