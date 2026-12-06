# AIWire Sentiment Analysis

Registration `2950`, slug `aiwire-sentiment-analysis`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Sentiment analysis for a piece of text, answered by a language model at request time. Send the text or the whole question and the miner returns the overall sentiment (positive, negative, neutral or mixed) with one short reason drawn from the words that carry it. The answer is produced with MiniMax under a commercial plan held by the operator, so this miner is not keyless. Serves the SENTIMENT_ANALYSIS intent. Serves SENTIMENT_ANALYSIS. Mission fit: Conflict Intelligence, Legal, Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-ai.margyn.workers.dev/sentiment?text=The+quick+brown+fox+jumps+over+the+lazy+dog.+It+then+ran+across+the+field+and+rested+under+a+tree." 2. Expect HTTP 200 and JSON with fields as_of, attribution, confidence, intent, model, reason. 3. Through Telegraph the node routes SENTIMENT_ANALYSIS questions to this miner (registration 2950, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: text is the text to analyse or the whole question. A single passage, not a batch.

## Evidence

Registration 2950 (aiwire-sentiment-analysis) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SENTIMENT_ANALYSIS: rank 14, score 0.0034, epoch 129. The node counts 3 requests served by this miner. Checked on 2026-12-06: the access link returns HTTP 200 with JSON fields as_of, attribution, confidence, intent, model, reason. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/aiwire-sentiment-analysis.

## Where the code is

The Worker that serves this miner is `telegraph-ai`. Its bundled modules are in `../../workers/telegraph-ai/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-aiwire-miner/master/aiwire-sentiment-analysis.yaml.
