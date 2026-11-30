# VerifyWire Wash Trading Detection

Registration `7378`, slug `verifywire-wash-trading`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

A heuristic read over a token's recent ERC-20 Transfer logs, scanned live over public RPC. It is a signal, not a proof of intent: it measures the patterns wash trading leaves behind. Reciprocal address pairs where value goes out and comes back, self-transfers, plus volume concentrated in a few senders all raise a bounded risk score the answer labels low, elevated or high. Serves WASH_TRADING_DETECTION. Mission fit: Asset Management, Exchange, Web3 Native and DeFi (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes WASH_TRADING_DETECTION questions to this miner (registration 7378, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: name a token by its address (0x...) or symbol. chain defaults to ethereum. blocks is the scan window and defaults to 120, capped at 600. The score is a heuristic over Transfer logs, not a proof of intent.

## Evidence

Registration 7378 (verifywire-wash-trading) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: WASH_TRADING_DETECTION: rank 11, score 0, epoch 68. The node counts 977 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 41 calls to it and 41 succeeded. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/verifywire-wash-trading.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/verifywire-wash-trading.yaml.
