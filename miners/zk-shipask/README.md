# ZK Source-Verified Shipping Questions

Registration `6102`, slug `zk-shipask`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Deterministic shipping-question parsing backed by published 2026 La Poste and Chronopost tariffs. Numeric prices and conditional delivery dates come from retained licensed rows and government calendars, never a language model. Limited prepaid-package lanes and capacities; contents must fit. Unsupported or conflicting countries receive no numeric quote. Not a booking or a cheapest-carrier comparison. Serves SHIP_RATE_ETA. Mission fit: Commodities, Personal Agent, Resources and Agriculture (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-shiptariff.margyn.workers.dev/shipping?query=climate+change" 2. Expect HTTP 200 and JSON with fields country_name_attribution, error, intent, source, status. 3. Through Telegraph the node routes SHIP_RATE_ETA questions to this miner (registration 6102, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6102 (zk-shipask) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SHIP_RATE_ETA: rank 10, score 0, epoch 131. The node counts 10 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 1 calls to it and 0 succeeded. Checked on 2026-12-06: the access link returns HTTP 200 with JSON fields country_name_attribution, error, intent, source, status. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (SHIP_RATE_ETA) was disqualified up to epoch 68 after the miner refused a question with QUERY_REQUIRES_CLARIFICATION. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-06: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-shipask.

## Where the code is

The Worker that serves this miner is `telegraph-s2-shiptariff`. Its bundled modules are in `../../workers/telegraph-s2-shiptariff/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/d1e2b868de79c583ee2550a64653622bbea4e584/s2/zk-shipask.yaml.
