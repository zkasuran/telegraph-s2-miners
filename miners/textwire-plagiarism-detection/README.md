# TextWire Plagiarism Detection

Registration `1900999018`, slug `textwire-plagiarism-detection`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Plagiarism and originality assessment. Given a source and a suspect text the miner measures their verbatim word trigram overlap and their embedding similarity and states a verdict. Given a single text it reports an indicator based originality reading, stated plainly as having no external corpus match. The answer is produced with MiniMax under a commercial plan held by the operator, so this miner is not keyless. Serves PLAGIARISM_DETECTION. Mission fit: Consumer Platform (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-text.margyn.workers.dev/plagiarism" 2. Expect HTTP 200 and JSON with fields analyzed, as_of, compared, confidence, evidence, external_corpus_searched. 3. Through Telegraph the node routes PLAGIARISM_DETECTION questions to this miner (registration 1900999018, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: source is capped at 8000 characters. A single passage, not a batch.

## Evidence

Registration 1900999018 (textwire-plagiarism-detection) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: PLAGIARISM_DETECTION: rank 6, score 0.1632, epoch 87. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields analyzed, as_of, compared, confidence, evidence, external_corpus_searched. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/textwire-plagiarism-detection.

## Where the code is

The Worker that serves this miner is `telegraph-text`. Its bundled modules are in `../../workers/telegraph-text/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/5b621812cd6c8595c7cd5216906a9886949dea48/s2/textwire-plagiarism-detection.yaml.
