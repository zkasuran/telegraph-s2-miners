# RouteGuard Verified Ethereum Routing

Registration `5004`, slug `zk-routeguard`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Keyless block-pinned quotes for exactly 1 ETH into Ethereum USDC. Compares ten direct pools, DAI/USDT hub routes and sparse 0.05-ETH split allocations. Returns the highest gross output in a bounded search, integer USDC base units, complete pool/token flows, an exact output-versus-pool-count frontier and break-even extra gas-cost budgets; actual network gas is excluded. Serves OPTIMAL_EXECUTION_ROUTE. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-routeguard.margyn.workers.dev/route?pair=ETH%2FUSDC" 2. Expect HTTP 200 and JSON with fields amount_out, as_of, evidence_path, observed_at, readings, source. 3. Through Telegraph the node routes OPTIMAL_EXECUTION_ROUTE questions to this miner (registration 5004, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: This miner conservatively caps node traffic at 200 calls per day. Fixed ETH/USDC enum only, at most 32 bytes.

## Evidence

Registration 5004 (zk-routeguard) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: OPTIMAL_EXECUTION_ROUTE: rank 13, score 0.0526, epoch 117. Checked on 2026-12-04: the access link returns HTTP 200 with JSON fields amount_out, as_of, evidence_path, observed_at, readings, source. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-routeguard.

## Where the code is

The Worker that serves this miner is `telegraph-s2-routeguard`. Its bundled modules are in `../../workers/telegraph-s2-routeguard/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/bd645586ed0241ac9d4174b0db461ab50516a17f/s2/zk-routeguard.yaml.
