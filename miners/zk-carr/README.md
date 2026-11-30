# ZK Chunghwa Post Domestic Express Coverage

Registration `732063`, slug `zk-carr`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-backed Taiwan domestic-express coverage from Chunghwa Post open dataset 20017. Answers literal full-area coverage and complete whole-street inclusions or exclusions. Product-scoped; other carriers, partial postcodes, holiday rules, house-number restrictions and shipment acceptance need separate evidence. Serves CARRIER_SERVICEABILITY. Mission fit: Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-carr.margyn.workers.dev/serviceability?carrier=Chunghwa+Post&area=100" 2. Expect HTTP 200 and JSON with fields area, as_of, as_of_semantics, basis, carrier, coverage_semantics. 3. Through Telegraph the node routes CARRIER_SERVICEABILITY questions to this miner (registration 732063, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 732063 (zk-carr) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CARRIER_SERVICEABILITY: rank 28, score 0, epoch 68. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields area, as_of, as_of_semantics, basis, carrier, coverage_semantics. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-carr.

## Where the code is

The Worker that serves this miner is `telegraph-s2-carr`. Its bundled modules are in `../../workers/telegraph-s2-carr/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/c86c8930fc736c7f59a83ade72726c44b6c1b55d/s2/zk-carr.yaml.
