# Storm risk grade

Registration `5403`, slug `skywire-storm-alert`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Grades storm and weather-disruption risk for a place and window from gusts, rainfall and thunderstorm signals (Open-Meteo forecast and ERA5 reanalysis) and active NWS alerts for US locations. Serves STORM_ALERT. Mission fit: Resources and Agriculture (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/storm?hours=What+is+the+capital+of+France%3F&location=London" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes STORM_ALERT questions to this miner (registration 5403, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 5403 (skywire-storm-alert) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: STORM_ALERT: rank 12, score 0.0056, epoch 132. The node counts 2 requests served by this miner. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/skywire-storm-alert.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/skywire-storm-alert.yaml.
