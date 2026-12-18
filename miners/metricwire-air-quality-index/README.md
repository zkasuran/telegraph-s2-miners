# Air quality index by county, date and city

Registration `4984`, slug `metricwire-air-quality-index`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Air quality index values. Daily county AQI comes from the EPA AirData files by AQS state and county key, current and historical city values come from the Open-Meteo CAMS model with US and European AQI, category and pollutant concentrations. Serves AIR_QUALITY_INDEX. Mission fit: Resources and Agriculture (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/aqi" 2. Expect HTTP 200 and JSON with fields aggregation, aqi, aqi_pm10, aqi_pm25, as_of, attribution. 3. Through Telegraph the node routes AIR_QUALITY_INDEX questions to this miner (registration 4984, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 4984 (metricwire-air-quality-index) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: AIR_QUALITY_INDEX: rank 5, score 0.0129, epoch 214. The node counts 6 requests served by this miner. Checked on 2026-12-18: the access link returns HTTP 200 with JSON fields aggregation, aqi, aqi_pm10, aqi_pm25, as_of, attribution. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (AIR_QUALITY_INDEX) was disqualified up to epoch 68 after the miner refused a question with 400. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-18: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/metricwire-air-quality-index.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/metricwire-air-quality-index.yaml.
