# Bounded Chat Answers

Registration `202611202`, slug `zkasuran-s2-chat`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Generated chat answers with canonical reply, verdict and brief fields. A persistent twenty-call daily budget bounds the shared subscription. Answers are not independently verified facts or calibrated forecasts. Serves CHAT_COMPLETION. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-text.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes CHAT_COMPLETION questions to this miner (registration 202611202, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Message is at most 256 UTF-8 bytes. At most twenty attempts per UTC day, shared by all callers.

## Evidence

Registration 202611202 (zkasuran-s2-chat) is active on the Telegraph devnode since 2026-11-20, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CHAT_COMPLETION: rank 18, score 0, epoch 68. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zkasuran-s2-chat.

## Where the code is

The Worker that serves this miner is `telegraph-text`. Its bundled modules are in `../../workers/telegraph-text/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/a3ddc5a98ef57353f056344400cb997005c1b67a/s2/seven-miners/chat-completion.yaml.
