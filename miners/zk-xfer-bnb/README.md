# VerifyWire Named BNB Smart Chain Transfer Verification

Registration `70264`, slug `zk-xfer-bnb`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Verify one transaction on named BNB Smart Chain mainnet (BSC, chain ID 56), Ethereum, Base, Arbitrum, Optimism, Polygon, Sepolia, Base Sepolia or Bitcoin. Reads two independent public providers and reconciles transaction contents, receipt inclusion and canonical block hashes. Reports exact native and emitted token amounts, receipt status, parties, block and inclusive confirmations. Serves CRYPTO_TRANSFER_VERIFY. Mission fit: Asset Management, Consumer Automation, Model Economy (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes CRYPTO_TRANSFER_VERIFY questions to this miner (registration 70264, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 70264 (zk-xfer-bnb) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CRYPTO_TRANSFER_VERIFY: rank 3, score 0.1651, epoch 87. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-xfer-bnb.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/6c328bbb995db71071c22d9fadc5b2375e1bb5a0/s2/zk-xfer-bnb.yaml.
