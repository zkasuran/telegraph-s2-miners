# IGN France Driving ETA

Registration `6024`, slug `zk-france-eta`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Keyless driving estimates for mainland France and Corsica from the public IGN Geoplateforme road network. Resolves French place names or accepts explicit longitude,latitude points. Returns whole driving seconds with source version and attribution. Does not claim live traffic or worldwide coverage. Serves ROUTE_ETA. Mission fit: Autonomous Systems, Resources and Agriculture (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-france-eta.margyn.workers.dev/eta?origin=Paris+Gare+du+Nord&destination=Paris+Gare+de+Lyon" 2. Expect HTTP 200 and JSON with fields as_of, confidence, error, source, status, summary. 3. Through Telegraph the node routes ROUTE_ETA questions to this miner (registration 6024, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Origin must be at most 256 UTF-8 bytes. Destination must be at most 256 UTF-8 bytes.

## Evidence

Registration 6024 (zk-france-eta) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: ROUTE_ETA: rank 4, score 0.0789, epoch 106. Checked on 2026-12-03: the access link returns HTTP 200 with JSON fields as_of, confidence, error, source, status, summary. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (ROUTE_ETA) was disqualified up to epoch 68 after the miner refused a question with AMBIGUOUS_LOCATION. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-03: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-france-eta.

## Where the code is

The Worker that serves this miner is `telegraph-s2-france-eta`. Its bundled modules are in `../../workers/telegraph-s2-france-eta/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/03adb6f8f1c309c4989798c1f14da8e4efeb910b/s2/zk-france-eta.yaml.
