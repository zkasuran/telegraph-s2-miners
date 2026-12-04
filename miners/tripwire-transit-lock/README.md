# TripWire Transit Lock Verify

Registration `4462`, slug `tripwire-transit-lock`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Transit-protection check for a multi-leg journey, answered by a language model at request time. Serves TRAVEL_TRANSIT_LOCK. Mission fit: Consumer Automation (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trip.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes TRAVEL_TRANSIT_LOCK questions to this miner (registration 4462, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: question is the itinerary and the connection to check. Passing the whole question verbatim works too. A single passage, not a batch.

## Evidence

Registration 4462 (tripwire-transit-lock) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TRAVEL_TRANSIT_LOCK: rank 3, score 0.0631, epoch 117. Checked on 2026-12-04: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/tripwire-transit-lock.

## Where the code is

The Worker that serves this miner is `telegraph-trip`. Its bundled modules are in `../../workers/telegraph-trip/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/tripwire-transit-lock.yaml.
