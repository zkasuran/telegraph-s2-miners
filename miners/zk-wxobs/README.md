# SkyWire Recorded Weather Verification

Registration `4929`, slug `zk-wxobs`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Recorded daily station observations for a named place or caller coordinates and exact past date. NOAA GHCN-Daily primary with a bounded original ECCC daily-observation fallback when Canadian NOAA records are absent or unavailable; official ECCC CSV corroboration, IEM/NWS distribution checks, 50 km station limit, quality flags and provenance. Missing values and unresolved identities are withheld. Serves WEATHER_FORECAST_VERIFY. Mission fit: Autonomous Systems, Commodities, Conflict Intelligence (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-sky.margyn.workers.dev/forecast-verify?location=London&date=2024-06-14" 2. Expect HTTP 200 and JSON with fields as_of, attribution, condition, coordinate_source, cross_check, date. 3. Through Telegraph the node routes WEATHER_FORECAST_VERIFY questions to this miner (registration 4929, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 4929 (zk-wxobs) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: WEATHER_FORECAST_VERIFY: rank 16, score 0.0002, epoch 117. The node counts 16 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 5 calls to it and 2 succeeded. Checked on 2026-12-04: the access link returns HTTP 200 with JSON fields as_of, attribution, condition, coordinate_source, cross_check, date. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-wxobs.

## Where the code is

The Worker that serves this miner is `telegraph-sky`. Its bundled modules are in `../../workers/telegraph-sky/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/44c924787684169f38d3d4a043412c2932535a70/s2/zk-wxobs.yaml.
