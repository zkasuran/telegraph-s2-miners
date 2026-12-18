# RouteBrief Confirmed Ethereum Execution Decision

Registration `5099`, slug `zk-routebrief`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Keyless block-pinned quotes for exactly 1 ETH into Ethereum USDC, with two public RPC operators confirming all 416 contract results. Compares Uniswap V2/V3/V4, Pancake V3 and Sushi V2 paths and disjoint splits in a bounded search. Returns exact highest gross output and a concise factual execution cost decision; detailed pool allocations and economic evidence are linked. Serves OPTIMAL_EXECUTION_ROUTE. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-routebrief.margyn.workers.dev/route?pair=ETH%2FUSDC" 2. Expect HTTP 200 and JSON with fields amount_out, answer, as_of, block_number, confirmed_sources, evidence_path. 3. Through Telegraph the node routes OPTIMAL_EXECUTION_ROUTE questions to this miner (registration 5099, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Conservative operating cap of 200 node calls per day. Exactly the fixed ETH/USDC pair, at most 32 bytes.

## Evidence

Registration 5099 (zk-routebrief) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: OPTIMAL_EXECUTION_ROUTE: rank 23, score 0.0028, epoch 214. Checked on 2026-12-18: the access link returns HTTP 200 with JSON fields amount_out, answer, as_of, block_number, confirmed_sources, evidence_path. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (OPTIMAL_EXECUTION_ROUTE) was disqualified up to epoch 87 after the miner refused a question with source_unavailable. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-18: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-routebrief.

## Where the code is

The Worker that serves this miner is `telegraph-s2-routebrief`. Its bundled modules are in `../../workers/telegraph-s2-routebrief/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/7b86d7127c340c4bedf9114e622e662b4164a898/s2/zk-routebrief.yaml.
