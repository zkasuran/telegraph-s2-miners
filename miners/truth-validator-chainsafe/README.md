# ChainSafe Lodestar Ethereum finalized validator effective balance

Registration `6056`, slug `truth-validator-chainsafe`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Public Ethereum consensus ledger facts from the keyless ChainSafe Lodestar Beacon REST API. Serves VALIDATOR_PERFORMANCE_VERIFY. Mission fit: Asset Management, Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://lodestar-mainnet.chainsafe.io/eth/v1/beacon/states/finalized/validators/1" 2. Expect HTTP 200 and JSON with fields data. 3. Through Telegraph the node routes VALIDATOR_PERFORMANCE_VERIFY questions to this miner (registration 6056, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6056 (truth-validator-chainsafe) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: VALIDATOR_PERFORMANCE_VERIFY: rank 12, score 0.0851, epoch 103. The node counts 12 requests served by this miner. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields data. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/truth-validator-chainsafe.

## Where the code is

The Worker that serves this miner is `lodestar-mainnet`. Its bundled modules are in `../../workers/lodestar-mainnet/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/de1123b741638b43c81df5c9a7e0ffb075023b3d/s2/truth-validator-chainsafe.yaml.
