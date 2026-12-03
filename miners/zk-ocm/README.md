# ZK Pinned Ethereum Balance

Registration `4903`, slug `zk-ocm`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Verify an Ethereum mainnet address's native ETH balance at a requested block. Returns exact decimal Gwei, ETH and wei strings, the resolved block hash and two independent public RPC sources. Both nodes must agree on the block header and balance. Historical requests never fall back to latest. Serves ONCHAIN_METRIC_VERIFY. Mission fit: Asset Management, Exchange, Stablecoin (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/metric?address=0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045&block=18000000" 2. Expect HTTP 200 and JSON with fields account_exists, account_proof, address, anchor_cache, anchor_observed_at, anchor_reused. 3. Through Telegraph the node routes ONCHAIN_METRIC_VERIFY questions to this miner (registration 4903, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 4903 (zk-ocm) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: ONCHAIN_METRIC_VERIFY: rank 16, score 0.0001, epoch 108. The node counts 2 requests served by this miner. Checked on 2026-12-03: the access link returns HTTP 200 with JSON fields account_exists, account_proof, address, anchor_cache, anchor_observed_at, anchor_reused. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-ocm.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/df90a088aed2da9cbb398c5cc80e0cbb23765006/s2/zk-ocm.yaml.
