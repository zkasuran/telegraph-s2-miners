# TradeWire Social Bot Detection

Registration `4494`, slug `tradewire-social-bot-detection`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Assess whether a social media account is automated, from the account signals in the request. Send the follower and following counts, the account age, the post volume, the username and the profile state. Serves SOCIAL_BOT_DETECTION. Mission fit: Conflict Intelligence, Consumer Platform, Exchange (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trade.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes SOCIAL_BOT_DETECTION questions to this miner (registration 4494, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: question is the account and its signals to assess. A single account, not a batch. The miner judges the described signals, it does not fetch a live account.

## Evidence

Registration 4494 (tradewire-social-bot-detection) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SOCIAL_BOT_DETECTION: rank 10, score 0.0022, epoch 130. The node counts 48 requests served by this miner. Checked on 2026-12-06: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/tradewire-social-bot-detection.

## Where the code is

The Worker that serves this miner is `telegraph-trade`. Its bundled modules are in `../../workers/telegraph-trade/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/tradewire-social-bot-detection.yaml.
