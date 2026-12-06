# ZK Hotel Live

Registration `6074`, slug `zk-hotel-live`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-backed hotel stay offers from Xotelo's free hotel-prices API, with exact property identity, dates and nightly units. Covers a partial catalog of 801 properties across eight searched cities, using one room for two adults and no children. Abstains on unknown properties, fewer than two reported channel offers, upstream failures and unsupported stays; never treats missing data as sold out. Serves HOTEL_AVAILABILITY. Mission fit: Consumer Automation (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-hotel-live.margyn.workers.dev/availability?hotel=Hilton+Garden+Inn+New+York+Times+Square&check_in=2027-03-10&nights=2" 2. Expect HTTP 200 and JSON with fields error, status. 3. Through Telegraph the node routes HOTEL_AVAILABILITY questions to this miner (registration 6074, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Sparse source use; at most one new node request every ten seconds.

## Evidence

Registration 6074 (zk-hotel-live) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: HOTEL_AVAILABILITY: rank 12, score 0.0013, epoch 129. Checked on 2026-12-06: the access link returns HTTP 200 with JSON fields error, status. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (HOTEL_AVAILABILITY) was disqualified up to epoch 68 after the miner refused a question with past_stay. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-06: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-hotel-live.

## Where the code is

The Worker that serves this miner is `telegraph-s2-hotel-live`. Its bundled modules are in `../../workers/telegraph-s2-hotel-live/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/0c7692947f12a8a26b5c561e4e54a9a555a83084/s2/zk-hotel-live.yaml.
