# FAA Travel Status with Typed Mapping

Registration `710639`, slug `zk-travel-nas`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Current US/NAS airport-level disruption status from the FAA, with explicit source timestamp and digest. Supports airport codes, ICAO aliases, city names and US airport routes. Returns active ground stops, ground delays, arrival or departure delays and time/scope-qualified closure NOTAMs. Airport-level status does not establish the status of an individual flight. Serves TRAVEL_DISRUPTION. Mission fit: Consumer Automation, Resources and Agriculture (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-travel.margyn.workers.dev/travel-disruption?airport=KJFK" 2. Expect HTTP 200 and JSON with fields airport, airport_statuses, airports_affected, answer, as_of, attribution. 3. Through Telegraph the node routes TRAVEL_DISRUPTION questions to this miner (registration 710639, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 710639 (zk-travel-nas) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TRAVEL_DISRUPTION: rank 6, score 0.1305, epoch 87. The node counts 7 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 4 calls to it and 0 succeeded. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields airport, airport_statuses, airports_affected, answer, as_of, attribution. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-travel-nas.

## Where the code is

The Worker that serves this miner is `telegraph-travel`. Its bundled modules are in `../../workers/telegraph-travel/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/bf584b121c4cf564bc842f2a0f51bec3258526cd/s2/zk-travel-nas.yaml.
