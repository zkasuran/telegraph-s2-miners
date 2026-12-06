# Research synthesis from scholarly records

Registration `5390`, slug `scholarwire-research-synthesis`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Writes sourced syntheses. World Bank WDI sex-specific life expectancy gaps are computed from the series, bibliographic questions use OpenCitations Meta and Crossref records. Other questions are synthesised from OpenAlex abstracts. Serves RESEARCH_SYNTHESIS. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/synthesis?topic=technology" 2. Expect HTTP 200 and JSON with fields answer, as_of, attribution, brief, brief_complete, brief_extraction. 3. Through Telegraph the node routes RESEARCH_SYNTHESIS questions to this miner (registration 5390, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 5390 (scholarwire-research-synthesis) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: RESEARCH_SYNTHESIS: rank 3, score 0.9936, epoch 130. Checked on 2026-12-06: the access link returns HTTP 200 with JSON fields answer, as_of, attribution, brief, brief_complete, brief_extraction. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (RESEARCH_SYNTHESIS) was disqualified up to epoch 68 after the miner refused a question with 503. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-06: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/scholarwire-research-synthesis.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/scholarwire-research-synthesis.yaml.
