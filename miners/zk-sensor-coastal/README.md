# ZK Publisher-backed Coastal and Sensor Observations

Registration `7317615`, slug `zk-sensor-coastal`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Original numeric publisher observations for explicitly identified Sensor.Community sensors, NOAA NDBC buoys, NWS stations, USGS sites and NOAA CO-OPS stations. CO-OPS water levels require an explicit vertical datum, such as water level MLLW. Reports station barometric pressure, air and water temperature and wind speed, gust and direction with source units and timestamps. Serves SENSOR_TELEMETRY_VERIFY. Mission fit: Autonomous Systems, Consumer Platform, Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-tele.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes SENSOR_TELEMETRY_VERIFY questions to this miner (registration 7317615, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 7317615 (zk-sensor-coastal) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SENSOR_TELEMETRY_VERIFY: rank 11, score 0, epoch 68. The node counts 6 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 5 calls to it and 4 succeeded. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-sensor-coastal.

## Where the code is

The Worker that serves this miner is `telegraph-tele`. Its bundled modules are in `../../workers/telegraph-tele/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/a689fa2765d3469e3626930e85b07dd494091514/s2/zk-sensor-coastal.yaml.
