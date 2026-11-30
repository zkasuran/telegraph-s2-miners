# ScholarWire Source-Grounded Research

Registration `78326817`, slug `zk-scholar-refs`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

RESEARCH_QUERY_GENERAL answers from fetched public records and licensed excerpts. Exact DOI checks, listed-author positions, separately scoped Crossref/OpenAlex citation and reference counts and bounded deposited/indexed reference identifiers. Unavailable evidence, ambiguity and omissions are explicit. Serves RESEARCH_QUERY. Mission fit: Model Economy (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-scholar.margyn.workers.dev/research?question=What+is+the+capital+of+France%3F" 2. Expect HTTP 200 and JSON with fields answer, answer_content, as_of, attribution, brief, brief_limitation. 3. Through Telegraph the node routes RESEARCH_QUERY questions to this miner (registration 78326817, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 78326817 (zk-scholar-refs) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: RESEARCH_QUERY: rank 22, score 0, epoch 68. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, answer_content, as_of, attribution, brief, brief_limitation. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-scholar-refs.

## Where the code is

The Worker that serves this miner is `telegraph-scholar`. Its bundled modules are in `../../workers/telegraph-scholar/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/9c54da22a6274af128a067a9b9cc157d5c05682d/s2/zk-scholar-refs.yaml.
