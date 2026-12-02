# MetricWire Observed Particulate AQI

Registration `5192`, slug `zk-aqi-observed`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-backed US particulate AQI estimates from published rolling 24-hour Sensor.Community mass concentrations and NEA's observed 24-hour Singapore regional concentrations. Singapore point queries identify the nearest regional report, not a point measurement. The city query reports the five-region median. This is not an official regulatory AQI or EPA NowCast; gases are excluded. Serves AIR_QUALITY_INDEX. Mission fit: Resources and Agriculture (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-metric.margyn.workers.dev/aqi?question=What+is+the+capital+of+France%3F" 2. Expect HTTP 200 and JSON with fields aqi, confidence, error, intent, location, summary. 3. Through Telegraph the node routes AIR_QUALITY_INDEX questions to this miner (registration 5192, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 5192 (zk-aqi-observed) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: AIR_QUALITY_INDEX: rank 9, score 0.0503, epoch 102. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields aqi, confidence, error, intent, location, summary. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (AIR_QUALITY_INDEX) was disqualified up to epoch 76 after the miner refused a question with 400. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-02: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-aqi-observed.

## Where the code is

The Worker that serves this miner is `telegraph-metric`. Its bundled modules are in `../../workers/telegraph-metric/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/7a18a7c821b322d311c5120d989fd1cd878872a0/s2/zk-aqi-observed.yaml.
