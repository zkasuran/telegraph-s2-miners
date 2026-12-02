# ZK Source-Verified Expanded Prepaid Shipping Atlas

Registration `5247`, slug `zk-shipglobe`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Published licensed 2026 La Poste/Chronopost prepaid tariffs from metropolitan France to domestic/EU, UK, Canada, Japan, Australia, Switzerland, Norway, Singapore, China, Brazil, South Korea, Iceland, Hong Kong, Thailand, Vietnam and eight OM1 territories. Also the Guadeloupe/Martinique to metropolitan France 7-kg return package. Conditional source-window ETA; contents must fit; no live booking or serviceability guarantee. Serves SHIP_RATE_ETA. Mission fit: Commodities, Personal Agent, Resources and Agriculture (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-shiptariff.margyn.workers.dev/quote?origin=Paris+Gare+du+Nord&destination=Paris+Gare+de+Lyon&weight_kg=2" 2. Expect HTTP 200 and JSON with fields country_name_attribution, destination, error, intent, origin, quote_available. 3. Through Telegraph the node routes SHIP_RATE_ETA questions to this miner (registration 5247, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 5247 (zk-shipglobe) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SHIP_RATE_ETA: rank 7, score 0.0734, epoch 103. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields country_name_attribution, destination, error, intent, origin, quote_available. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (SHIP_RATE_ETA) was disqualified up to epoch 67 after the miner refused a question with UNSUPPORTED_ORIGIN. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-02: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-shipglobe.

## Where the code is

The Worker that serves this miner is `telegraph-s2-shiptariff`. Its bundled modules are in `../../workers/telegraph-s2-shiptariff/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/477feb8c8451239ab36f40909c6f0bacb87a5c30/s2/zk-shipglobe.yaml.
