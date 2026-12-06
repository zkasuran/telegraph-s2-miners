# TeleWire Sensor Telemetry Verify

Registration `4458`, slug `telewire-sensor-telemetry-verify`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Sensor telemetry check, answered by a language model at request time over the data in the request. Serves SENSOR_TELEMETRY_VERIFY. Mission fit: Autonomous Systems, Consumer Platform, Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-tele.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes SENSOR_TELEMETRY_VERIFY questions to this miner (registration 4458, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: question is the sensor readings and the expected range. Passing the whole question verbatim works too. A single passage, not a batch.

## Evidence

Registration 4458 (telewire-sensor-telemetry-verify) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SENSOR_TELEMETRY_VERIFY: rank 10, score 0.0013, epoch 129. The node counts 2 requests served by this miner. Checked on 2026-12-06: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/telewire-sensor-telemetry-verify.

## Where the code is

The Worker that serves this miner is `telegraph-tele`. Its bundled modules are in `../../workers/telegraph-tele/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/telewire-sensor-telemetry-verify.yaml.
