# VerifyWire Crypto Transfer Verify

Registration `4431`, slug `verifywire-crypto-transfer`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Verifies an on-chain transaction from its hash and covers what the intent asks: the status, the gas fee burned under EIP-1559, the sender and recipient, plus the block confirmations. Read live from the transaction, its receipt and the block over public RPC. When the caller does not name a chain the hash is probed across Ethereum, Base, Arbitrum, Optimism and Polygon and answered for whichever holds it. Serves CRYPTO_TRANSFER_VERIFY. Mission fit: Asset Management, Consumer Automation, Model Economy (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes CRYPTO_TRANSFER_VERIFY questions to this miner (registration 4431, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: hash is a 66 character transaction hash (0x and 64 hex). chain is optional, one of ethereum, base, arbitrum, optimism, polygon; omit it to auto-detect.

## Evidence

Registration 4431 (verifywire-crypto-transfer) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CRYPTO_TRANSFER_VERIFY: rank 14, score 0.0014, epoch 214. Checked on 2026-12-18: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/verifywire-crypto-transfer.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/verifywire-crypto-transfer.yaml.
