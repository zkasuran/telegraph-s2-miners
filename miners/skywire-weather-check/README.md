# SkyWire Current Weather

Registration `5370`, slug `skywire-weather-check`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Current conditions for a named place, read live from the open-meteo API at request time and returned as one natural sentence: temperature, sky, feels-like, humidity and wind. Answers the WEATHER_CHECK intent for anywhere open-meteo can geocode. No API key, nothing cached that can go stale. Serves WEATHER_CHECK_TEMPERATURE. Mission fit: Resources and Agriculture (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-sky.margyn.workers.dev/weather?location=London" 2. Expect HTTP 200 and JSON with fields apparent_temperature_c, as_of, attribution, cloud_cover_percent, condition, coordinate_source. 3. Through Telegraph the node routes WEATHER_CHECK_TEMPERATURE questions to this miner (registration 5370, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: location is a place name such as London, Paris, Tokyo or "New York". A whole question is accepted too.

## Evidence

Registration 5370 (skywire-weather-check) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: WEATHER_CHECK_TEMPERATURE: rank 15, score 0.691666, epoch 138. The node counts 13 requests served by this miner. Checked on 2026-12-07: the access link returns HTTP 200 with JSON fields apparent_temperature_c, as_of, attribution, cloud_cover_percent, condition, coordinate_source. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/skywire-weather-check.

## Where the code is

The Worker that serves this miner is `telegraph-sky`. Its bundled modules are in `../../workers/telegraph-sky/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://gateway.pinata.cloud/ipfs/QmSdjvLP6vAcRhRkcDkdp3fhGqPGWtFXYttEiVHDEpS53C.
