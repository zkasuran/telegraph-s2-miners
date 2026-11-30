# ZK Source Record Verification

Registration `782430`, slug `zk-cvrecords`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Keyless source-record verification for DOI/PLOS article titles and official Federal Register metadata or quotations. Separately retrieves Crossref and publisher records or OFR and GPO records. Returns Inconclusive for unsupported claims or unavailable corroboration. Publication is not proof of scientific truth, legal compliance, media authenticity or the substance of a quotation. Serves CONTENT_VERIFICATION. Mission fit: Consumer Platform (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-fact.margyn.workers.dev/verify?content=The+Eiffel+Tower+is+located+in+Paris%2C+France." 2. Expect HTTP 200 and JSON with fields answer, as_of, evidence, intent, retrieval_version, scope. 3. Through Telegraph the node routes CONTENT_VERIFICATION questions to this miner (registration 782430, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: One source-linked content claim, at most 8000 characters.

## Evidence

Registration 782430 (zk-cvrecords) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CONTENT_VERIFICATION: rank 4, score 0.2107, epoch 87. The node counts 1 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, as_of, evidence, intent, retrieval_version, scope. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-cvrecords.

## Where the code is

The Worker that serves this miner is `telegraph-fact`. Its bundled modules are in `../../workers/telegraph-fact/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/9f1e435445064f0263d6068ec34caaf488e63420/s2/zk-cvrecords.yaml.
