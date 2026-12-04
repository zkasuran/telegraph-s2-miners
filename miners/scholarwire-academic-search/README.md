# ScholarWire Academic Search

Registration `5388`, slug `scholarwire-academic-search`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Scholarly papers on a topic, read live from the OpenAlex works API at request time with Crossref as a fallback. Answers the ACADEMIC_SEARCH intent: it names the top match in one sentence (title, first author, year, venue and citation count) then lists the top three with authors, year, venue, citation count and DOI. Pass a topic or a whole question. No API key, nothing cached that can go stale. Serves ACADEMIC_SEARCH. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-scholar.margyn.workers.dev/papers?topic=technology" 2. Expect HTTP 200 and JSON with fields answer, as_of, attribution, bibliography_format, brief, confidence. 3. Through Telegraph the node routes ACADEMIC_SEARCH questions to this miner (registration 5388, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: topic is a subject or a whole question, for example "CRISPR gene editing" or "papers on large language models". A whole question is accepted too.

## Evidence

Registration 5388 (scholarwire-academic-search) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: ACADEMIC_SEARCH: rank 13, score 0.2292, epoch 117. The node counts 22 requests served by this miner. Checked on 2026-12-04: the access link returns HTTP 200 with JSON fields answer, as_of, attribution, bibliography_format, brief, confidence. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/scholarwire-academic-search.

## Where the code is

The Worker that serves this miner is `telegraph-scholar`. Its bundled modules are in `../../workers/telegraph-scholar/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://gateway.pinata.cloud/ipfs/QmSYyaNA2fhbJTPgdCFHy4n8KPVwUDhce847xQCGwmuR8h.
