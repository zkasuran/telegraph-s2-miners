# RouteClear Confirmed Execution Decisions

Registration `78478`, slug `zk-routeclear`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Exactly 1 ETH into Ethereum mainnet USDC. Two public RPC operators match 484 hash-pinned contract results across a bounded multivenue route search. Count-aware direct splits preserve economical lower-swap alternatives. Compact answers report exact gross output, fee-adjusted impact and conditional extra-cost ceilings; structured plans and original source evidence are available. Serves OPTIMAL_EXECUTION_ROUTE. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-routeclear.margyn.workers.dev/route?pair=ETH%2FUSDC" 2. Expect HTTP 200 and JSON with fields amount_out, answer, as_of, block_hash, block_number, confirmed_sources. 3. Through Telegraph the node routes OPTIMAL_EXECUTION_ROUTE questions to this miner (registration 78478, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Conservative cap of 200 node calls per day; free public RPC capacity is best-effort.

## Evidence

Registration 78478 (zk-routeclear) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: OPTIMAL_EXECUTION_ROUTE: rank 9, score 0.1508, epoch 82. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields amount_out, answer, as_of, block_hash, block_number, confirmed_sources. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-routeclear.

## Where the code is

The Worker that serves this miner is `telegraph-s2-routeclear`. Its bundled modules are in `../../workers/telegraph-s2-routeclear/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/7ab93e997178f5fbc4e1f7a6db2f9238160eae32/s2/zk-routeclear.yaml.
