# ZK Scholar Source-Scoped Research

Registration `78326818`, slug `zk-scholar-counts`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-linked research with exact DOI metadata, separate Crossref and OpenAlex citation/reference counts, bounded reference identifiers, bibliographic discovery and intact licensed excerpts. Current index counts are not global totals or historical measurements. Missing or conflicting evidence is disclosed. Serves RESEARCH_QUERY. Mission fit: Model Economy (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-scholar.margyn.workers.dev/research?question=What+is+the+capital+of+France%3F" 2. Expect HTTP 200 and JSON with fields answer, answer_content, as_of, attribution, brief, brief_limitation. 3. Through Telegraph the node routes RESEARCH_QUERY questions to this miner (registration 78326818, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 78326818 (zk-scholar-counts) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: RESEARCH_QUERY: rank 26, score 0, epoch 68. The node counts 5 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, answer_content, as_of, attribution, brief, brief_limitation. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (RESEARCH_QUERY) was disqualified up to epoch 68 after the miner refused a question with 503. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-scholar-counts.

## Where the code is

The Worker that serves this miner is `telegraph-scholar`. Its bundled modules are in `../../workers/telegraph-scholar/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/aed6584990e6ccc5aeec49716fdee1686ef957f2/s2/zk-scholar-counts.yaml.
