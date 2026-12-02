# SkyWire Storm Alert

Registration `5403`, slug `skywire-storm-alert`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Active or upcoming severe weather for a named place, derived live from the open-meteo hourly forecast. Serves STORM_ALERT. Mission fit: Resources and Agriculture (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-sky.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes STORM_ALERT questions to this miner (registration 5403, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: location is a place name such as Miami, Manila or Tokyo. hours is 1 to 48 and defaults to 24. A whole question is accepted too.

## Evidence

Registration 5403 (skywire-storm-alert) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: STORM_ALERT: rank 10, score 0.0002, epoch 102. The node counts 2 requests served by this miner. Checked on 2026-12-02: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/skywire-storm-alert.

## Where the code is

The Worker that serves this miner is `telegraph-sky`. Its bundled modules are in `../../workers/telegraph-sky/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://gateway.pinata.cloud/ipfs/Qmb2tWGYXzJzMvT1aJXQmtHYxWM9cNpPwc1MmTSczGv3yu.
