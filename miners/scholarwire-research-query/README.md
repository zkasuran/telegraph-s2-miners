# ScholarWire Research Query

Registration `7326`, slug `scholarwire-research-query`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

A factual answer to a research question, read live from the Wikipedia REST summary API at request time. Answers the RESEARCH_QUERY intent: the question is mapped to a Wikipedia page then answered in one or two plain sentences, followed by a Readings block with the page title, the canonical URL and the source. OpenAlex is a scholarly backup when no page fits. No API key, nothing cached that can go stale. Serves RESEARCH_QUERY. Mission fit: Model Economy (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-scholar.margyn.workers.dev/research?topic=technology" 2. Expect HTTP 200 and JSON with fields answer, answer_content, as_of, attribution, brief, brief_limitation. 3. Through Telegraph the node routes RESEARCH_QUERY questions to this miner (registration 7326, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: question is a research question or a subject, for example "who discovered penicillin" or "Photosynthesis". A whole question is accepted too.

## Evidence

Registration 7326 (scholarwire-research-query) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: RESEARCH_QUERY: rank 14, score 0, epoch 68. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, answer_content, as_of, attribution, brief, brief_limitation. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/scholarwire-research-query.

## Where the code is

The Worker that serves this miner is `telegraph-scholar`. Its bundled modules are in `../../workers/telegraph-scholar/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://gateway.pinata.cloud/ipfs/QmcjF8f85pE4RVyPJ711PszL9z3onRLNc8xd3iudpj1Kcq.
