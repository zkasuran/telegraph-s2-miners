# RouteCost Verified Ethereum Execution Economics

Registration `78470`, slug `zk-routecost`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Block-pinned real execution quotes for exactly 1 ETH into Ethereum USDC. Compares Uniswap V2/V3/V4, Pancake V3 and Sushi V2 paths and disjoint splits, retaining the complete same-team RouteHub search. Adds per-hop fee-adjusted price impact and conditional incremental-gas break-even ceilings from the same block's base fee. Reports highest gross output; transaction gas and realized proceeds remain unmeasured. Serves OPTIMAL_EXECUTION_ROUTE. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-routecost.margyn.workers.dev/route?pair=ETH%2FUSDC" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes OPTIMAL_EXECUTION_ROUTE questions to this miner (registration 78470, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: This miner conservatively caps node traffic at 200 calls per day. Fixed ETH/USDC enum only, at most 32 bytes.

## Evidence

Registration 78470 (zk-routecost) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: OPTIMAL_EXECUTION_ROUTE: rank 18, score 0, epoch 82. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-routecost.

## Where the code is

The Worker that serves this miner is `telegraph-s2-routecost`. Its bundled modules are in `../../workers/telegraph-s2-routecost/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/71e2603f6e1ed444f3a07087e3d8bfc0b2751e46/s2/zk-routecost.yaml.
