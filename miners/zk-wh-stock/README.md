# ZK Mesa Warehouse Stock

Registration `731091`, slug `zk-wh-stock`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Real City of Mesa municipal warehouse stock counts by stock ID and warehouse. Latest published monthly reporting period, not real-time retailer availability. Covers Mesa CENTRAL and EAST only; unsupported locations fail explicitly. Serves WAREHOUSE_INVENTORY. Mission fit: Autonomous Systems (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-wh-stock.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes WAREHOUSE_INVENTORY questions to this miner (registration 731091, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 731091 (zk-wh-stock) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: WAREHOUSE_INVENTORY: rank 17, score 0, epoch 68. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-wh-stock.

## Where the code is

The Worker that serves this miner is `telegraph-s2-wh-stock`. Its bundled modules are in `../../workers/telegraph-s2-wh-stock/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/e0f00d327c5ad56237a492d122044a719f2281f9/s2/zk-wh-stock.yaml.
