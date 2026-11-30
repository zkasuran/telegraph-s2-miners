# SkyWire Source Window Forecast

Registration `73156`, slug `zk-sky-forecast2`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Exact 1-240-hour point-model forecast windows from MET Norway and NOAA GFS. NWS and ECCC supply independent national forecasts and published precipitation probabilities where available. Temperature extrema are source-sample extrema; peak precipitation chance retains its source periods or timestamps, coverage and disagreement and is not a whole-window event probability. No inferred odds. Serves WEATHER_FORECAST. Mission fit: Resources and Agriculture (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-sky.margyn.workers.dev/forecast?location=London" 2. Expect HTTP 200 and JSON with fields answer, as_of, attribution, condition, condition_context_periods, condition_periods. 3. Through Telegraph the node routes WEATHER_FORECAST questions to this miner (registration 73156, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 73156 (zk-sky-forecast2) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: WEATHER_FORECAST: rank 11, score 0.1323, epoch 87. The node counts 10 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, as_of, attribution, condition, condition_context_periods, condition_periods. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-sky-forecast2.

## Where the code is

The Worker that serves this miner is `telegraph-sky`. Its bundled modules are in `../../workers/telegraph-sky/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/e35cb00bd554f29297dfd79fe0324a36c969dc73/s2/zk-sky-forecast2.yaml.
