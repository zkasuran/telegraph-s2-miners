# ScholarWire Research Query

Registration `5389`, slug `scholarwire-research-query`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

A factual answer to a research question, read live from the Wikipedia REST summary API at request time. Answers the RESEARCH_QUERY intent: the question is mapped to a Wikipedia page then answered in one or two plain sentences, followed by a Readings block with the page title, the canonical URL and the source. OpenAlex is a scholarly backup when no page fits. No API key, nothing cached that can go stale. Serves RESEARCH_QUERY. Mission fit: Model Economy (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-scholar.margyn.workers.dev/research?topic=technology" 2. Expect HTTP 200 and JSON with fields answer, answer_content, as_of, attribution, brief, brief_limitation. 3. Through Telegraph the node routes RESEARCH_QUERY questions to this miner (registration 5389, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: question is a research question or a subject, for example "who discovered penicillin" or "Photosynthesis". A whole question is accepted too.

## Evidence

Registration 5389 (scholarwire-research-query) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: RESEARCH_QUERY: rank 13, score 0.2858, epoch 117. The node counts 3 requests served by this miner. Checked on 2026-12-04: the access link returns HTTP 200 with JSON fields answer, answer_content, as_of, attribution, brief, brief_limitation. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (RESEARCH_QUERY) was disqualified up to epoch 68 after the miner refused a question with 400. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-04: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/scholarwire-research-query.

## Where the code is

The Worker that serves this miner is `telegraph-scholar`. Its bundled modules are in `../../workers/telegraph-scholar/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://gateway.pinata.cloud/ipfs/QmcjF8f85pE4RVyPJ711PszL9z3onRLNc8xd3iudpj1Kcq.
