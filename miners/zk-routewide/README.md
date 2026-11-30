# RouteWide Confirmed Ethereum Execution Plans

Registration `78477`, slug `zk-routewide`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Exactly 1 ETH to Ethereum mainnet USDC. Hash-pinned bounded Uniswap V2/V3/V4, Pancake V3 and Sushi V2/V3 route and split search. Two public RPC operators reproduce 484 contract results. Returns integer USDC base units and a deterministic execution plan with source, block and optional inline proof. Quotes include pool fees and price impact, before gas. Serves OPTIMAL_EXECUTION_ROUTE. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-routewide.margyn.workers.dev/route?pair=ETH%2FUSDC" 2. Expect HTTP 200 and JSON with fields amount_out, answer, as_of, block_hash, block_number, confirmed_sources. 3. Through Telegraph the node routes OPTIMAL_EXECUTION_ROUTE questions to this miner (registration 78477, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Conservative operating cap of 200 node calls per day; public RPC capacity is best-effort.

## Evidence

Registration 78477 (zk-routewide) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: OPTIMAL_EXECUTION_ROUTE: rank 10, score 0.1486, epoch 82. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields amount_out, answer, as_of, block_hash, block_number, confirmed_sources. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-routewide.

## Where the code is

The Worker that serves this miner is `telegraph-s2-routewide`. Its bundled modules are in `../../workers/telegraph-s2-routewide/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/1a9cf258774bad9bddaeb4c19ccaf14064ceedd4/s2/zk-routewide.yaml.
