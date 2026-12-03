# ZK Source-Excerpt QA Candidate

Registration `5028`, slug `zk-qa-source`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Candidate source-excerpt retrieval for QUESTION_ANSWERING_GENERAL. Quotes complete sentences from a fetched English Wikipedia article or a caller-supplied passage. Selection is lexical, not model-generated; it does not guarantee entailment, multi-hop reasoning or independent current-world verification. Not deployed or registered. Serves QUESTION_ANSWERING. Mission fit: Autonomous Systems, Consumer Platform, Institutional Markets (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-text.margyn.workers.dev/answer?question=What+is+the+capital+of+France%3F" 2. Expect HTTP 200 and JSON with fields answer, as_of, attribution, country, country_id, evidence. 3. Through Telegraph the node routes QUESTION_ANSWERING questions to this miner (registration 5028, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 5028 (zk-qa-source) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: QUESTION_ANSWERING: rank 13, score 0.0006, epoch 105. The node counts 21 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 10 calls to it and 10 succeeded. Checked on 2026-12-03: the access link returns HTTP 200 with JSON fields answer, as_of, attribution, country, country_id, evidence. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-qa-source.

## Where the code is

The Worker that serves this miner is `telegraph-text`. Its bundled modules are in `../../workers/telegraph-text/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/cc1544684408718d40fd60112f9d9f74e9267e48/s2/zk-qa-source.yaml.
