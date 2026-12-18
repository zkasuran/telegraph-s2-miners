# PubMed paper search

Registration `6363`, slug `pubmed-paper-search`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Searches PubMed, the biomedical literature index of the US National Library of Medicine, by topic with year limits and relevance or recency ordering. It lists the matching records with their PMIDs and DOIs. Serves ACADEMIC_SEARCH. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers-p2.vercel.app/pubmed?prompt=Write+one+short+sentence+about+rain.&query=climate+change" 2. Expect HTTP 200 and JSON with fields ai_generated, answer, as_of, brief, confidence, dois. 3. Through Telegraph the node routes ACADEMIC_SEARCH questions to this miner (registration 6363, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6363 (pubmed-paper-search) is active on the Telegraph devnode since 2026-12-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: ACADEMIC_SEARCH: rank 10, score 0.9559, epoch 214. The node counts 1 requests served by this miner. Checked on 2026-12-18: the access link returns HTTP 200 with JSON fields ai_generated, answer, as_of, brief, confidence, dois. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/pubmed-paper-search.

## Where the code is

The Worker that serves this miner is `telegraph-answers-p2`. Its bundled modules are in `../../workers/telegraph-answers-p2/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://telegraph-answers-p2.vercel.app/d/pubmed-paper-search.yaml.
