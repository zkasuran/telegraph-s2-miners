# IGN France Network Driving ETA

Registration `6066`, slug `zk-fr-net`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Keyless source-backed driving estimates on IGN's France road network, including documented overseas departments. Resolves French names and postal-qualified municipalities or accepts longitude,latitude points. Newly covered routes require typed source road steps and refuse confirmed ferry/maritime crossings without a driving-only duration. Municipality points are not building entrances. Serves ROUTE_ETA. Mission fit: Autonomous Systems, Resources and Agriculture (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-france-eta.margyn.workers.dev/eta?origin=Paris+Gare+du+Nord&destination=Paris+Gare+de+Lyon" 2. Expect HTTP 200 and JSON with fields as_of, confidence, error, source, status, summary. 3. Through Telegraph the node routes ROUTE_ETA questions to this miner (registration 6066, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Origin must be at most 256 UTF-8 bytes. Destination must be at most 256 UTF-8 bytes.

## Evidence

Registration 6066 (zk-fr-net) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: ROUTE_ETA: rank 1, score 0.8058, epoch 103. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields as_of, confidence, error, source, status, summary. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (ROUTE_ETA) was disqualified up to epoch 68 after the miner refused a question with AMBIGUOUS_LOCATION. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-03: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-fr-net.

## Where the code is

The Worker that serves this miner is `telegraph-s2-france-eta`. Its bundled modules are in `../../workers/telegraph-s2-france-eta/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/be1aa5cfae8c57dea6e0beb9a2a64a63e89946b1/s2/zk-fr-net.yaml.
