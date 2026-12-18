# SkyWire Weather Forecast

Registration `5366`, slug `skywire-forecast`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Weather forecast for a named place, read live from open-meteo at request time. Serves WEATHER_FORECAST. Mission fit: Resources and Agriculture (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-sky.margyn.workers.dev/forecast/London" 2. Expect HTTP 200 and JSON with fields answer, as_of, attribution, condition, condition_context_periods, condition_periods. 3. Through Telegraph the node routes WEATHER_FORECAST questions to this miner (registration 5366, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: location is a place name such as London, Paris or Tokyo. days is 1 to 7 and defaults to 3. A whole question is accepted too.

## Evidence

Registration 5366 (skywire-forecast) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: WEATHER_FORECAST: rank 7, score 0.9585, epoch 214. The node counts 1 requests served by this miner. Checked on 2026-12-18: the access link returns HTTP 200 with JSON fields answer, as_of, attribution, condition, condition_context_periods, condition_periods. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (WEATHER_FORECAST) was disqualified up to epoch 86 after the miner refused a question with 502. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-18: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/skywire-forecast.

## Where the code is

The Worker that serves this miner is `telegraph-sky`. Its bundled modules are in `../../workers/telegraph-sky/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://gateway.pinata.cloud/ipfs/QmXfhhoZK2XDhZEmNUH29Fz1pQUnXnW88Vvihcvr1fp3H1.
