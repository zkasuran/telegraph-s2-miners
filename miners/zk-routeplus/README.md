# RoutePlus Block-Pinned Ethereum Routing

Registration `5001`, slug `zk-routeplus`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Keyless exact-input quotes for selling exactly 1 ETH into Ethereum USDC. Compares Uniswap V2 and V3 direct and DAI/USDT two-hop routes and quarter-ETH split allocations across independent direct pools in one read-only RPC call. Returns the highest gross USDC output in this bounded search with block, pool addresses, fee tiers, full candidate comparisons and reproducible evidence. Serves OPTIMAL_EXECUTION_ROUTE. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-routeplus.margyn.workers.dev/route?pair=ETH%2FUSDC" 2. Expect HTTP 200 and JSON with fields amount_out, as_of, attribution, observed_at, readings, source. 3. Through Telegraph the node routes OPTIMAL_EXECUTION_ROUTE questions to this miner (registration 5001, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: This miner conservatively caps node traffic at 200 calls per day. The fixed ETH/USDC enum is at most 32 bytes.

## Evidence

Registration 5001 (zk-routeplus) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: OPTIMAL_EXECUTION_ROUTE: rank 10, score 0.0615, epoch 105. The node counts 1 requests served by this miner. Checked on 2026-12-04: the access link returns HTTP 200 with JSON fields amount_out, as_of, attribution, observed_at, readings, source. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-routeplus.

## Where the code is

The Worker that serves this miner is `telegraph-s2-routeplus`. Its bundled modules are in `../../workers/telegraph-s2-routeplus/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/f3c02e7d5d5cc94286cf2adb352b6ee5eb95b021/s2/zk-routeplus.yaml.
