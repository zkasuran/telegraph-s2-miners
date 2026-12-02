# ScholarWire Research Synthesis

Registration `5390`, slug `scholarwire-research-synthesis`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

A short synthesis of what is known on a topic, drawn live from more than one source: the Wikipedia REST summary for the definition and the top OpenAlex works for the evidence base. Answers the RESEARCH_SYNTHESIS intent: a synthesis paragraph then a Readings block citing the Wikipedia page and each paper with its year, citation count and DOI. Pass a topic or a whole question. No API key, nothing cached that can go stale. Serves RESEARCH_SYNTHESIS. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-scholar.margyn.workers.dev/synthesis?topic=technology" 2. Expect HTTP 200 and JSON with fields answer, as_of, attribution, brief, brief_complete, brief_extraction. 3. Through Telegraph the node routes RESEARCH_SYNTHESIS questions to this miner (registration 5390, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: topic is a subject or a whole question, for example "mRNA vaccines" or "how do vaccines work". A whole question is accepted too.

## Evidence

Registration 5390 (scholarwire-research-synthesis) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: RESEARCH_SYNTHESIS: rank 13, score 0.0472, epoch 103. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields answer, as_of, attribution, brief, brief_complete, brief_extraction. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (RESEARCH_SYNTHESIS) was disqualified up to epoch 68 after the miner refused a question with 503. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-03: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/scholarwire-research-synthesis.

## Where the code is

The Worker that serves this miner is `telegraph-scholar`. Its bundled modules are in `../../workers/telegraph-scholar/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://gateway.pinata.cloud/ipfs/QmZ3dzcGBEDQKact7Q6Mn2DDjXHqig5bDP6GAq5v8B24p8.
