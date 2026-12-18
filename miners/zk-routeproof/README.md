# RouteProof Ethereum Pool Quotes

Registration `5013`, slug `zk-routeproof`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Keyless block-pinned quotes for selling exactly 1 ETH into USDC on Ethereum. Compares four direct Uniswap V3 fee tiers through a single read-only RPC call. Reports the highest quoted USDC output, pool fees and price impact with evidence that a second RPC can reproduce at the same block. Serves OPTIMAL_EXECUTION_ROUTE. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-routeproof.margyn.workers.dev/route?pair=ETH%2FUSDC" 2. Expect HTTP 200 and JSON with fields amount_out, amount_out_usdc, as_of, attribution, best_route, confidence. 3. Through Telegraph the node routes OPTIMAL_EXECUTION_ROUTE questions to this miner (registration 5013, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: This miner declares a conservative node-wide cap of 200 requests per day. Pair is the fixed canonical ETH/USDC enum, at most 32 bytes.

## Evidence

Registration 5013 (zk-routeproof) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: OPTIMAL_EXECUTION_ROUTE: rank 25, score 0.0026, epoch 214. Checked on 2026-12-18: the access link returns HTTP 200 with JSON fields amount_out, amount_out_usdc, as_of, attribution, best_route, confidence. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-routeproof.

## Where the code is

The Worker that serves this miner is `telegraph-s2-routeproof`. Its bundled modules are in `../../workers/telegraph-s2-routeproof/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/6385c04ca9587b32a8ddc1fb5c4750490afbfdb4/s2/zk-routeproof.yaml.
