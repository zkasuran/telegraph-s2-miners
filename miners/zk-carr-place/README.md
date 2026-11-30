# ZK Australia Post Exact Locality Letter Network

Registration `732085`, slug `zk-carr-place`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-backed Australia Post national letter-network coverage with exact locality, state and postcode matching. The full source label must agree with the dated GeoNames records and its code with ABS ASGS2021 postal areas. Reports ordinary-letter network only, with ACCC July2026 policy evidence. Does not establish individual-address delivery or shipment acceptance. Serves CARRIER_SERVICEABILITY. Mission fit: Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-carr.margyn.workers.dev/serviceability?carrier=Chunghwa+Post&area=100" 2. Expect HTTP 200 and JSON with fields area, as_of, as_of_semantics, basis, carrier, coverage_semantics. 3. Through Telegraph the node routes CARRIER_SERVICEABILITY questions to this miner (registration 732085, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 732085 (zk-carr-place) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CARRIER_SERVICEABILITY: rank 15, score 0, epoch 68. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields area, as_of, as_of_semantics, basis, carrier, coverage_semantics. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-carr-place.

## Where the code is

The Worker that serves this miner is `telegraph-s2-carr`. Its bundled modules are in `../../workers/telegraph-s2-carr/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/0046ebce6b659794a65533f5cb201750a73e1e0a/s2/zk-carr-place.yaml.
