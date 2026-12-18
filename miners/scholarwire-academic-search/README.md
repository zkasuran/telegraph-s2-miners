# Peer-reviewed paper search

Registration `5388`, slug `scholarwire-academic-search`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Searches peer-reviewed articles in OpenAlex with date and citation ordering. It answers DOI questions from OpenCitations Meta and Crossref records. Serves ACADEMIC_SEARCH. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/papers?topic=technology" 2. Expect HTTP 200 and JSON with fields answer, as_of, attribution, bibliography_format, brief, confidence. 3. Through Telegraph the node routes ACADEMIC_SEARCH questions to this miner (registration 5388, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 5388 (scholarwire-academic-search) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: ACADEMIC_SEARCH: rank 16, score 0.8234, epoch 214. The node counts 22 requests served by this miner. Checked on 2026-12-18: the access link returns HTTP 200 with JSON fields answer, as_of, attribution, bibliography_format, brief, confidence. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/scholarwire-academic-search.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/scholarwire-academic-search.yaml.
