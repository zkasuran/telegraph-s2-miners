# FactWire Public Document Provenance

Registration `74351`, slug `zk-docproof`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-backed public document checks without generated facts or labels. For an official RFC plain-text URL, fetches RFC Editor bytes and compares header identity and title to IETF Datatracker metadata; Likely authentic describes only that referenced public version. DOI, PLOS and Federal Register references produce corroborated metadata context, not an invented file-authenticity claim. Serves DOCUMENT_AUTHENTICITY. Mission fit: Autonomous Systems, Commodities, Institutional Markets (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-fact.margyn.workers.dev/document-authenticity?document=Invoice+1001+from+Acme+Ltd+for+250+USD+dated+2026-01-05." 2. Expect HTTP 200 and JSON with fields answer, as_of, assessment_method, document, evidence, intent. 3. Through Telegraph the node routes DOCUMENT_AUTHENTICITY questions to this miner (registration 74351, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: One public document reference or supported metadata claim, at most 8000 characters.

## Evidence

Registration 74351 (zk-docproof) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: DOCUMENT_AUTHENTICITY: rank 8, score 0.1797, epoch 87. The node counts 2 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, as_of, assessment_method, document, evidence, intent. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-docproof.

## Where the code is

The Worker that serves this miner is `telegraph-fact`. Its bundled modules are in `../../workers/telegraph-fact/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/280556f6de25d63884c57bdad18dec1bccf1d43f/s2/zk-docproof.yaml.
