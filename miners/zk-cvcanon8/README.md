# ZK Canonical Source Record Verification

Registration `782436`, slug `zk-cvcanon8`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Keyless verification of explicit DOI/PLOS publication metadata and Federal Register document metadata or quotations. Retrieves registry and publisher records or OFR and GPO records, separately. Unsupported assertions and unavailable corroboration return Inconclusive. Publication metadata is not proof of scientific accuracy, legal compliance or media authenticity. Serves CONTENT_VERIFICATION. Mission fit: Consumer Platform (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-fact.margyn.workers.dev/verify?content=The+Eiffel+Tower+is+located+in+Paris%2C+France." 2. Expect HTTP 200 and JSON with fields answer, as_of, evidence, intent, retrieval_version, scope. 3. Through Telegraph the node routes CONTENT_VERIFICATION questions to this miner (registration 782436, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: One complete source-linked claim, at most 8000 characters.

## Evidence

Registration 782436 (zk-cvcanon8) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CONTENT_VERIFICATION: rank 3, score 0.2108, epoch 87. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, as_of, evidence, intent, retrieval_version, scope. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-cvcanon8.

## Where the code is

The Worker that serves this miner is `telegraph-fact`. Its bundled modules are in `../../workers/telegraph-fact/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/c28c64bd2379569d3e3a9cca804d47ba5473882b/s2/zk-cvcanon8.yaml.
