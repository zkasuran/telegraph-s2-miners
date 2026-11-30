# MetricWire Macro Economic Indicator

Registration `1900999012`, slug `metricwire-macro-economic-indicator`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

A national macroeconomic figure, read live from World Bank Open Data (CC BY 4.0): inflation, GDP, GDP growth, GDP per capita, unemployment, population, government debt and the current account. The most recent annual observation for a country and an indicator is returned, with the observation year stated because World Bank series lag. Answers the MACRO_ECONOMIC_INDICATOR intent. No API key. Serves MACRO_ECONOMIC_INDICATOR. Mission fit: Asset Management, Commodities, Conflict Intelligence (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-metric.margyn.workers.dev/macro" 2. Expect HTTP 200 and JSON with fields answer, as_of, confidence, country, country_code, frequency. 3. Through Telegraph the node routes MACRO_ECONOMIC_INDICATOR questions to this miner (registration 1900999012, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: country is a name or ISO code such as US, Germany or JP. The indicator names the figure (inflation, GDP, GDP growth, unemployment, population, debt). A whole question is accepted too. Defaults to US inflation.

## Evidence

Registration 1900999012 (metricwire-macro-economic-indicator) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: MACRO_ECONOMIC_INDICATOR: rank 8, score 0.1247, epoch 87. The node counts 11 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, as_of, confidence, country, country_code, frequency. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/metricwire-macro-economic-indicator.

## Where the code is

The Worker that serves this miner is `telegraph-metric`. Its bundled modules are in `../../workers/telegraph-metric/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/dea34e650353fd3afef84ae9cb603c8c5eda9013/s2/metricwire-macro-economic-indicator.yaml.
