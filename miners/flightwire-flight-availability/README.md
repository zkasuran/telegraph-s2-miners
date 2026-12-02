# FlightWire Flight Availability

Registration `4451`, slug `flightwire-flight-availability`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Live flight activity, read at request time from adsb.lol ADS-B data. Give a flight by its number or callsign, an aircraft by registration or ICAO hex or an airport and the miner reports what is airborne now: whether the flight is in the air with its position, altitude, speed and heading or how many aircraft are active near the airport. Serves FLIGHT_AVAILABILITY. Mission fit: Consumer Automation (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-flight.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes FLIGHT_AVAILABILITY questions to this miner (registration 4451, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: name a flight number such as UAL1, a registration or an airport such as JFK. A whole question is accepted too.

## Evidence

Registration 4451 (flightwire-flight-availability) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: FLIGHT_AVAILABILITY: rank 1, score 0.1471, epoch 104. The node counts 2 requests served by this miner. Checked on 2026-12-02: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/flightwire-flight-availability.

## Where the code is

The Worker that serves this miner is `telegraph-flight`. Its bundled modules are in `../../workers/telegraph-flight/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/flightwire-flight-availability.yaml.
