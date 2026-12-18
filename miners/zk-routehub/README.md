# RouteHub Verified Ethereum Routing

Registration `5008`, slug `zk-routehub`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Block-pinned execution quotes for exactly 1 ETH into Ethereum USDC. Retains Uniswap V2/V3/V4, Pancake V3 and Sushi V2 routes and adds native ETH/USDT/USDC V4 paths with disjoint 0.05-ETH allocations. Gives bounded highest gross output, complete pool/token flows and simpler cost alternatives. Pool fees and market impact included; network gas excluded. Serves OPTIMAL_EXECUTION_ROUTE. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-routehub.margyn.workers.dev/route?pair=ETH%2FUSDC" 2. Expect HTTP 200 and JSON with fields amount_out, as_of, evidence_path, observed_at, readings, source. 3. Through Telegraph the node routes OPTIMAL_EXECUTION_ROUTE questions to this miner (registration 5008, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: This miner conservatively caps node traffic at 200 calls per day. Fixed ETH/USDC enum only, at most 32 bytes.

## Evidence

Registration 5008 (zk-routehub) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: OPTIMAL_EXECUTION_ROUTE: rank 14, score 0.0031, epoch 214. Checked on 2026-12-18: the access link returns HTTP 200 with JSON fields amount_out, as_of, evidence_path, observed_at, readings, source. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-routehub.

## Where the code is

The Worker that serves this miner is `telegraph-s2-routehub`. Its bundled modules are in `../../workers/telegraph-s2-routehub/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/e0822cd0e83592ca5d20bb414d254a4fb976e1dd/s2/zk-routehub.yaml.
