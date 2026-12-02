# TrustWire Content Moderation

Registration `4414`, slug `trustwire-content-moderation`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Content moderation for a user message, answered by a language model at request time. Send the message or the whole question and the miner classifies it against a standard safety policy, leading with Allowed or Flagged and the most relevant category, then a short reason and whether it should be allowed. The answer is produced with MiniMax under a commercial plan held by the operator, so this miner is not keyless. Serves CONTENT_MODERATION. Mission fit: Consumer Platform (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trust.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes CONTENT_MODERATION questions to this miner (registration 4414, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: text is the message to moderate or the whole question. A single passage, not a batch.

## Evidence

Registration 4414 (trustwire-content-moderation) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CONTENT_MODERATION: rank 5, score 0.3381, epoch 105. The node counts 52 requests served by this miner. Checked on 2026-12-02: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/trustwire-content-moderation.

## Where the code is

The Worker that serves this miner is `telegraph-trust`. Its bundled modules are in `../../workers/telegraph-trust/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-trustwire-miner/main/trustwire-content-moderation.yaml.
