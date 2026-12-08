# SkyWire Sourced Storm Evidence

Registration `5207`, slug `zk-storm-prose`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Location-specific weather-disruption screening from MET Norway forecasts and, within US coverage, independent NWS gridpoint forecasts and active warnings. Returns the exact requested 1-240 hour window, canonical risk fields, source timestamps, per-variable coverage and source differences. Risk is an explicitly disclosed heuristic severity index, not a calibrated storm probability or an official warning. Serves STORM_ALERT. Mission fit: Resources and Agriculture (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-sky.margyn.workers.dev/storm?location=London&window_hours=24" 2. Expect HTTP 200 and JSON with fields as_of, attribution, available_peak_gust_kmh, available_peak_gust_sample_forecast, available_peak_gust_sample_kmh, available_peak_gust_valid_at. 3. Through Telegraph the node routes STORM_ALERT questions to this miner (registration 5207, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 5207 (zk-storm-prose) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: STORM_ALERT: rank 1, score 0.9454, epoch 141. The node counts 1 requests served by this miner. Checked on 2026-12-08: the access link returns HTTP 200 with JSON fields as_of, attribution, available_peak_gust_kmh, available_peak_gust_sample_forecast, available_peak_gust_sample_kmh, available_peak_gust_valid_at. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-storm-prose.

## Where the code is

The Worker that serves this miner is `telegraph-sky`. Its bundled modules are in `../../workers/telegraph-sky/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/82e308f8a6616a94bb90e9fb5d6dd2bb83425f22/s2/zk-storm-prose.yaml.
