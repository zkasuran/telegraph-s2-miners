# FactWire Document Authenticity

Registration `4419`, slug `factwire-document-authenticity`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Authenticity assessment for a described document, produced by a language model at request time. Serves DOCUMENT_AUTHENTICITY. Mission fit: Autonomous Systems, Commodities, Institutional Markets (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-fact.margyn.workers.dev/document-authenticity?document=Invoice+1001+from+Acme+Ltd+for+250+USD+dated+2026-01-05.&text=The+quick+brown+fox+jumps+over+the+lazy+dog.+It+then+ran+across+the+field+and+rested+under+a+tree." 2. Expect HTTP 200 and JSON with fields answer, as_of, assessment_method, document, evidence, intent. 3. Through Telegraph the node routes DOCUMENT_AUTHENTICITY questions to this miner (registration 4419, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: document is the document text or its described features to assess. Passing the whole question verbatim works too. A single document, not a batch.

## Evidence

Registration 4419 (factwire-document-authenticity) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: DOCUMENT_AUTHENTICITY: rank 10, score 0.0016, epoch 137. The node counts 3 requests served by this miner. Checked on 2026-12-07: the access link returns HTTP 200 with JSON fields answer, as_of, assessment_method, document, evidence, intent. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/factwire-document-authenticity.

## Where the code is

The Worker that serves this miner is `telegraph-fact`. Its bundled modules are in `../../workers/telegraph-fact/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-factwire-miner/main/factwire-document-authenticity.yaml.
