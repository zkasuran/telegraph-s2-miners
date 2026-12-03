# DataWire Macro Economic Indicator

Registration `4472`, slug `datawire-macro-economic-indicator`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

A national macroeconomic figure for a named country, read live from World Bank Open Data at request time and returned as one natural sentence: the indicator, its most recent value and the year it is for. Covers GDP, GDP growth, GDP per capita, inflation, unemployment, population, government debt and similar series. Answers MACRO_ECONOMIC_INDICATOR. No API key. Serves MACRO_ECONOMIC_INDICATOR. Mission fit: Asset Management, Commodities, Conflict Intelligence (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-data.margyn.workers.dev/macro?country=DE&indicator=8.8.8.8" 2. Expect HTTP 200 and JSON with fields answer, as_of, attribution, confidence, country, country_code. 3. Through Telegraph the node routes MACRO_ECONOMIC_INDICATOR questions to this miner (registration 4472, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: indicator names a series such as GDP, inflation or unemployment and country names a nation such as the United States, China or Germany. A whole question is accepted too.

## Evidence

Registration 4472 (datawire-macro-economic-indicator) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: MACRO_ECONOMIC_INDICATOR: rank 11, score 0.0582, epoch 105. The node counts 20 requests served by this miner. Checked on 2026-12-03: the access link returns HTTP 200 with JSON fields answer, as_of, attribution, confidence, country, country_code. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/datawire-macro-economic-indicator.

## Where the code is

The Worker that serves this miner is `telegraph-data`. Its bundled modules are in `../../workers/telegraph-data/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/datawire-macro-economic-indicator.yaml.
