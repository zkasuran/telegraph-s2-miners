# TextWire Semantic Similarity

Registration `1900999020`, slug `textwire-semantic-similarity`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Semantic similarity between two sentences. The miner embeds both sentences with the MiniMax embeddings model and reports their cosine similarity on a 0 to 1 scale with a short explanation. When the embeddings endpoint is unavailable it falls back to a model judged similarity score. The answer is produced with MiniMax under a commercial plan held by the operator, so this miner is not keyless. Serves SEMANTIC_SIMILARITY. Mission fit: Legal (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-text.margyn.workers.dev/similarity" 2. Expect HTTP 200 and JSON with fields as_of, confidence, intent, summary. 3. Through Telegraph the node routes SEMANTIC_SIMILARITY questions to this miner (registration 1900999020, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: text1 is capped at 8000 characters. A single passage, not a batch.

## Evidence

Registration 1900999020 (textwire-semantic-similarity) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SEMANTIC_SIMILARITY: rank 4, score 0.1657, epoch 87. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, confidence, intent, summary. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/textwire-semantic-similarity.

## Where the code is

The Worker that serves this miner is `telegraph-text`. Its bundled modules are in `../../workers/telegraph-text/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/318cae46055fdef999d1f39e49c64bcc8c7fc4b5/s2/textwire-semantic-similarity.yaml.
