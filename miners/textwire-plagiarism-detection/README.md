# Passage source tracing

Registration `4997`, slug `textwire-plagiarism-detection`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Traces a passage to its published source through Wikisource, measures the word-sequence overlap with the retrieved text and reports the author, work, numbered location and the matching passage with a link. Serves PLAGIARISM_DETECTION. Mission fit: Consumer Platform (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/plagiarism" 2. Expect HTTP 200 and JSON with fields analyzed, as_of, compared, confidence, evidence, external_corpus_searched. 3. Through Telegraph the node routes PLAGIARISM_DETECTION questions to this miner (registration 4997, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 4997 (textwire-plagiarism-detection) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: PLAGIARISM_DETECTION: rank 2, score 0.0023, epoch 132. Checked on 2026-12-06: the access link returns HTTP 200 with JSON fields analyzed, as_of, compared, confidence, evidence, external_corpus_searched. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/textwire-plagiarism-detection.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/textwire-plagiarism-detection.yaml.
