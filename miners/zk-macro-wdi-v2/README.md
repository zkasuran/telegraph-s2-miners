# ZK Macro WDI Observations

Registration `77426`, slug `zk-macro-wdi-v2`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Historical World Bank WDI modeled-ILO unemployment for one country and year, with exact source values, explicit annual period, provider attribution and unavailable-observation refusals. Serves MACRO_ECONOMIC_INDICATOR. Mission fit: Asset Management, Commodities, Conflict Intelligence (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-metric.margyn.workers.dev/macro?indicator=8.8.8.8&country=DE&year=2020" 2. Expect HTTP 200 and JSON with fields answer, as_of, confidence, frequency, intent, rate_pct. 3. Through Telegraph the node routes MACRO_ECONOMIC_INDICATOR questions to this miner (registration 77426, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 77426 (zk-macro-wdi-v2) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: MACRO_ECONOMIC_INDICATOR: rank 6, score 0.1292, epoch 85. The node counts 8 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, as_of, confidence, frequency, intent, rate_pct. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-macro-wdi-v2.

## Where the code is

The Worker that serves this miner is `telegraph-metric`. Its bundled modules are in `../../workers/telegraph-metric/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/92652cac04dbc060d56adf41f3d14dff2446e5f4/s2/zk-macro-wdi-v2.yaml.
