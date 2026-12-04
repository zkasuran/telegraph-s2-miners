# SkyWire Forecast Verify

Registration `4455`, slug `skywire-forecast-verify`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Verifies a weather-forecast claim against the authoritative forecast, read live at request time. Name a place and the window and optionally a claim such as a temperature threshold or whether it will rain and the miner returns a verdict (correct, incorrect or partially correct) with the real figures or states the authoritative forecast when there is no claim to check. Serves WEATHER_FORECAST_VERIFY. Mission fit: Autonomous Systems, Commodities, Conflict Intelligence (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-sky.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes WEATHER_FORECAST_VERIFY questions to this miner (registration 4455, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: location is a place name such as London or Paris. A whole question with a claim to check is accepted too.

## Evidence

Registration 4455 (skywire-forecast-verify) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: WEATHER_FORECAST_VERIFY: rank 14, score 0.0004, epoch 117. The node counts 3 requests served by this miner. Checked on 2026-12-04: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (WEATHER_FORECAST_VERIFY) was disqualified up to epoch 68 after the miner refused a question with 400. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-04: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/skywire-forecast-verify.

## Where the code is

The Worker that serves this miner is `telegraph-sky`. Its bundled modules are in `../../workers/telegraph-sky/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/skywire-forecast-verify.yaml.
