# TrustWire Content Verification

Registration `4988`, slug `trustwire-content-verification`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Content verification for a claim or a piece of content, answered by a language model at request time. Send the claim or the whole question and the miner returns a one word verdict, Accurate or Inaccurate, followed by a short factual explanation naming the correct facts. The answer is produced with MiniMax under a commercial plan held by the operator, so this miner is not keyless. Serves the CONTENT_VERIFICATION intent. Serves CONTENT_VERIFICATION. Mission fit: Consumer Platform (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trust.margyn.workers.dev/verify" 2. Expect HTTP 200 and JSON with fields answer, as_of, evidence, intent, retrieval_version, scope. 3. Through Telegraph the node routes CONTENT_VERIFICATION questions to this miner (registration 4988, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: text is the claim to verify or the whole question. A single passage, not a batch.

## Evidence

Registration 4988 (trustwire-content-verification) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CONTENT_VERIFICATION: rank 4, score 0.4111, epoch 102. The node counts 5 requests served by this miner. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields answer, as_of, evidence, intent, retrieval_version, scope. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/trustwire-content-verification.

## Where the code is

The Worker that serves this miner is `telegraph-trust`. Its bundled modules are in `../../workers/telegraph-trust/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/f49fbda2b493bf0a0f16bfd70707f1ff3c6eaf8d/s2/trustwire-content-verification.yaml.
