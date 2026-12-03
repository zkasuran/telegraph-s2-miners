# ZK Verbatim QA Proof Candidate

Registration `5039`, slug `zk-qa-proof`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Unpromoted source-only QA implementation candidate. Deployment required before registration. Verbatim Wikipedia or supplied-context spans with source sentences, offsets, revisions and CC BY-SA attribution; lexical relevance, not verified general reasoning. Unsupported current facts and comparisons abstain. Serves QUESTION_ANSWERING. Mission fit: Autonomous Systems, Consumer Platform, Institutional Markets (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-text.margyn.workers.dev/answer?question=What+is+the+capital+of+France%3F" 2. Expect HTTP 200 and JSON with fields answer, as_of, attribution, country, country_id, evidence. 3. Through Telegraph the node routes QUESTION_ANSWERING questions to this miner (registration 5039, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 5039 (zk-qa-proof) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: QUESTION_ANSWERING: rank 11, score 0.0035, epoch 105. The node counts 5 requests served by this miner. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields answer, as_of, attribution, country, country_id, evidence. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-qa-proof.

## Where the code is

The Worker that serves this miner is `telegraph-text`. Its bundled modules are in `../../workers/telegraph-text/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/729ca046528ca2a8a1aa29bbdab2758576d06034/s2/zk-qa-proof.yaml.
