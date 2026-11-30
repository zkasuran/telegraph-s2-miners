# ChainWire Sourced Token Holders

Registration `73102`, slug `zk-holders-pro`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Distinct token holder addresses from the token's named chain through the supported Blockscout Universal API. Canonical numeric count, token identity, source URL and observation timestamp. Two-minute reuse and at most fifteen-minute explicitly stale fallback; unavailable sources are never converted to zero. Requires an operator-installed Blockscout developer key inside the worker. Serves TOKEN_HOLDER_COUNT. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-chain.margyn.workers.dev/holders?token=USDC&chain=ethereum" 2. Expect HTTP 200 and JSON with fields as_of, attribution, chain, chain_id, confidence, contract_address. 3. Through Telegraph the node routes TOKEN_HOLDER_COUNT questions to this miner (registration 73102, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 73102 (zk-holders-pro) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TOKEN_HOLDER_COUNT: rank 8, score 0.0747, epoch 86. The node counts 24 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, chain, chain_id, confidence, contract_address. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-holders-pro.

## Where the code is

The Worker that serves this miner is `telegraph-chain`. Its bundled modules are in `../../workers/telegraph-chain/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/c6ac3839086b9c3f20d85cbcc4c230d7d8277dcf/s2/zk-holders-pro.yaml.
