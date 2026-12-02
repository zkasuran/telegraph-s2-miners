# PublicNode Ethereum finalized validator effective balance

Registration `6057`, slug `truth-validator-publicnode`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Public Ethereum consensus ledger facts from the keyless PublicNode Beacon REST API. Serves VALIDATOR_PERFORMANCE_VERIFY. Mission fit: Asset Management, Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://ethereum-beacon-api.publicnode.com/eth/v1/beacon/states/finalized/validators/1" 2. Expect HTTP 200 and JSON with fields data. 3. Through Telegraph the node routes VALIDATOR_PERFORMANCE_VERIFY questions to this miner (registration 6057, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6057 (truth-validator-publicnode) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: VALIDATOR_PERFORMANCE_VERIFY: rank 13, score 0.0971, epoch 104. The node counts 18 requests served by this miner. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields data. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/truth-validator-publicnode.

## Where the code is

The Worker that serves this miner is `ethereum-beacon-api`. Its bundled modules are in `../../workers/ethereum-beacon-api/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/a110f3ea3f9f0e8093b04415ad8621e98ebc3f13/s2/truth-validator-publicnode.yaml.
