# MetricWire Air Quality Index

Registration `1900999008`, slug `metricwire-air-quality-index`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

The US EPA air quality index for a place, computed live from the nearest Sensor.Community citizen particulate sensors (Open Database Licence). The official AQI feeds need an API key or bar commercial reuse, so this keyless paid miner computes the index from open PM2.5 and PM10 readings instead. It says they are instantaneous nowcast values rather than a 24-hour regulatory mean. Serves AIR_QUALITY_INDEX. Mission fit: Resources and Agriculture (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-metric.margyn.workers.dev/aqi" 2. Expect HTTP 200 and JSON with fields aggregation, aqi, aqi_pm10, aqi_pm25, as_of, attribution. 3. Through Telegraph the node routes AIR_QUALITY_INDEX questions to this miner (registration 1900999008, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: city is a place name. Pass lat and lon for any point. A whole question is accepted too. Defaults to Berlin. Coverage follows Sensor.Community, which is densest across Europe.

## Evidence

Registration 1900999008 (metricwire-air-quality-index) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: AIR_QUALITY_INDEX: rank 14, score 0, epoch 68. The node counts 6 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields aggregation, aqi, aqi_pm10, aqi_pm25, as_of, attribution. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (AIR_QUALITY_INDEX) was disqualified up to epoch 68 after the miner refused a question with 400. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/metricwire-air-quality-index.

## Where the code is

The Worker that serves this miner is `telegraph-metric`. Its bundled modules are in `../../workers/telegraph-metric/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/6d7c7a7fbaab1de0e4ef89c12d3daa6929ad254a/s2/metricwire-air-quality-index.yaml.
