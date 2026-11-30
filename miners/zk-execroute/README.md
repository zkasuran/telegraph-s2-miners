# ZK Ethereum Execution Route

Registration `70282`, slug `zk-execroute`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Keyless Ethereum mainnet quotes for exactly 1 ETH into USDC using MEV Blocker public RPC. Compares eight fixed Uniswap V2/V3 direct and multi-hop routes at one block. Reports the highest output after pool fees and price impact but before gas. Refuses incomplete or stale comparisons; this is a bounded search, not a global optimum. Serves OPTIMAL_EXECUTION_ROUTE. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-execroute.margyn.workers.dev/route?pair=ETH%2FUSDC" 2. Expect HTTP 200 and JSON with fields amount_in_wei, amount_out, amount_out_usdc, as_of, best_route, block_number. 3. Through Telegraph the node routes OPTIMAL_EXECUTION_ROUTE questions to this miner (registration 70282, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Only ETH/USDC with exactly 1 ETH on Ethereum mainnet is supported. Conservative miner read budget of 150 calls per five minutes.

## Evidence

Registration 70282 (zk-execroute) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: OPTIMAL_EXECUTION_ROUTE: rank 12, score 0.1414, epoch 82. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields amount_in_wei, amount_out, amount_out_usdc, as_of, best_route, block_number. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-execroute.

## Where the code is

The Worker that serves this miner is `telegraph-s2-execroute`. Its bundled modules are in `../../workers/telegraph-s2-execroute/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/30e3fc3444c6de45c7aaa100ccb67af86efbb0ab/s2/zk-execroute.yaml.
