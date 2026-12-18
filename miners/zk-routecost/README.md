# RouteCost Verified Ethereum Execution Economics

Registration `5009`, slug `zk-routecost`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Block-pinned real execution quotes for exactly 1 ETH into Ethereum USDC. Compares Uniswap V2/V3/V4, Pancake V3 and Sushi V2 paths and disjoint splits, retaining the complete same-team RouteHub search. Adds per-hop fee-adjusted price impact and conditional incremental-gas break-even ceilings from the same block's base fee. Reports highest gross output; transaction gas and realized proceeds remain unmeasured. Serves OPTIMAL_EXECUTION_ROUTE. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-routecost.margyn.workers.dev/route?pair=ETH%2FUSDC" 2. Expect HTTP 200 and JSON with fields amount_out, as_of, evidence_path, observed_at, readings, source. 3. Through Telegraph the node routes OPTIMAL_EXECUTION_ROUTE questions to this miner (registration 5009, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: This miner conservatively caps node traffic at 200 calls per day. Fixed ETH/USDC enum only, at most 32 bytes.

## Evidence

Registration 5009 (zk-routecost) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: OPTIMAL_EXECUTION_ROUTE: rank 13, score 0.0031, epoch 214. Checked on 2026-12-18: the access link returns HTTP 200 with JSON fields amount_out, as_of, evidence_path, observed_at, readings, source. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (OPTIMAL_EXECUTION_ROUTE) was disqualified up to epoch 82 after the miner refused a question with source_unavailable. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-18: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-routecost.

## Where the code is

The Worker that serves this miner is `telegraph-s2-routecost`. Its bundled modules are in `../../workers/telegraph-s2-routecost/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/71e2603f6e1ed444f3a07087e3d8bfc0b2751e46/s2/zk-routecost.yaml.
