# ZK Contract Literal Evidence Index

Registration `731437`, slug `zk-contract-spans`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Index supplied contractual text and bounded official FAR links into verbatim clauses, keyword-selected candidate paragraphs and literal grammatical subject, statement and time spans. Returns Unclear because this index does not resolve legal roles, incorporation, applicability or actual performance. Includes exact published source dates, digests and fetch provenance for supported FAR links. Serves CONTRACT_OBLIGATION_AUDIT. Mission fit: Asset Management, Consumer Automation, Legal (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-fact.margyn.workers.dev/contract-audit?contract=This+agreement+is+made+between+Party+A+and+Party+B.+Party+A+shall+pay+Party+B+1000+USD+within+30+days." 2. Expect HTTP 200 and JSON with fields as_of, clauses, confidence, extraction, input_sha256, intent. 3. Through Telegraph the node routes CONTRACT_OBLIGATION_AUDIT questions to this miner (registration 731437, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: At most 8000 characters of supplied text or one supported official FAR link.

## Evidence

Registration 731437 (zk-contract-spans) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CONTRACT_OBLIGATION_AUDIT: rank 5, score 0.18, epoch 87. The node counts 9 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, clauses, confidence, extraction, input_sha256, intent. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-contract-spans.

## Where the code is

The Worker that serves this miner is `telegraph-fact`. Its bundled modules are in `../../workers/telegraph-fact/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/3d9c9999d77fa66f8b2f04ab2346482d476cfdde/s2/zk-contract-spans.yaml.
