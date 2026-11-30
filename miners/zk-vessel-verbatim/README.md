# VesselWire Verbatim AIS Reports

Registration `751084`, slug `zk-vessel-verbatim`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-reported AIS telemetry and bounded reported-field comparisons from Fintraffic Digitraffic marine reception. Every request retains the complete question, including time, units, negation and other conditions. Latest records are not substituted for historical snapshots or future measured telemetry. Serves VESSEL_TELEMETRY_VERIFY. Mission fit: Commodities, Conflict Intelligence, Resources and Agriculture (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-vessel.margyn.workers.dev/vessel-telemetry-verify?question=What+is+the+capital+of+France%3F" 2. Expect HTTP 200 and JSON with fields as_of, candidates, confidence, intent, summary, verdict. 3. Through Telegraph the node routes VESSEL_TELEMETRY_VERIFY questions to this miner (registration 751084, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 751084 (zk-vessel-verbatim) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: VESSEL_TELEMETRY_VERIFY: rank 6, score 0.1144, epoch 87. The node counts 36 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 1 calls to it and 1 succeeded. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, candidates, confidence, intent, summary, verdict. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-vessel-verbatim.

## Where the code is

The Worker that serves this miner is `telegraph-vessel`. Its bundled modules are in `../../workers/telegraph-vessel/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/a5957cb48ab0bb9bac15b8a55e89ccb2e1c89533/s2/zk-vessel-verbatim.yaml.
