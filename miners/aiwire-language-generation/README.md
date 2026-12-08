# AIWire Language Generation

Registration `2952`, slug `aiwire-language-generation`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Language generation for a request, answered by a language model at request time. Send the request or the whole question and the miner returns a direct, concise answer that covers the key facts the request asks for, with no preamble. The answer is produced with MiniMax under a commercial plan held by the operator, so this miner is not keyless. Serves the LANGUAGE_GENERATION intent. Serves LANGUAGE_GENERATION. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-ai.margyn.workers.dev/language-generation?prompt=Write+one+short+sentence+about+rain." 2. Expect HTTP 200 and JSON with fields as_of, attribution, confidence, intent, model, source. 3. Through Telegraph the node routes LANGUAGE_GENERATION questions to this miner (registration 2952, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: prompt is the request or the whole question. A single request, not a batch.

## Evidence

Registration 2952 (aiwire-language-generation) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: LANGUAGE_GENERATION: rank 10, score 0.0014, epoch 140. The node counts 140 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 1 calls to it and 1 succeeded. Checked on 2026-12-08: the access link returns HTTP 200 with JSON fields as_of, attribution, confidence, intent, model, source. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/aiwire-language-generation.

## Where the code is

The Worker that serves this miner is `telegraph-ai`. Its bundled modules are in `../../workers/telegraph-ai/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-aiwire-miner/master/aiwire-language-generation.yaml.
