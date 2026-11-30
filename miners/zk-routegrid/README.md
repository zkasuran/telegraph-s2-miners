# RouteGrid Verified Ethereum Routing

Registration `78465`, slug `zk-routegrid`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Keyless block-pinned quotes for exactly 1 ETH into Ethereum USDC. Compares Uniswap V2/V3, Pancake V3 and Sushi V2 direct routes, DAI/USDT hub paths and tenth-ETH split allocations. Combines shared hub proceeds before their final swap to avoid double counting. Returns the highest gross output in its bounded search, integer USDC base units, explicit scope and reproducible pool evidence. Serves OPTIMAL_EXECUTION_ROUTE. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-routegrid.margyn.workers.dev/route?pair=ETH%2FUSDC" 2. Expect HTTP 200 and JSON with fields amount_out, as_of, observed_at, readings, source, status. 3. Through Telegraph the node routes OPTIMAL_EXECUTION_ROUTE questions to this miner (registration 78465, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: This miner conservatively caps node traffic at 200 calls per day. Only the fixed ETH/USDC enum, at most 32 bytes, is accepted.

## Evidence

Registration 78465 (zk-routegrid) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: OPTIMAL_EXECUTION_ROUTE: rank 4, score 0.1818, epoch 82. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields amount_out, as_of, observed_at, readings, source, status. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-routegrid.

## Where the code is

The Worker that serves this miner is `telegraph-s2-routegrid`. Its bundled modules are in `../../workers/telegraph-s2-routegrid/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/0676d907ec9ad5d35fa0693bdfa33f8c671d2abf/s2/zk-routegrid.yaml.
