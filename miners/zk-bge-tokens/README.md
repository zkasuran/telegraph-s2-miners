# ZK Token-Bounded BGE Embeddings

Registration `740051`, slug `zk-bge-tokens`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Generate a real 768-dimensional BAAI bge-base-en-v1.5 embedding with CLS pooling on Cloudflare Workers AI. ASCII passages are accepted when an upstream-vocabulary WordPiece upper bound is at most 512 tokens including CLS and SEP, subject to an 8000-character cap. Other text retains a conservative 500 UTF-8 byte cap. Returns the complete unchanged provider vector, exact input, measured norm and token-bound provenance. Serves EMBEDDING_GENERATION. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-text.margyn.workers.dev/embed?text=The+quick+brown+fox+jumps+over+the+lazy+dog.+It+then+ran+across+the+field+and+rested+under+a+tree." 2. Expect HTTP 200 and JSON with fields as_of, attribution, dimensions, embedding, embedding_model, input_bytes. 3. Through Telegraph the node routes EMBEDDING_GENERATION questions to this miner (registration 740051, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: At most 8000 source characters; the worker also enforces its 512-token ASCII / 500-byte non-ASCII policy.

## Evidence

Registration 740051 (zk-bge-tokens) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: EMBEDDING_GENERATION: rank 3, score 0.1926, epoch 87. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, dimensions, embedding, embedding_model, input_bytes. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-bge-tokens.

## Where the code is

The Worker that serves this miner is `telegraph-text`. Its bundled modules are in `../../workers/telegraph-text/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/151a665f4fe9938a5277283b67c472b60fc91c17/s2/zk-bge-tokens.yaml.
