# ZK Hotel Full-Stay Quotes

Registration `6080`, slug `zk-hotel-long`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-backed hotel offers for exact catalog properties and dates, one room for two adults and no children in THB. Xotelo stays are shorter than one calendar month (maximum 30 nights). Kampaeng Ngam Hotel also supports 31-365-night stays through its existing mapped direct room, only when its booking engine returns a completed offer covering every requested night. Serves HOTEL_AVAILABILITY. Mission fit: Consumer Automation (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-hotel-live.margyn.workers.dev/availability?hotel=Hilton+Garden+Inn+New+York+Times+Square&check_in=2027-03-10&nights=2" 2. Expect HTTP 200 and JSON with fields error, status. 3. Through Telegraph the node routes HOTEL_AVAILABILITY questions to this miner (registration 6080, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Sparse source use; at most one new node request every ten seconds.

## Evidence

Registration 6080 (zk-hotel-long) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: HOTEL_AVAILABILITY: rank 13, score 0.0014, epoch 136. Checked on 2026-12-07: the access link returns HTTP 200 with JSON fields error, status. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (HOTEL_AVAILABILITY) was disqualified up to epoch 68 after the miner refused a question with past_stay. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-07: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-hotel-long.

## Where the code is

The Worker that serves this miner is `telegraph-s2-hotel-live`. Its bundled modules are in `../../workers/telegraph-s2-hotel-live/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/e023ff290e5c393f397c13b26d9323a567ec5c51/s2/zk-hotel-long.yaml.
