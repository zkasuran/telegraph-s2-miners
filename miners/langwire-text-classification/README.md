# LangWire Text Classification

Registration `4411`, slug `langwire-text-classification`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Text classification for a piece of text, answered by a language model at request time. Send the text or the whole question and the miner returns the single most fitting category followed by one short sentence on why it fits. When the request names a set of categories the miner chooses only from those. The answer is produced with MiniMax (MiniMax-M3) under a commercial plan held by the operator, so this miner is not keyless. Serves TEXT_CLASSIFICATION. Mission fit: Autonomous Systems, Consumer Platform, Model Economy (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-lang.margyn.workers.dev/classify?text=The+quick+brown+fox+jumps+over+the+lazy+dog.+It+then+ran+across+the+field+and+rested+under+a+tree." 2. Expect HTTP 200 and JSON with fields as_of, attribution, category, confidence, intent, model. 3. Through Telegraph the node routes TEXT_CLASSIFICATION questions to this miner (registration 4411, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: text is the text to classify or the whole question. A single passage, not a batch.

## Evidence

Registration 4411 (langwire-text-classification) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TEXT_CLASSIFICATION: rank 15, score 0.0865, epoch 117. The node counts 6 requests served by this miner. Checked on 2026-12-04: the access link returns HTTP 200 with JSON fields as_of, attribution, category, confidence, intent, model. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/langwire-text-classification.

## Where the code is

The Worker that serves this miner is `telegraph-lang`. Its bundled modules are in `../../workers/telegraph-lang/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-langwire-miner/main/langwire-text-classification.yaml.
