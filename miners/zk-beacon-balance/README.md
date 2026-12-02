# VerifyWire Independently Verified Beacon Balance

Registration `6033`, slug `zk-beacon-balance`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Ethereum mainnet beacon validator effective balance in gwei, read at a pinned finalized state root and cross-checked between PublicNode and ChainSafe Lodestar. Reports the requested index, total balance separately, status, slashed flag, state root, finalized slot and exact source URLs. Does not infer uptime or APR. Serves VALIDATOR_PERFORMANCE_VERIFY. Mission fit: Asset Management, Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/beacon-validator?validator_index=1" 2. Expect HTTP 200 and JSON with fields as_of, attribution, balance_gwei, block_root, cache_hit, cache_max_age_seconds. 3. Through Telegraph the node routes VALIDATOR_PERFORMANCE_VERIFY questions to this miner (registration 6033, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6033 (zk-beacon-balance) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: VALIDATOR_PERFORMANCE_VERIFY: rank 14, score 0.0589, epoch 102. The node counts 10 requests served by this miner. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields as_of, attribution, balance_gwei, block_root, cache_hit, cache_max_age_seconds. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-beacon-balance.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/2df7406d132ab202abb6a77ddc9d301bb282ef3f/s2/zk-beacon-balance.yaml.
