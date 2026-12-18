# arXiv preprint search

Registration `6364`, slug `arxiv-preprint-search`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Searches arXiv preprints in physics, mathematics, computer science, quantitative biology and economics by topic or arXiv identifier. Each paper comes with its arXiv DOI and category. Serves ACADEMIC_SEARCH. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers-p2.vercel.app/arxiv?prompt=Write+one+short+sentence+about+rain.&query=climate+change" 2. Expect HTTP 200 and JSON with fields ai_generated, answer, as_of, brief, confidence, dois. 3. Through Telegraph the node routes ACADEMIC_SEARCH questions to this miner (registration 6364, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6364 (arxiv-preprint-search) is active on the Telegraph devnode since 2026-12-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: ACADEMIC_SEARCH: rank 14, score 0.9119, epoch 214. The node counts 1 requests served by this miner. Checked on 2026-12-18: the access link returns HTTP 200 with JSON fields ai_generated, answer, as_of, brief, confidence, dois. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/arxiv-preprint-search.

## Where the code is

The Worker that serves this miner is `telegraph-answers-p2`. Its bundled modules are in `../../workers/telegraph-answers-p2/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://telegraph-answers-p2.vercel.app/d/arxiv-preprint-search.yaml.
