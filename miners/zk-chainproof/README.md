# ChainWire Cross-Checked Transaction Lookup

Registration `5051`, slug `zk-chainproof`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Public EVM transaction lookup with exact inclusion height cross-checked between independent RPC providers where available. Returns canonical status and native-value fields, raw Transfer events, source coverage and exact integer values. Missing or pruned receipts do not become pending or fabricated success. Serves ONCHAIN_TX_LOOKUP. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-chain.margyn.workers.dev/tx?tx_hash=0xb7e643e097101f2e7364c26f08dd8c5c642e2de47707596de348dd312cf0b1b6&chain=ethereum" 2. Expect HTTP 200 and JSON with fields as_of, block_number, chain, chain_id, confidence, detailed_summary. 3. Through Telegraph the node routes ONCHAIN_TX_LOOKUP questions to this miner (registration 5051, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Conservative 30 lookups/day ceiling; a cold lookup can use up to six 1RPC method calls against its advertised 200-request daily public allowance.

## Evidence

Registration 5051 (zk-chainproof) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: ONCHAIN_TX_LOOKUP: rank 13, score 0.0019, epoch 129. The node counts 61 requests served by this miner. Checked on 2026-12-06: the access link returns HTTP 200 with JSON fields as_of, block_number, chain, chain_id, confidence, detailed_summary. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-chainproof.

## Where the code is

The Worker that serves this miner is `telegraph-chain`. Its bundled modules are in `../../workers/telegraph-chain/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/835f10fb24240bcf32132eab9ec8629c62284a92/s2/zk-chainproof.yaml.
