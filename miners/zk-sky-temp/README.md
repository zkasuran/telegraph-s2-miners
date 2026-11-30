# SkyWire Source-Mapped Temperature

Registration `730401`, slug `zk-sky-temp`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Current-hour air-temperature estimate at a caller's place or coordinates from MET Norway Locationforecast, with a separately timestamped independent nearby NOAA METAR observation when available. Primary Celsius value is source-copied, not averaged with different sites. Explicit source identity, model valid time, observation age, station distance and unavailable-data errors. Serves WEATHER_CHECK_TEMPERATURE. Mission fit: Resources and Agriculture (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-sky.margyn.workers.dev/weather?location=London" 2. Expect HTTP 200 and JSON with fields apparent_temperature_c, as_of, attribution, cloud_cover_percent, condition, coordinate_source. 3. Through Telegraph the node routes WEATHER_CHECK_TEMPERATURE questions to this miner (registration 730401, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 730401 (zk-sky-temp) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: WEATHER_CHECK_TEMPERATURE: rank 16, score 0.925, epoch 88. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields apparent_temperature_c, as_of, attribution, cloud_cover_percent, condition, coordinate_source. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-sky-temp.

## Where the code is

The Worker that serves this miner is `telegraph-sky`. Its bundled modules are in `../../workers/telegraph-sky/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/3c78eef856300caf50a80e7385053944be06d001/s2/zk-sky-temp.yaml.
