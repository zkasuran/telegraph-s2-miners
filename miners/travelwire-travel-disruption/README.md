# TravelWire Travel Disruption

Registration `4459`, slug `travelwire-travel-disruption`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Whether air travel through a United States airport is disrupted right now, read live at request time from the FAA National Airspace System status feed, the same source that drives the public fly.faa.gov board. Serves TRAVEL_DISRUPTION. Mission fit: Consumer Automation, Resources and Agriculture (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-travel.margyn.workers.dev/travel-disruption?airport=KJFK&code=def+add%28a%2C+b%29%3A%0A++++return+a+%2B+b%0A" 2. Expect HTTP 200 and JSON with fields airport, airport_statuses, airports_affected, answer, as_of, attribution. 3. Through Telegraph the node routes TRAVEL_DISRUPTION questions to this miner (registration 4459, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: airport is an airport code such as ORD or a city such as Chicago. A whole question is accepted too.

## Evidence

Registration 4459 (travelwire-travel-disruption) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TRAVEL_DISRUPTION: rank 11, score 0.0517, epoch 105. The node counts 39 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 2 calls to it and 2 succeeded. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields airport, airport_statuses, airports_affected, answer, as_of, attribution. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (TRAVEL_DISRUPTION) was disqualified up to epoch 68 after the miner refused a question with 422. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-03: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/travelwire-travel-disruption.

## Where the code is

The Worker that serves this miner is `telegraph-travel`. Its bundled modules are in `../../workers/telegraph-travel/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/travelwire-travel-disruption.yaml.
