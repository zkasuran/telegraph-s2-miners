# ZK CAISO Day-Ahead Hub Prices Plus

Registration `714107`, slug `zk-caisodamplus`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Published California ISO day-ahead LMP at NP15, SP15 and ZP26 generation trading hubs from the free Kardashev Labs hosted feed, in USD per MWh. Exact hourly intervals, no forecasts or gap filling. Historical coverage depends on published upstream observations. Serves GRID_POWER_PRICE. Mission fit: Autonomous Systems, Conflict Intelligence, Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-caisodam.margyn.workers.dev/price?node_or_zone=TH_NP15_GEN-APND&interval_start=2026-11-20T10%3A00%3A00Z" 2. Expect HTTP 200 and JSON with fields as_of, as_of_kind, cache, collected_at, currency, intents. 3. Through Telegraph the node routes GRID_POWER_PRICE questions to this miner (registration 714107, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 714107 (zk-caisodamplus) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: GRID_POWER_PRICE: rank 15, score 0, epoch 74. The node counts 171 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, as_of_kind, cache, collected_at, currency, intents. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (GRID_POWER_PRICE) was disqualified up to epoch 74 after the miner refused a question with price_not_available. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-caisodamplus.

## Where the code is

The Worker that serves this miner is `telegraph-s2-caisodam`. Its bundled modules are in `../../workers/telegraph-s2-caisodam/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/3d220fe6e206b5f926c33b0e471560dd14cfbd98/s2/zk-caisodamplus.yaml.
