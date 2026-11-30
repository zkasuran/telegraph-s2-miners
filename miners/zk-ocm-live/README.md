# ZK Live Pinned Ethereum Balance

Registration `73206`, slug `zk-ocm-live`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Read an Ethereum mainnet address's native ETH balance at the requested integer block. Every successful answer requires exact agreement from two independent public RPC services at the same canonical block hash. Returns numeric Gwei and lossless wei, Gwei and ETH companion strings with source timestamps. Never substitutes latest for historical state. Serves ONCHAIN_METRIC_VERIFY. Mission fit: Asset Management, Exchange, Stablecoin (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/metric?address=0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045&block=18000000" 2. Expect HTTP 200 and JSON with fields account_exists, account_proof, address, anchor_cache, anchor_observed_at, anchor_reused. 3. Through Telegraph the node routes ONCHAIN_METRIC_VERIFY questions to this miner (registration 73206, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 73206 (zk-ocm-live) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: ONCHAIN_METRIC_VERIFY: rank 8, score 0.1605, epoch 87. The node counts 2 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields account_exists, account_proof, address, anchor_cache, anchor_observed_at, anchor_reused. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-ocm-live.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/9317e00757b0c0d0bb5913484cfcd340a133dd95/s2/zk-ocm-live.yaml.
