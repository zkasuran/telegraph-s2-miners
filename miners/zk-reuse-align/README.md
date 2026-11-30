# ZK Source-Grounded Text Reuse Alignment

Registration `780139`, slug `zk-reuse-align`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Deterministic comparison of supplied source and suspect passages with exact equality, verbatim containment, normalized lexical containment, longest contiguous normalized matching spans, trigram Jaccard and directional coverage. Original offsets and quoted evidence are retained. Measurements establish text reuse, not plagiarism, permission, attribution or chronology. Serves PLAGIARISM_DETECTION. Mission fit: Consumer Platform (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-text.margyn.workers.dev/plagiarism" 2. Expect HTTP 200 and JSON with fields analyzed, as_of, compared, confidence, evidence, external_corpus_searched. 3. Through Telegraph the node routes PLAGIARISM_DETECTION questions to this miner (registration 780139, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Source is limited to 8000 UTF-16 code units; never truncated. Suspect is limited to 8000 UTF-16 code units; never truncated.

## Evidence

Registration 780139 (zk-reuse-align) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: PLAGIARISM_DETECTION: rank 4, score 0.1633, epoch 87. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields analyzed, as_of, compared, confidence, evidence, external_corpus_searched. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-reuse-align.

## Where the code is

The Worker that serves this miner is `telegraph-text`. Its bundled modules are in `../../workers/telegraph-text/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/d812c2cfa8f67363ea43d5dc52fe3b1618991ae6/s2/zk-reuse-align.yaml.
