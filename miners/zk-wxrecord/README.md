# SkyWire Original Recorded Weather

Registration `5213`, slug `zk-wxrecord`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Recorded station weather for an exact past date. Original NOAA daily observations and licensed national daily sources, including SILO Australian station data only where per-value source code is zero. Interpolation and missing observations are withheld. A source-labelled station observing date is not guaranteed to use local midnight boundaries. No current forecast substitutes for a historical observation. Serves WEATHER_FORECAST_VERIFY. Mission fit: Autonomous Systems, Commodities, Conflict Intelligence (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-sky.margyn.workers.dev/forecast-verify?location=London&date=2024-06-14" 2. Expect HTTP 200 and JSON with fields as_of, attribution, condition, coordinate_source, cross_check, date. 3. Through Telegraph the node routes WEATHER_FORECAST_VERIFY questions to this miner (registration 5213, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 5213 (zk-wxrecord) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: WEATHER_FORECAST_VERIFY: rank 15, score 0.0002, epoch 117. The node counts 14 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 5 calls to it and 2 succeeded. Checked on 2026-12-04: the access link returns HTTP 200 with JSON fields as_of, attribution, condition, coordinate_source, cross_check, date. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-wxrecord.

## Where the code is

The Worker that serves this miner is `telegraph-sky`. Its bundled modules are in `../../workers/telegraph-sky/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/e4004ef33acc7e5324af40b0357c98cee1ffd0ac/s2/zk-wxrecord.yaml.
