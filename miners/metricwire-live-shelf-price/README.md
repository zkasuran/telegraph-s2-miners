# MetricWire Live Shelf Price

Registration `4986`, slug `metricwire-live-shelf-price`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

The most recent recorded in-store shelf price for a product, read live from Open Prices (Open Food Facts), Open Database Licence. A barcode filters prices directly; a product name is resolved to a barcode through the Open Food Facts product search first, then priced. The price, its currency, the store, the place and the date are reported. Serves LIVE_SHELF_PRICE. Mission fit: Consumer Automation, Consumer Platform, Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-metric.margyn.workers.dev/shelf" 2. Expect HTTP 200 and JSON with fields as_of, attribution, confidence, currency, date, intent. 3. Through Telegraph the node routes LIVE_SHELF_PRICE questions to this miner (registration 4986, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: code is a product barcode. Pass a product name as the question for a name match. Coverage follows Open Prices, a crowdsourced open dataset, so a well-known product or barcode returns the best match.

## Evidence

Registration 4986 (metricwire-live-shelf-price) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: LIVE_SHELF_PRICE: rank 10, score 0.0015, epoch 214. The node counts 137 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 1 calls to it and 1 succeeded. Checked on 2026-12-18: the access link returns HTTP 200 with JSON fields as_of, attribution, confidence, currency, date, intent. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/metricwire-live-shelf-price.

## Where the code is

The Worker that serves this miner is `telegraph-metric`. Its bundled modules are in `../../workers/telegraph-metric/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/388a1a88b7b2f64478349dc73b05e4f884202cf2/s2/metricwire-live-shelf-price.yaml.
