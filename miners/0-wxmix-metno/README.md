# Air temperature from MET Norway

Registration `6290`, slug `0-wxmix-metno`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Current air temperature in degrees Celsius for a place name or a latitude,longitude pair, read from MET Norway's locationforecast API (air_temperature of the first hour at the coordinates of the place). Returns temperature_c, the resolved place, the time of the value and the source. One of several single-source weather miners of this wallet. A place that cannot be resolved gets a plain refusal. Serves WEATHER_CHECK_TEMPERATURE. Mission fit: Resources and Agriculture (closest fit, the intent is not in a mission list). Single-source miner: it reads exactly one public source, so that every source family has a miner on the intents the node scores against a reference value. Details in mix/README.md.

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-mix.vercel.app/api/weather/metno?location=London" 2. Expect HTTP 200 and JSON with fields confidence, intent, latitude, location, longitude, method. 3. Through Telegraph the node routes WEATHER_CHECK_TEMPERATURE questions to this miner (registration 6290, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6290 (0-wxmix-metno) is active on the Telegraph devnode since 2026-12-01, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: WEATHER_CHECK_TEMPERATURE: rank 7, score 0.633333, epoch 117. The node counts 1 requests served by this miner. Checked on 2026-12-04: the access link returns HTTP 200 with JSON fields confidence, intent, latitude, location, longitude, method. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/0-wxmix-metno.

## Where the code is

The Worker that serves this miner is `telegraph-mix`. Its bundled modules are in `../../workers/telegraph-mix/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/78ee92e5da5916199500085cb59ae3e0acc99958/mix/descriptors/0-wxmix-metno.yaml.
