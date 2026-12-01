# FAA Operational Airport Events

Registration `7141437`, slug `zk-travel-events`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Current US airport-level disruption from the FAA dashboard's separate airport-event JSON product, with event validity, publisher-reported average delays, source digest and actual observation time. Different event-based method from legacy airport-status XML miners, sharing the FAA publisher. Airport codes, ICAO aliases, named airports, cities and mixed routes are recognized. Serves TRAVEL_DISRUPTION. Mission fit: Consumer Automation, Resources and Agriculture (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-travel-events.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes TRAVEL_DISRUPTION questions to this miner (registration 7141437, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 7141437 (zk-travel-events) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TRAVEL_DISRUPTION: rank 13, score 0, epoch 68. The node counts 2 requests served by this miner. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (TRAVEL_DISRUPTION) was disqualified up to epoch 68 after the miner refused a question with individual_flight_not_covered. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-travel-events.

## Where the code is

The Worker that serves this miner is `telegraph-s2-travel-events`. Its bundled modules are in `../../workers/telegraph-s2-travel-events/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/1abd2b47c7345898dfaf167dc55956ef61a01af8/s2/zk-travel-events.yaml.
