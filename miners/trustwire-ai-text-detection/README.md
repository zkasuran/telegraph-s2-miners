# TrustWire AI Text Detection

Registration `4989`, slug `trustwire-ai-text-detection`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

AI text detection for a passage, answered by a language model at request time. Send the text or the whole question and the miner returns a hedged verdict, Likely AI, Likely human or Uncertain, then the signals it read, then a plain statement that AI text detection is not reliable and this is a low confidence assessment, not proof. Serves AI_TEXT_DETECTION. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trust.margyn.workers.dev/ai-detect" 2. Expect HTTP 200 and JSON with fields as_of, confidence, summary. 3. Through Telegraph the node routes AI_TEXT_DETECTION questions to this miner (registration 4989, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: text is the passage to assess or the whole question. A single passage, not a batch.

## Evidence

Registration 4989 (trustwire-ai-text-detection) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: AI_TEXT_DETECTION: rank 10, score 0.0023, epoch 131. The node counts 3 requests served by this miner. Checked on 2026-12-06: the access link returns HTTP 200 with JSON fields as_of, confidence, summary. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/trustwire-ai-text-detection.

## Where the code is

The Worker that serves this miner is `telegraph-trust`. Its bundled modules are in `../../workers/telegraph-trust/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/0a41285a59e31bc49cf78366e990c786de71ebd5/s2/trustwire-ai-text-detection.yaml.
