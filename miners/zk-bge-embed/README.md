# ZK BGE Short-Passage Embeddings

Registration `702861`, slug `zk-bge-embed`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Generates a real 768-dimensional vector for supplied short text using BAAI bge-base-en-v1.5 on Cloudflare Workers AI with explicit CLS pooling. Returns the complete unchanged provider vector, measured L2 norm, exact input and model provenance. Single passages up to 500 UTF-8 bytes only; no truncation, generated substitute vectors or calibrated-confidence claim. This operator-backed service requires no caller API key. Serves EMBEDDING_GENERATION. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-text.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes EMBEDDING_GENERATION questions to this miner (registration 702861, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: The extracted source passage must be at most 500 UTF-8 bytes. Longer inputs fail without truncation.

## Evidence

Registration 702861 (zk-bge-embed) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: EMBEDDING_GENERATION: rank 2, score 0.1926, epoch 87. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-bge-embed.

## Where the code is

The Worker that serves this miner is `telegraph-text`. Its bundled modules are in `../../workers/telegraph-text/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/ab16d2eee59d92155ddd6be2b992d297883d11ed/s2/zk-bge-embed.yaml.
