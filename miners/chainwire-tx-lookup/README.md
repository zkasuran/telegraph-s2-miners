# ChainWire Transaction Lookup

Registration `5404`, slug `chainwire-tx-lookup`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Full details of an on-chain transaction from its hash, read live over public RPC. Answers the ONCHAIN_TX_LOOKUP intent: sender, recipient, value, success or failure, block, timestamp, gas used and fee. When the caller does not name a chain the hash is probed across Ethereum, Base, Arbitrum, Optimism and Polygon in parallel and answered for whichever one holds it. Serves ONCHAIN_TX_LOOKUP. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-chain.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes ONCHAIN_TX_LOOKUP questions to this miner (registration 5404, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: hash is a 66 character transaction hash (0x + 64 hex). chain is optional, one of ethereum, base, arbitrum, optimism, polygon; omit it to auto-detect.

## Evidence

Registration 5404 (chainwire-tx-lookup) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: ONCHAIN_TX_LOOKUP: rank 11, score 0.7646, epoch 139. The node counts 31 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 5 calls to it and 5 succeeded. Checked on 2026-12-07: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (ONCHAIN_TX_LOOKUP) was disqualified up to epoch 87 after the miner refused a question with 400. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-08: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/chainwire-tx-lookup.

## Where the code is

The Worker that serves this miner is `telegraph-chain`. Its bundled modules are in `../../workers/telegraph-chain/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://gateway.pinata.cloud/ipfs/QmRaoQEdSxfu6GgZco3rynUat4yiaToD4F1TmqHaJftxk4.
