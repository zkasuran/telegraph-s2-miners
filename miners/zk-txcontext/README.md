# ChainWire Context-Preserving Transaction Lookup

Registration `7377307`, slug `zk-txcontext`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-attributed transaction inclusion, execution status and exact requested and executed native value on Ethereum, Base, Arbitrum One, Optimism, Polygon, Ethereum Sepolia and Base Sepolia. Original questions are preserved alongside canonical parameters. Currency denominations and fee terms do not override explicit networks; contradictory network selectors fail. Serves ONCHAIN_TX_LOOKUP. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-chain.margyn.workers.dev/tx?tx_hash=0xb7e643e097101f2e7364c26f08dd8c5c642e2de47707596de348dd312cf0b1b6&chain=ethereum" 2. Expect HTTP 200 and JSON with fields as_of, block_number, chain, chain_id, confidence, detailed_summary. 3. Through Telegraph the node routes ONCHAIN_TX_LOOKUP questions to this miner (registration 7377307, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Operator-selected ceiling of 30 routed lookups per day; shared public-provider limits may reject requests sooner.

## Evidence

Registration 7377307 (zk-txcontext) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: ONCHAIN_TX_LOOKUP: rank 2, score 0.148, epoch 85. The node counts 7 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 7 calls to it and 7 succeeded. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, block_number, chain, chain_id, confidence, detailed_summary. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-txcontext.

## Where the code is

The Worker that serves this miner is `telegraph-chain`. Its bundled modules are in `../../workers/telegraph-chain/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/9123e23c338c6264baa7542a4253c201bf87337c/s2/zk-txcontext.yaml.
