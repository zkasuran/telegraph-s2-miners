# FactWire Content Verification

Registration `4408`, slug `factwire-content-verification`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Content verification for a claim or a piece of content, answered by a language model at request time. Send the claim or the whole question and the miner returns a one word verdict, Accurate or Inaccurate, followed by a short factual explanation naming the correct facts. The answer is produced with MiniMax under a commercial plan held by the operator, so this miner is not keyless. Serves the CONTENT_VERIFICATION intent. Serves CONTENT_VERIFICATION. Mission fit: Consumer Platform (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-fact.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes CONTENT_VERIFICATION questions to this miner (registration 4408, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: text is the claim to verify or the whole question. A single passage, not a batch.

## Evidence

Registration 4408 (factwire-content-verification) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CONTENT_VERIFICATION: rank 13, score 0.0015, epoch 208. Checked on 2026-12-17: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/factwire-content-verification.

## Where the code is

The Worker that serves this miner is `telegraph-fact`. Its bundled modules are in `../../workers/telegraph-fact/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-factwire-miner/main/factwire-content-verification.yaml.
