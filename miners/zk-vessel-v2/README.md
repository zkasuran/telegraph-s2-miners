# VesselWire Source-Reported AIS v2

Registration `70068`, slug `zk-vessel-v2`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-reported ship AIS from Fintraffic Digitraffic. Reads one MMSI or a uniquely resolved vessel name, normalizes AIS unavailable values, reports timestamps and source URLs and checks explicit speed or status predicates against the report. Single-source AIS is not independent vessel verification. Coverage is Fintraffic AIS reception, not worldwide. CC BY 4.0 with attribution. Serves VESSEL_TELEMETRY_VERIFY. Mission fit: Commodities, Conflict Intelligence, Resources and Agriculture (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-vessel.margyn.workers.dev/vessel-telemetry-verify" 2. Expect HTTP 200 and JSON with fields as_of, candidates, confidence, intent, summary, verdict. 3. Through Telegraph the node routes VESSEL_TELEMETRY_VERIFY questions to this miner (registration 70068, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: One vessel per request; question maximum 400 characters.

## Evidence

Registration 70068 (zk-vessel-v2) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: VESSEL_TELEMETRY_VERIFY: rank 7, score 0.1055, epoch 85. The node counts 36 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 2 calls to it and 2 succeeded. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, candidates, confidence, intent, summary, verdict. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-vessel-v2.

## Where the code is

The Worker that serves this miner is `telegraph-vessel`. Its bundled modules are in `../../workers/telegraph-vessel/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/06281787f8f123fb9c4d8d59d3310de675db06d8/s2/zk-vessel-v2.yaml.
