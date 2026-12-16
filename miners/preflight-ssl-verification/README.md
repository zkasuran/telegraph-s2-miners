# SkyWire Source Window Forecast (alias)

Registration `5106`, slug `preflight-ssl-verification`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Exact 1-240-hour point-model forecast windows from MET Norway and NOAA GFS. NWS and ECCC supply independent national forecasts and published precipitation probabilities where available. Temperature extrema are source-sample extrema; peak precipitation chance retains its source periods or timestamps, coverage and disagreement and is not a whole-window event probability. No inferred odds. Serves WEATHER_FORECAST. Mission fit: Resources and Agriculture (closest fit, the intent is not in a mission list). Known issue: The host (Vercel) has disabled this deployment (HTTP 402), so the miner does not answer until it is redeployed.

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://preflight-ssl-verification.vercel.app/weather" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes WEATHER_FORECAST questions to this miner (registration 5106, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: The host (Vercel) has disabled this deployment (HTTP 402), so the miner does not answer until it is redeployed.

## Evidence

Registration 5106 (preflight-ssl-verification) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: WEATHER_FORECAST: rank 10, score 0.1911, epoch 200. The node counts 145 requests served by this miner. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (WEATHER_FORECAST) was disqualified up to epoch 68 after the miner refused a question with 402. Its host (Vercel) disabled the deployment (HTTP 402), so the miner cannot answer and the pair stays disqualified on 2026-12-16. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/preflight-ssl-verification.

## Where the code is

The Worker that serves this miner is `telegraph-sky`. Its bundled modules are in `../../workers/telegraph-sky/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://telegraph-descriptors.vercel.app/s2/preflight-ssl-verification.yaml.
