# ZK DocGraph PDF and Structured Document Extraction

Registration `731419`, slug `zk-docgraph`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Extract requested source values using Mozilla PDF.js text-layer decoding, a parsed HTML DOM and CSS selectors and source-authored JSON-LD graphs with local @id reference traversal. Accepts public document URLs and inline HTML, JSON, JSON-LD or labelled text. No generative model or paid reader. Values include source locations and an honest retrieval timestamp. Serves CONTENT_EXTRACTION. Mission fit: Legal, Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-docgraph.margyn.workers.dev/extract" 2. Expect HTTP 200 and JSON with fields as_of, as_of_basis, brief, brief_omitted_fields, cache_status, content. 3. Through Telegraph the node routes CONTENT_EXTRACTION questions to this miner (registration 731419, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 731419 (zk-docgraph) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CONTENT_EXTRACTION: rank 12, score 0.1208, epoch 86. The node counts 2 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, as_of_basis, brief, brief_omitted_fields, cache_status, content. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-docgraph.

## Where the code is

The Worker that serves this miner is `telegraph-s2-docgraph`. Its bundled modules are in `../../workers/telegraph-s2-docgraph/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/176941a6d477a144640992558eab12e2b680154a/s2/zk-docgraph.yaml.
