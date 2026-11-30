# ZK Authenticated Pinned Ethereum Balance

Registration `732241`, slug `zk-ocmp`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Ethereum mainnet native ETH balance at the caller's exact integer block. On cold reads an account Merkle-Patricia inclusion/exclusion proof must authenticate the balance at a block state root witnessed by MEV Blocker and Nodies; the primary canonical-hash balance must agree. Returns numeric exact Gwei and lossless companion units. Serves ONCHAIN_METRIC_VERIFY. Mission fit: Asset Management, Exchange, Stablecoin (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/metric?address=0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045&block=18000000" 2. Expect HTTP 200 and JSON with fields account_exists, account_proof, address, anchor_cache, anchor_observed_at, anchor_reused. 3. Through Telegraph the node routes ONCHAIN_METRIC_VERIFY questions to this miner (registration 732241, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 732241 (zk-ocmp) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: ONCHAIN_METRIC_VERIFY: rank 11, score 0.1605, epoch 87. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields account_exists, account_proof, address, anchor_cache, anchor_observed_at, anchor_reused. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-ocmp.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/186583da606db6772bb620e04070d6d8f5d9f9dd/s2/zk-ocmp.yaml.
