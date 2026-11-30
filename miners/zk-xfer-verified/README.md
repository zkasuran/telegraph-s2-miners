# VerifyWire Corroborated Transfer Verification

Registration `70174`, slug `zk-xfer-verified`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Verify one real transaction from its hash on Ethereum, Base, Arbitrum, Optimism, Polygon, Ethereum Sepolia, Base Sepolia or Bitcoin mainnet. Reads two independent public providers, reconciles inclusion and contents and returns parties, native value, confirmations and correctly scoped execution/blob/L1 fees. Transfer-event amounts use token metadata at the containing block only when independently corroborated. Serves CRYPTO_TRANSFER_VERIFY. Mission fit: Asset Management, Consumer Automation, Model Economy (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes CRYPTO_TRANSFER_VERIFY questions to this miner (registration 70174, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 70174 (zk-xfer-verified) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CRYPTO_TRANSFER_VERIFY: rank 5, score 0.165, epoch 87. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-xfer-verified.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/989417bf67aed067b307010025414ebe5bce6465/s2/zk-xfer-verified.yaml.
