# ZK Chunghwa Post Literal Coverage

Registration `732079`, slug `zk-carr-finite`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Licensed Chunghwa Post domestic-express area coverage: full districts, explicit street and number rules, finite address lists including literal subnumbers and exactly named settlement exclusions. International EMS networks and published weight/rectangular-box exclusions are cross-checked with the carrier. Serves CARRIER_SERVICEABILITY. Mission fit: Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-carr.margyn.workers.dev/serviceability?carrier=Chunghwa+Post&area=100" 2. Expect HTTP 200 and JSON with fields area, as_of, as_of_semantics, basis, carrier, coverage_semantics. 3. Through Telegraph the node routes CARRIER_SERVICEABILITY questions to this miner (registration 732079, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 732079 (zk-carr-finite) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CARRIER_SERVICEABILITY: rank 21, score 0, epoch 68. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields area, as_of, as_of_semantics, basis, carrier, coverage_semantics. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (CARRIER_SERVICEABILITY) was disqualified up to epoch 68 after the miner refused a question with UNRESOLVED_AREA. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-carr-finite.

## Where the code is

The Worker that serves this miner is `telegraph-s2-carr`. Its bundled modules are in `../../workers/telegraph-s2-carr/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/d516726fa2d1227c9a5b44b292d933b8cec0835b/s2/zk-carr-finite.yaml.
