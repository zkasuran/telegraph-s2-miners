# SkyWire Observed Air Temperature (alias)

Registration `6295`, slug `0-zk-airtemp`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Current observed air temperature from the nearest fresh NOAA METAR station within 30 km, with actual observation time, station identity, distance, requested and measurement coordinates and raw report disclosed. Explicit ICAO station requests query only that station and abstain if unavailable. City or coordinate requests fall back to a labeled MET Norway point-model estimate when no eligible observation is available. Serves WEATHER_CHECK_TEMPERATURE. Mission fit: Resources and Agriculture (closest fit, the intent is not in a mission list). Tie-break alias of zk-airtemp: the same route and the same answers. The slug starts with 0- so that it sorts before its source when scores tie. Details in aliases/README.md. Known issue: The node lists WEATHER_CHECK_TEMPERATURE as suspicious on 2026-12-06.

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-sky.margyn.workers.dev/weather-observed?location=London" 2. Expect HTTP 200 and JSON with fields as_of, attribution, coordinate_source, country, intent, latitude. 3. Through Telegraph the node routes WEATHER_CHECK_TEMPERATURE questions to this miner (registration 6295, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: The node lists WEATHER_CHECK_TEMPERATURE as suspicious on 2026-12-06.

## Evidence

Registration 6295 (0-zk-airtemp) is active on the Telegraph devnode since 2026-12-01, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: WEATHER_CHECK_TEMPERATURE: rank 1, score 0.75, epoch 129. The node counts 7 requests served by this miner. Checked on 2026-12-06: the access link returns HTTP 200 with JSON fields as_of, attribution, coordinate_source, country, intent, latitude. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/0-zk-airtemp.

## Where the code is

The Worker that serves this miner is `telegraph-sky`. Its bundled modules are in `../../workers/telegraph-sky/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/f53e5fd6924eae533bf673620fc4f53d1c912c37/aliases/0-zk-airtemp.yaml.
