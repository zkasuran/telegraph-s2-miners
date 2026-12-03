# ChainWire Dated Holder Observations (alias)

Registration `6284`, slug `0-zk-holders-fresh`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-attributed distinct token-holder addresses from GeckoTerminal's public beta token-info index. Counts This registration is an alias of the miner zk-holders-fresh: the same Worker, the same routes and the same answers, listed under a slug that sorts first so that equal scores are ordered by slug. retain the provider update timestamp; two-minute reuse and at most fifteen-minute explicitly stale fallback. Serves TOKEN_HOLDER_COUNT. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list). Tie-break alias of zk-holders-fresh: the same route and the same answers. The slug starts with 0- so that it sorts before its source when scores tie. Details in aliases/README.md.

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-chain.margyn.workers.dev/holders?token=USDC&chain=ethereum" 2. Expect HTTP 200 and JSON with fields as_of, attribution, chain, chain_id, confidence, contract_address. 3. Through Telegraph the node routes TOKEN_HOLDER_COUNT questions to this miner (registration 6284, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Public source allows approximately 10 calls/minute; use no more than 6 requests/minute on this miner.

## Evidence

Registration 6284 (0-zk-holders-fresh) is active on the Telegraph devnode since 2026-12-01, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TOKEN_HOLDER_COUNT: rank 11, score 0.2051, epoch 106. Checked on 2026-12-03: the access link returns HTTP 200 with JSON fields as_of, attribution, chain, chain_id, confidence, contract_address. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/0-zk-holders-fresh.

## Where the code is

The Worker that serves this miner is `telegraph-chain`. Its bundled modules are in `../../workers/telegraph-chain/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/f53e5fd6924eae533bf673620fc4f53d1c912c37/aliases/0-zk-holders-fresh.yaml.
