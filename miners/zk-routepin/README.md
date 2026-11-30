# RoutePin Hash-Pinned Ethereum Execution Plans

Registration `78474`, slug `zk-routepin`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Exactly 1 ETH into Ethereum mainnet USDC: complete bounded Uniswap V2/V3/V4, Pancake V3 and Sushi V2 route/split comparison. Two independent public RPC operators reproduce all 416 results at one EIP-1898 canonical block hash. Exact input allocations, token paths, fees and conditional extra-cost decision. Serves OPTIMAL_EXECUTION_ROUTE. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-routepin.margyn.workers.dev/route?pair=ETH%2FUSDC" 2. Expect HTTP 200 and JSON with fields amount_out, answer, as_of, block_hash, block_number, confirmed_sources. 3. Through Telegraph the node routes OPTIMAL_EXECUTION_ROUTE questions to this miner (registration 78474, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Conservative operating cap of 200 node calls per day. Fixed ETH/USDC pair, at most 32 bytes.

## Evidence

Registration 78474 (zk-routepin) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: OPTIMAL_EXECUTION_ROUTE: rank 6, score 0.1689, epoch 82. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields amount_out, answer, as_of, block_hash, block_number, confirmed_sources. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-routepin.

## Where the code is

The Worker that serves this miner is `telegraph-s2-routepin`. Its bundled modules are in `../../workers/telegraph-s2-routepin/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/54f822c63860f29cf58edfb3d755ba32b9f76457/s2/zk-routepin.yaml.
