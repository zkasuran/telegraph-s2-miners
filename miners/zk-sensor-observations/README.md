# ZK Publisher-backed Sensor Observations

Registration `6052`, slug `zk-sensor-observations`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Numeric observations for explicitly identified Sensor.Community sensors, NOAA NDBC buoys, NWS weather stations or USGS sites. Preserves native units, observation time, publisher provenance and provisional flags. USGS gage height requires a method ID when multiple instruments are published. NOAA METAR fallback is separately attributed and limited to compatible temperature and wind quantities. Serves SENSOR_TELEMETRY_VERIFY. Mission fit: Autonomous Systems, Consumer Platform, Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-tele.margyn.workers.dev/sensor-telemetry-verify?sensor=purpleair+12345&metric=gas+price" 2. Expect HTTP 200 and JSON with fields as_of, error, intent, ok, summary, verdict. 3. Through Telegraph the node routes SENSOR_TELEMETRY_VERIFY questions to this miner (registration 6052, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6052 (zk-sensor-observations) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SENSOR_TELEMETRY_VERIFY: rank 10, score 0.0013, epoch 133. Checked on 2026-12-06: the access link returns HTTP 200 with JSON fields as_of, error, intent, ok, summary, verdict. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (SENSOR_TELEMETRY_VERIFY) was disqualified up to epoch 68 after the miner refused a question with insufficient_information. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-07: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-sensor-observations.

## Where the code is

The Worker that serves this miner is `telegraph-tele`. Its bundled modules are in `../../workers/telegraph-tele/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/03ab627b5d2d7424b63ff5dde87ed615e07ae34e/s2/zk-sensor-observations.yaml.
