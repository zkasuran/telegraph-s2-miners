# LangWire Sentiment Analysis

Registration `4410`, slug `langwire-sentiment-analysis`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Sentiment analysis for a piece of text, answered by a language model at request time. Send the text or the whole question and the miner returns the overall sentiment as a plain sentence (positive, negative, neutral or mixed) followed by one sentence naming the words that carry it. The answer is produced with MiniMax (MiniMax-M3) under a commercial plan held by the operator, so this miner is not keyless. Serves SENTIMENT_ANALYSIS. Mission fit: Conflict Intelligence, Legal, Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-lang.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes SENTIMENT_ANALYSIS questions to this miner (registration 4410, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: text is the text to analyse or the whole question. A single passage, not a batch.

## Evidence

Registration 4410 (langwire-sentiment-analysis) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SENTIMENT_ANALYSIS: rank 2, score 0.9633, epoch 214. The node counts 57 requests served by this miner. Checked on 2026-12-18: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/langwire-sentiment-analysis.

## Where the code is

The Worker that serves this miner is `telegraph-lang`. Its bundled modules are in `../../workers/telegraph-lang/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-langwire-miner/main/langwire-sentiment-analysis.yaml.
