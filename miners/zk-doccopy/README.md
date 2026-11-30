# ZK Exact Public Document Copy Verification

Registration `74354`, slug `zk-doccopy`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Model-free document provenance with an exact-copy RFC text check. A JSON document string containing an official RFC text url and complete text is compared byte-for-byte as UTF-8 against fetched RFC Editor bytes and checked against separately fetched IETF Datatracker identity/title. Supports official RFC identifiers/URLs, PLOS article pages, GPO Federal Register HTML and bounded quoted-title discovery. Serves DOCUMENT_AUTHENTICITY. Mission fit: Autonomous Systems, Commodities, Institutional Markets (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-fact.margyn.workers.dev/document-authenticity?document=Invoice+1001+from+Acme+Ltd+for+250+USD+dated+2026-01-05." 2. Expect HTTP 200 and JSON with fields answer, as_of, assessment_method, document, evidence, intent. 3. Through Telegraph the node routes DOCUMENT_AUTHENTICITY questions to this miner (registration 74354, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Entire document string including any JSON envelope, at most 8000 characters.

## Evidence

Registration 74354 (zk-doccopy) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: DOCUMENT_AUTHENTICITY: rank 7, score 0.1799, epoch 87. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, as_of, assessment_method, document, evidence, intent. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-doccopy.

## Where the code is

The Worker that serves this miner is `telegraph-fact`. Its bundled modules are in `../../workers/telegraph-fact/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/9d58eca1d3befbe183707ade30269f371f6feee4/s2/zk-doccopy.yaml.
