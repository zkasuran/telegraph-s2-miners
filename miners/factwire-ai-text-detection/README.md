# FactWire AI Text Detection

Registration `4409`, slug `factwire-ai-text-detection`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

AI text detection for a passage, answered by a language model at request time. Send the text or the whole question and the miner returns a hedged verdict, Likely AI, Likely human or Uncertain, then the linguistic signals it read, then a plain statement that AI text detection is not reliable and this is a low confidence assessment, not proof. Serves AI_TEXT_DETECTION. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-fact.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes AI_TEXT_DETECTION questions to this miner (registration 4409, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: text is the passage to assess or the whole question. A single passage, not a batch.

## Evidence

Registration 4409 (factwire-ai-text-detection) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: AI_TEXT_DETECTION: rank 3, score 0.1404, epoch 103. The node counts 1 requests served by this miner. Checked on 2026-12-02: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/factwire-ai-text-detection.

## Where the code is

The Worker that serves this miner is `telegraph-fact`. Its bundled modules are in `../../workers/telegraph-fact/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-factwire-miner/main/factwire-ai-text-detection.yaml.
