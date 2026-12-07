# RouteNative Verified Ethereum Routing

Registration `5006`, slug `zk-routenative`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Block-pinned quotes for exactly 1 ETH into Ethereum USDC. Retains Uniswap V2/V3, Pancake V3 and Sushi V2 routes, adds native-ETH Uniswap V4 no-hook pools and disjoint 0.05-ETH splits. Reports bounded highest gross output, pool/token flows and simpler alternatives with exact extra-cost budgets. Pool fees and market impact included; network gas excluded. Serves OPTIMAL_EXECUTION_ROUTE. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-routenative.margyn.workers.dev/route?pair=ETH%2FUSDC" 2. Expect HTTP 200 and JSON with fields amount_out, as_of, evidence_path, observed_at, readings, source. 3. Through Telegraph the node routes OPTIMAL_EXECUTION_ROUTE questions to this miner (registration 5006, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: This miner conservatively caps node traffic at 200 calls per day. Fixed ETH/USDC enum only, at most 32 bytes.

## Evidence

Registration 5006 (zk-routenative) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: OPTIMAL_EXECUTION_ROUTE: rank 11, score 0.0045, epoch 128. The node counts 1 requests served by this miner. Checked on 2026-12-07: the access link returns HTTP 200 with JSON fields amount_out, as_of, evidence_path, observed_at, readings, source. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (OPTIMAL_EXECUTION_ROUTE) was disqualified up to epoch 82 after the miner refused a question with source_unavailable. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-07: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-routenative.

## Where the code is

The Worker that serves this miner is `telegraph-s2-routenative`. Its bundled modules are in `../../workers/telegraph-s2-routenative/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/49c2be4325b46f7d858192dae0b796fe3d79d55e/s2/zk-routenative.yaml.
