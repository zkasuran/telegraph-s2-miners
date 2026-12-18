# AIWire Text Classification

Registration `2951`, slug `aiwire-text-classification`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Text classification, answered by a language model at request time. Send the text or the whole question and the miner assigns it to the single most appropriate category with one short reason it fits. When the request names a set of categories the miner chooses only from those. The answer is produced with MiniMax under a commercial plan held by the operator, so this miner is not keyless. Serves the TEXT_CLASSIFICATION intent. Serves TEXT_CLASSIFICATION. Mission fit: Autonomous Systems, Consumer Platform, Model Economy (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-ai.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes TEXT_CLASSIFICATION questions to this miner (registration 2951, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: text is the text to classify or the whole question. A single passage, not a batch.

## Evidence

Registration 2951 (aiwire-text-classification) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TEXT_CLASSIFICATION: rank 3, score 0.9963, epoch 214. The node counts 37 requests served by this miner. Checked on 2026-12-18: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/aiwire-text-classification.

## Where the code is

The Worker that serves this miner is `telegraph-ai`. Its bundled modules are in `../../workers/telegraph-ai/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-aiwire-miner/master/aiwire-text-classification.yaml.
