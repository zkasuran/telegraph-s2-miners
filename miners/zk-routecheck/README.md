# RouteCheck Independently Confirmed Ethereum Routing

Registration `5005`, slug `zk-routecheck`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Real block-pinned quotes for exactly 1 ETH into Ethereum USDC, comparing Uniswap V2/V3/V4, Pancake V3 and Sushi V2 routes and disjoint splits. Requires two distinct public RPC operators to agree on all 416 contract results and economic block identity before publishing amount_out. Gives selected pool/token flows, simpler alternatives, fee-adjusted price impact, conditional gas budgets and content-addressed source proof. Serves OPTIMAL_EXECUTION_ROUTE. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-routecheck.margyn.workers.dev/route?pair=ETH%2FUSDC" 2. Expect HTTP 200 and JSON with fields amount_out, as_of, evidence_path, observed_at, readings, source. 3. Through Telegraph the node routes OPTIMAL_EXECUTION_ROUTE questions to this miner (registration 5005, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Conservative miner operating cap of 200 node calls per day. Fixed ETH/USDC enum only, at most 32 bytes.

## Evidence

Registration 5005 (zk-routecheck) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: OPTIMAL_EXECUTION_ROUTE: rank 11, score 0.0029, epoch 140. Checked on 2026-12-08: the access link returns HTTP 200 with JSON fields amount_out, as_of, evidence_path, observed_at, readings, source. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-routecheck.

## Where the code is

The Worker that serves this miner is `telegraph-s2-routecheck`. Its bundled modules are in `../../workers/telegraph-s2-routecheck/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/44a88cf3a992b19d9f9455e861e6e031988201d0/s2/zk-routecheck.yaml.
