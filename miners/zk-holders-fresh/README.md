# ChainWire Dated Holder Observations

Registration `73606`, slug `zk-holders-fresh`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-attributed distinct token-holder addresses from GeckoTerminal's public beta token-info index. Counts retain the provider update timestamp; two-minute reuse and at most fifteen-minute explicitly stale fallback. Ethereum, Base, Arbitrum, Polygon and Optimism. Missing counts are failures, never zero. Indexes can disagree; the observation is not independently verified. Serves TOKEN_HOLDER_COUNT. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-chain.margyn.workers.dev/holders?token=USDC&chain=ethereum" 2. Expect HTTP 200 and JSON with fields as_of, attribution, chain, chain_id, confidence, contract_address. 3. Through Telegraph the node routes TOKEN_HOLDER_COUNT questions to this miner (registration 73606, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Public source allows approximately 10 calls/minute; use no more than 6 requests/minute on this miner.

## Evidence

Registration 73606 (zk-holders-fresh) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TOKEN_HOLDER_COUNT: rank 7, score 0.0747, epoch 86. The node counts 7 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, chain, chain_id, confidence, contract_address. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-holders-fresh.

## Where the code is

The Worker that serves this miner is `telegraph-chain`. Its bundled modules are in `../../workers/telegraph-chain/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/bb69fbd106bd76edd659c74299aabd62e6f12b04/s2/zk-holders-fresh.yaml.
