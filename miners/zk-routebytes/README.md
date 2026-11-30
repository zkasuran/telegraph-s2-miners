# RouteBytes Verified Execution Plans

Registration `78476`, slug `zk-routebytes`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Exactly 1 ETH to Ethereum USDC: block-hash-pinned Uniswap V2/V3/V4, Pancake V3 and Sushi V2 bounded route/split search. Two public RPC operators reproduce all 416 results. Atomic inline proofs retain plain bytes across requests, fixing request-scoped stream reuse. Exact input allocations, fees and conditional extra-cost plan; gross quotes before gas. Serves OPTIMAL_EXECUTION_ROUTE. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-routebytes.margyn.workers.dev/route?pair=ETH%2FUSDC" 2. Expect HTTP 200 and JSON with fields amount_out, answer, as_of, block_hash, block_number, confirmed_sources. 3. Through Telegraph the node routes OPTIMAL_EXECUTION_ROUTE questions to this miner (registration 78476, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Conservative operating cap of 200 node calls per day.

## Evidence

Registration 78476 (zk-routebytes) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: OPTIMAL_EXECUTION_ROUTE: rank 7, score 0.1614, epoch 87. The node counts 1 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields amount_out, answer, as_of, block_hash, block_number, confirmed_sources. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-routebytes.

## Where the code is

The Worker that serves this miner is `telegraph-s2-routebytes`. Its bundled modules are in `../../workers/telegraph-s2-routebytes/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/5dc5f9745b234d9d5f1ac736b2adad3ac4e05284/s2/zk-routebytes.yaml.
