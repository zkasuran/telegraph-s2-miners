# Recorded weather and forecast verification

Registration `4929`, slug `zk-wxobs`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Recorded high and low temperature, precipitation and conditions for a place and date from the Open-Meteo ERA5 archive and NOAA NCEI GHCN-Daily stations, with the forecast error when a forecast value is given. Future dates return the climatological normal for that day. Serves WEATHER_FORECAST_VERIFY. Mission fit: Autonomous Systems, Commodities, Conflict Intelligence (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/forecast-verify?location=London&date=2024-06-14" 2. Expect HTTP 200 and JSON with fields as_of, attribution, condition, coordinate_source, cross_check, date. 3. Through Telegraph the node routes WEATHER_FORECAST_VERIFY questions to this miner (registration 4929, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 4929 (zk-wxobs) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: WEATHER_FORECAST_VERIFY: rank 1, score 0.9951, epoch 214. The node counts 115 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 5 calls to it and 2 succeeded. Checked on 2026-12-18: the access link returns HTTP 200 with JSON fields as_of, attribution, condition, coordinate_source, cross_check, date. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-wxobs.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/zk-wxobs.yaml.
