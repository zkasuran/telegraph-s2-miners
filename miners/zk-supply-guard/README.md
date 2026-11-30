# VerifyWire Pinned Token Supply

Registration `77834`, slug `zk-supply-guard`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

ERC-20 current total supply in exact whole-token units, read from public RPC and independently corroborated. Reports token identity, canonical block hash, observation time and source URLs. Rejects conflicting subjects and blocks. Does not substitute circulating, global cross-chain, lifetime-minted or native ETH supply. Serves TOKEN_TOTAL_SUPPLY_VERIFY. Mission fit: Asset Management, Exchange (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/supply?token=USDC" 2. Expect HTTP 200 and JSON with fields answer, as_of, attribution, block_constraint, block_hash, block_number. 3. Through Telegraph the node routes TOKEN_TOTAL_SUPPLY_VERIFY questions to this miner (registration 77834, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 77834 (zk-supply-guard) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TOKEN_TOTAL_SUPPLY_VERIFY: rank 17, score 0, epoch 76. The node counts 1 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, as_of, attribution, block_constraint, block_hash, block_number. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-supply-guard.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/32b6da122d24193f290a49b7564f4a17a7258d7e/s2/zk-supply-guard.yaml.
