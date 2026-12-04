# RouteFlex Joint Cross-Venue Execution Routes

Registration `5227`, slug `zk-routeflex`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Independently confirmed 484-result Ethereum quote engine with joint disjoint Sushi/V2/V3/V4/hub allocation, exact gross output and conditional execution-cost budgets. Native canonical trade is exactly 1 ETH to USDC; exact-size ETH/WETH/WBTC API extensions are explicitly labelled. Serves OPTIMAL_EXECUTION_ROUTE. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-routeflex.margyn.workers.dev/route?pair=ETH%2FUSDC" 2. Expect HTTP 200 and JSON with fields amount_out, answer, as_of, block_hash, block_number, confirmed_sources. 3. Through Telegraph the node routes OPTIMAL_EXECUTION_ROUTE questions to this miner (registration 5227, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Conservative cap of 200 node calls per day; free public RPC capacity is best-effort.

## Evidence

Registration 5227 (zk-routeflex) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: OPTIMAL_EXECUTION_ROUTE: rank 5, score 0.1161, epoch 117. The node counts 7 requests served by this miner. Checked on 2026-12-04: the access link returns HTTP 200 with JSON fields amount_out, answer, as_of, block_hash, block_number, confirmed_sources. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-routeflex.

## Where the code is

The Worker that serves this miner is `telegraph-s2-routeflex`. Its bundled modules are in `../../workers/telegraph-s2-routeflex/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/7ab93e997178f5fbc4e1f7a6db2f9238160eae32/s2/zk-routeflex.yaml.
