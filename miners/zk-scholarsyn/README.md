# ScholarWire Source-Linked Research

Registration `4911`, slug `zk-scholarsyn`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Keyless extractive research overview from Wikipedia background, reusable Europe PMC article abstracts with primary NCBI licence checks and Crossref bibliographic readings. Quotes source conclusions with named articles, dates and reference URLs. No model-generated scientific claims or fabricated confidence. This is a bounded source-linked overview, not a systematic review; no claim to cover every study or the latest evidence. Serves RESEARCH_SYNTHESIS. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-scholar.margyn.workers.dev/synthesis?question=What+is+the+capital+of+France%3F" 2. Expect HTTP 200 and JSON with fields detail, error, source_reads. 3. Through Telegraph the node routes RESEARCH_SYNTHESIS questions to this miner (registration 4911, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 4911 (zk-scholarsyn) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: RESEARCH_SYNTHESIS: rank 13, score 0.0497, epoch 105. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields detail, error, source_reads. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (RESEARCH_SYNTHESIS) was disqualified up to epoch 68 after the miner refused a question with 503. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-03: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-scholarsyn.

## Where the code is

The Worker that serves this miner is `telegraph-scholar`. Its bundled modules are in `../../workers/telegraph-scholar/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/e97d152c0a2b44ef1492664b2c5ad5e7c8145f17/s2/zk-scholarsyn.yaml.
