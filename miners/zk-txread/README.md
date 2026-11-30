# ChainWire Verified Transaction Read

Registration `7310731`, slug `zk-txread`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Read a transaction on its explicitly requested EVM network. Transaction and inclusion facts are checked against available independent public RPC operators; source coverage and missing receipt fields are disclosed. Absence requires corroboration and is scoped to the requested network. Native transfer value excludes fees and internal transfers and is unknown without verified execution. Serves ONCHAIN_TX_LOOKUP. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-chain.margyn.workers.dev/tx?tx_hash=0xb7e643e097101f2e7364c26f08dd8c5c642e2de47707596de348dd312cf0b1b6&chain=ethereum" 2. Expect HTTP 200 and JSON with fields as_of, block_number, chain, chain_id, confidence, detailed_summary. 3. Through Telegraph the node routes ONCHAIN_TX_LOOKUP questions to this miner (registration 7310731, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 7310731 (zk-txread) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: ONCHAIN_TX_LOOKUP: rank 4, score 0.1578, epoch 84. The node counts 15 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, block_number, chain, chain_id, confidence, detailed_summary. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-txread.

## Where the code is

The Worker that serves this miner is `telegraph-chain`. Its bundled modules are in `../../workers/telegraph-chain/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/2c2c0f38797b8352d4b83a246c896953797b12bd/s2/zk-txread.yaml.
