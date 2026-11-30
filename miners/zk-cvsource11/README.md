# TrustWire Public Source Verification

Registration `74011`, slug `zk-cvsource11`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Model-free verification of explicit Crossref/PLOS publication metadata, OFR/GPO Federal Register metadata or transcription and supported planetary order and size assertions corroborated with NASA Science and Wikipedia. Every settled field is parsed from retrieved public sources. Other claims receive Inconclusive with attributed context where available; this is not general scientific or legal truth verification. Serves CONTENT_VERIFICATION. Mission fit: Consumer Platform (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trust.margyn.workers.dev/verify?content=The+Eiffel+Tower+is+located+in+Paris%2C+France." 2. Expect HTTP 200 and JSON with fields answer, as_of, assessment_method, corroboration, evidence, intent. 3. Through Telegraph the node routes CONTENT_VERIFICATION questions to this miner (registration 74011, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: One content claim, at most 8000 characters. Unsupported assertions are Inconclusive.

## Evidence

Registration 74011 (zk-cvsource11) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CONTENT_VERIFICATION: rank 2, score 0.2162, epoch 87. The node counts 24 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, as_of, assessment_method, corroboration, evidence, intent. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-cvsource11.

## Where the code is

The Worker that serves this miner is `telegraph-trust`. Its bundled modules are in `../../workers/telegraph-trust/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/3e9e2127e234633284453c1f9e65f343fb32a738/s2/zk-cvsource11.yaml.
