# RoutePlan Confirmed Ethereum Swap Allocations

Registration `5145`, slug `zk-routeplan`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Exactly 1 ETH into mainnet USDC: bounded Uniswap V2/V3/V4, Pancake V3 and Sushi V2 route and split comparison, independently confirmed by two public RPC operators. Exact gross output, input allocations, token paths and actual fees in a concise deterministic answer; full pool IDs, outputs and impact in the linked proof. Serves OPTIMAL_EXECUTION_ROUTE. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-routeplan.margyn.workers.dev/route?pair=ETH%2FUSDC" 2. Expect HTTP 200 and JSON with fields amount_out, answer, as_of, block_number, confirmed_sources, evidence_path. 3. Through Telegraph the node routes OPTIMAL_EXECUTION_ROUTE questions to this miner (registration 5145, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Conservative operating cap of 200 node calls per day. Fixed ETH/USDC pair, at most 32 bytes.

## Evidence

Registration 5145 (zk-routeplan) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: OPTIMAL_EXECUTION_ROUTE: rank 14, score 0.0027, epoch 131. The node counts 6 requests served by this miner. Checked on 2026-12-06: the access link returns HTTP 200 with JSON fields amount_out, answer, as_of, block_number, confirmed_sources, evidence_path. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-routeplan.

## Where the code is

The Worker that serves this miner is `telegraph-s2-routeplan`. Its bundled modules are in `../../workers/telegraph-s2-routeplan/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/04fb863a795c3543e8ce313c91fbb11a3df13486/s2/zk-routeplan.yaml.
