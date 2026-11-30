# VesselWire Bounded AIS Area Reports

Registration `71268`, slug `zk-vessel-area`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Reports Fintraffic Digitraffic AIS records around an explicitly requested latitude and longitude within a radius greater than zero and at most 50 km. Returns at most 50 distinct MMSIs, newest records first, with normalized telemetry, per-record timestamps, freshness and available static metadata. Provider-filtered records use the documented default 24-hour window. Serves VESSEL_TELEMETRY_VERIFY. Mission fit: Commodities, Conflict Intelligence, Resources and Agriculture (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-vessel.margyn.workers.dev/vessel-telemetry-verify?question=What+is+the+capital+of+France%3F" 2. Expect HTTP 200 and JSON with fields as_of, candidates, confidence, intent, summary, verdict. 3. Through Telegraph the node routes VESSEL_TELEMETRY_VERIFY questions to this miner (registration 71268, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Explicit information-only area request; at most 400 characters.

## Evidence

Registration 71268 (zk-vessel-area) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: VESSEL_TELEMETRY_VERIFY: rank 5, score 0.1147, epoch 87. The node counts 9 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 1 calls to it and 1 succeeded. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, candidates, confidence, intent, summary, verdict. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-vessel-area.

## Where the code is

The Worker that serves this miner is `telegraph-vessel`. Its bundled modules are in `../../workers/telegraph-vessel/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/2faa48e60b8d51062c1fcab6b0b836d09d457bb8/s2/zk-vessel-area.yaml.
