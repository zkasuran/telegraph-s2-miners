# ZK Macro Year, World Bank unemployment

Registration `77391`, slug `zk-macro-year`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Historical World Bank unemployment, total (% of total labor force), modeled ILO estimate SL.UEM.TOTL.ZS for a named country and year. Preserves observation precision, reports annual period and source URL and declines unavailable observations. World Bank WDI data under CC BY 4.0 with provider attribution. Serves MACRO_ECONOMIC_INDICATOR. Mission fit: Asset Management, Commodities, Conflict Intelligence (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-data.margyn.workers.dev/macro?indicator=8.8.8.8&country=DE&year=2020" 2. Expect HTTP 200 and JSON with fields answer, as_of, attribution, confidence, country, country_code. 3. Through Telegraph the node routes MACRO_ECONOMIC_INDICATOR questions to this miner (registration 77391, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 77391 (zk-macro-year) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: MACRO_ECONOMIC_INDICATOR: rank 3, score 0.1378, epoch 87. The node counts 14 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 1 calls to it and 1 succeeded. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, as_of, attribution, confidence, country, country_code. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-macro-year.

## Where the code is

The Worker that serves this miner is `telegraph-data`. Its bundled modules are in `../../workers/telegraph-data/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/51f6018d72eaff11c63db4c5e62e2568210aea27/s2/zk-macro-year.yaml.
