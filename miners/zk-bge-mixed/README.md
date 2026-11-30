# ZK Mixed-Prose BGE Embeddings

Registration `740061`, slug `zk-bge-mixed`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Generate a real 768-dimensional BAAI bge-base-en-v1.5 CLS embedding for an exact source passage using Cloudflare Workers AI. Supports English prose containing typographic punctuation through a conservative mixed ASCII-WordPiece/UTF-8-byte token bound. At most 512 bounded tokens including CLS/SEP and 8000 UTF-16 code units; a short passage of up to 500 UTF-8 bytes retains the established byte-bound policy. Serves EMBEDDING_GENERATION. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-text.margyn.workers.dev/embed?text=The+quick+brown+fox+jumps+over+the+lazy+dog.+It+then+ran+across+the+field+and+rested+under+a+tree." 2. Expect HTTP 200 and JSON with fields as_of, attribution, dimensions, embedding, embedding_model, input_bytes. 3. Through Telegraph the node routes EMBEDDING_GENERATION questions to this miner (registration 740061, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: The worker enforces an 8000 UTF-16-code-unit cap and a conservative 512-token bound; the bound can reject text that would fit the tokenizer.

## Evidence

Registration 740061 (zk-bge-mixed) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: EMBEDDING_GENERATION: rank 5, score 0.1926, epoch 87. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, dimensions, embedding, embedding_model, input_bytes. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-bge-mixed.

## Where the code is

The Worker that serves this miner is `telegraph-text`. Its bundled modules are in `../../workers/telegraph-text/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/d73c6f6ab103bac141ad1172c8c913625466741c/s2/zk-bge-mixed.yaml.
