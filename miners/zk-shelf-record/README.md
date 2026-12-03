# MetricWire Source-Linked Shelf Observations

Registration `6077`, slug `zk-shelf-record`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Dated Open Prices shelf observations with exact product and retailer constraints. Retrieves arbitrary price records on demand or the latest matching barcode observation. Returns source-linked major-currency prices; historical records are not represented as guaranteed current in-store quotes. Open Prices and Open Food Facts contributors, Open Database Licence 1.0. Serves LIVE_SHELF_PRICE. Mission fit: Consumer Automation, Consumer Platform, Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-metric.margyn.workers.dev/shelf?product=3017620422003&store=Acme+Store" 2. Expect HTTP 200 and JSON with fields as_of, attribution, confidence, currency, date, intent. 3. Through Telegraph the node routes LIVE_SHELF_PRICE questions to this miner (registration 6077, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6077 (zk-shelf-record) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: LIVE_SHELF_PRICE: rank 5, score 0.0892, epoch 105. The node counts 26 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 1 calls to it and 0 succeeded. Checked on 2026-12-03: the access link returns HTTP 200 with JSON fields as_of, attribution, confidence, currency, date, intent. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (LIVE_SHELF_PRICE) was disqualified up to epoch 68 after the miner refused a question with product_not_resolved. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-03: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-shelf-record.

## Where the code is

The Worker that serves this miner is `telegraph-metric`. Its bundled modules are in `../../workers/telegraph-metric/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/2f79de672fd8d7ef267a7a6dc1f6f917f99e8a03/s2/zk-shelf-record.yaml.
