# ZK Transit Evidence

Registration `7031509`, slug `zk-transit-evidence`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-backed airport context for a route or booking reference. Reservation state is explicitly unverified: locked, price, currency and expires_at are null because this service has no authenticated airline or agency reservation record. Serves TRAVEL_TRANSIT_LOCK. Mission fit: Consumer Automation (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trip.margyn.workers.dev/transit-lock?booking=JFK+to+LAX" 2. Expect HTTP 200 and JSON with fields airport_conditions, airports, as_of, attribution, booking_record_checked, confidence. 3. Through Telegraph the node routes TRAVEL_TRANSIT_LOCK questions to this miner (registration 7031509, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 7031509 (zk-transit-evidence) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TRAVEL_TRANSIT_LOCK: rank 1, score 0.2004, epoch 87. The node counts 12 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields airport_conditions, airports, as_of, attribution, booking_record_checked, confidence. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-transit-evidence.

## Where the code is

The Worker that serves this miner is `telegraph-trip`. Its bundled modules are in `../../workers/telegraph-trip/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/b6dbf392cff1cb0ee632b276245e7e8c01b486f7/s2/zk-transit-evidence.yaml.
