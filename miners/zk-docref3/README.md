# ZK Public Document Provenance

Registration `74352`, slug `zk-docref3`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Model-free provenance checks for official public RFC text and PLOS article pages, corroborated against IETF Datatracker or Crossref identity and title records. Checks the referenced public version only. DOI-only requests return metadata evidence with Inconclusive file authenticity. Serves DOCUMENT_AUTHENTICITY. Mission fit: Autonomous Systems, Commodities, Institutional Markets (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-fact.margyn.workers.dev/document-authenticity?document=Invoice+1001+from+Acme+Ltd+for+250+USD+dated+2026-01-05." 2. Expect HTTP 200 and JSON with fields answer, as_of, assessment_method, document, evidence, intent. 3. Through Telegraph the node routes DOCUMENT_AUTHENTICITY questions to this miner (registration 74352, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: One document reference or document, up to 8000 characters.

## Evidence

Registration 74352 (zk-docref3) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: DOCUMENT_AUTHENTICITY: rank 5, score 0.1804, epoch 87. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, as_of, assessment_method, document, evidence, intent. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-docref3.

## Where the code is

The Worker that serves this miner is `telegraph-fact`. Its bundled modules are in `../../workers/telegraph-fact/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/afd6980c41969c88b368fff256ff3aab1c4c31ee/s2/zk-docref3.yaml.
