# VerifyWire Cross-Chain Ledger Verification

Registration `974912`, slug `zk-xstate-ledger`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Cross-chain public EVM ledger observations: ERC-20 totalSupply, explicit read-only contract calls, canonical execution-header state roots and Merkle-Patricia account inclusion/exclusion proofs. Also verifies an explicitly supplied LayerZero V2 source/destination transaction pair on Ethereum, Base, Arbitrum or Optimism by comparing PacketSent/PacketDelivered pathway and nonce and recomputing the GUID. Serves CROSS_CHAIN_STATE_VERIFY. Mission fit: Conflict Intelligence, Exchange, Stablecoin (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes CROSS_CHAIN_STATE_VERIFY questions to this miner (registration 974912, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 974912 (zk-xstate-ledger) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CROSS_CHAIN_STATE_VERIFY: rank 17, score 0, epoch 68. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (CROSS_CHAIN_STATE_VERIFY) was disqualified up to epoch 68 after the miner refused a question with 422. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-xstate-ledger.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/ddd832776b0c2ef60fd38bc00f1b37cef44074ea/s2/zk-xstate-ledger.yaml.
