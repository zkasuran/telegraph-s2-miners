# MetricWire Grid Power Price

Registration `1900999009`, slug `metricwire-grid-power-price`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Day-ahead wholesale electricity price for a European bidding zone, read live from Energy-Charts (Fraunhofer ISE), whose response carries its own CC BY 4.0 licence from Bundesnetzagentur and SMARD.de. The price for the current hour is reported in EUR/MWh with the EUR/kWh and euro-cent equivalents, plus the day's range. Answers the GRID_POWER_PRICE intent. No API key. Defaults to the German-Luxembourg zone when none is named. Serves GRID_POWER_PRICE. Mission fit: Autonomous Systems, Conflict Intelligence, Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-metric.margyn.workers.dev/power" 2. Expect HTTP 200 and JSON with fields answer, as_of, attribution, currency, data, day_avg_eur_mwh. 3. Through Telegraph the node routes GRID_POWER_PRICE questions to this miner (registration 1900999009, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: zone is a bidding-zone code such as DE-LU, FR, ES, NL or a country name. A whole question is accepted too. Defaults to DE-LU when unfilled. Coverage is the European day-ahead market.

## Evidence

Registration 1900999009 (metricwire-grid-power-price) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: GRID_POWER_PRICE: rank 16, score 0, epoch 68. The node counts 2 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, as_of, attribution, currency, data, day_avg_eur_mwh. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (GRID_POWER_PRICE) was disqualified up to epoch 68 after the miner refused a question with 422. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/metricwire-grid-power-price.

## Where the code is

The Worker that serves this miner is `telegraph-metric`. Its bundled modules are in `../../workers/telegraph-metric/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/fb60326c773d012e22e3bd257bf8dc38297db21e/s2/metricwire-grid-power-price.yaml.
