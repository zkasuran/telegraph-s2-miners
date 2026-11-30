# ZK Quotation-Aware Text Reuse

Registration `780140`, slug `zk-quote-reuse`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Compare caller-supplied source and suspect passages using deterministic Unicode lexical alignment, exact and normalized containment and overlap evidence with original offsets. Distinguish matching lexical units inside detected quotations, outside quotations and in literal reference markup. Citation cues are syntax only; their validity is not verified. Properly attributed quotation overlap alone does not establish plagiarism. Serves PLAGIARISM_DETECTION. Mission fit: Consumer Platform (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-text.margyn.workers.dev/plagiarism" 2. Expect HTTP 200 and JSON with fields analyzed, as_of, compared, confidence, evidence, external_corpus_searched. 3. Through Telegraph the node routes PLAGIARISM_DETECTION questions to this miner (registration 780140, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Each source is limited to 8000 UTF-16 code units; never truncated. Each suspect is limited to 8000 UTF-16 code units; never truncated.

## Evidence

Registration 780140 (zk-quote-reuse) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: PLAGIARISM_DETECTION: rank 3, score 0.1637, epoch 87. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields analyzed, as_of, compared, confidence, evidence, external_corpus_searched. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-quote-reuse.

## Where the code is

The Worker that serves this miner is `telegraph-text`. Its bundled modules are in `../../workers/telegraph-text/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/0d1adb2c5c9f35185cc06003c2cd1c182181072a/s2/zk-quote-reuse.yaml.
