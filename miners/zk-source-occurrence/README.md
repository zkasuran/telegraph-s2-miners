# ZK Published Source Occurrence

Registration `5172`, slug `zk-source-occurrence`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Deterministic passage comparison and bounded source discovery. A lone literal passage is searched against eight frozen public-domain book bodies with case-sensitive whitespace-normalized character matching. Returned source occurrences have published-original links, original UTF-16 offsets, fetched source SHA-256 hashes and rights metadata. Full-passage matching requires at least 40 characters and 8 lexical units. Serves PLAGIARISM_DETECTION. Mission fit: Consumer Platform (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-text.margyn.workers.dev/plagiarism" 2. Expect HTTP 200 and JSON with fields analyzed, as_of, compared, confidence, evidence, external_corpus_searched. 3. Through Telegraph the node routes PLAGIARISM_DETECTION questions to this miner (registration 5172, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 5172 (zk-source-occurrence) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: PLAGIARISM_DETECTION: rank 4, score 0.9199, epoch 105. Checked on 2026-12-03: the access link returns HTTP 200 with JSON fields analyzed, as_of, compared, confidence, evidence, external_corpus_searched. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-source-occurrence.

## Where the code is

The Worker that serves this miner is `telegraph-text`. Its bundled modules are in `../../workers/telegraph-text/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/df32250892b014a370cdb077fe8085c6cdbe2e7b/s2/zk-source-occurrence.yaml.
