# VerifyWire Cross-Chain State Observations

Registration `973707`, slug `zk-xstate-general`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Observes ERC-20 totalSupply or compares one explicit read-only EVM contract call across named chains for CROSS_CHAIN_STATE_VERIFY_GENERAL. Each state read is pinned to its reported canonical block hash. Reports source errors, coverage and second-RPC corroboration separately. Serves CROSS_CHAIN_STATE_VERIFY. Mission fit: Conflict Intelligence, Exchange, Stablecoin (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes CROSS_CHAIN_STATE_VERIFY questions to this miner (registration 973707, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 973707 (zk-xstate-general) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CROSS_CHAIN_STATE_VERIFY: rank 19, score 0, epoch 68. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-xstate-general.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/64052276132ee35f616482463b9e12391461ee26/s2/zk-xstate-general.yaml.
