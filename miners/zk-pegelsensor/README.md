# ZK PEGELONLINE Sensor Observations

Registration `6088`, slug `zk-pegelsensor`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Live numeric WSV PEGELONLINE gauge observations from Germany, using station UUIDs and exact publisher series. Water level, discharge, water and air temperature, wind, conductivity, pH, dissolved oxygen and other available instrument readings. Preserves native units, vertical datum, original observation time and raw-data status. Serves SENSOR_TELEMETRY_VERIFY. Mission fit: Autonomous Systems, Consumer Platform, Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-pegelsensor.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes SENSOR_TELEMETRY_VERIFY questions to this miner (registration 6088, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6088 (zk-pegelsensor) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SENSOR_TELEMETRY_VERIFY: rank 4, score 0.5111, epoch 198. The node counts 1 requests served by this miner. Checked on 2026-12-16: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (SENSOR_TELEMETRY_VERIFY) was disqualified up to epoch 66 after the miner refused a question with station_not_found. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-16: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-pegelsensor.

## Where the code is

The Worker that serves this miner is `telegraph-s2-pegelsensor`. Its bundled modules are in `../../workers/telegraph-s2-pegelsensor/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/1d901e25dc6e855bce32bff5f33fe98e829b68ef/s2/zk-pegelsensor.yaml.
