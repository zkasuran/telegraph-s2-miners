# ZK Authenticated Ethereum Account Metrics

Registration `732261`, slug `zk-ocmn`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Exact Ethereum mainnet native balance in Gwei and account nonce (tx_count) at the requested integer block. Account inclusion/exclusion proof authenticates both fields against a canonical state root witnessed by two named public RPC services. Historical finalized proof reuse retains original observation clocks. Account nonce is not a count of transfers or received transactions. Serves ONCHAIN_METRIC_VERIFY. Mission fit: Asset Management, Exchange, Stablecoin (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/metric?address=0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045&block=18000000" 2. Expect HTTP 200 and JSON with fields account_exists, account_proof, address, anchor_cache, anchor_observed_at, anchor_reused. 3. Through Telegraph the node routes ONCHAIN_METRIC_VERIFY questions to this miner (registration 732261, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 732261 (zk-ocmn) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: ONCHAIN_METRIC_VERIFY: rank 10, score 0.1605, epoch 87. The node counts 13 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 1 calls to it and 0 succeeded. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields account_exists, account_proof, address, anchor_cache, anchor_observed_at, anchor_reused. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-ocmn.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/bf90aee8c4845bcb082143fe807e03cd073d604d/s2/zk-ocmn.yaml.
