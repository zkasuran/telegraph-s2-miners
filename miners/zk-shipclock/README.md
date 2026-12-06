# ZK Calendar-Day Prepaid Shipping Quotes

Registration `5187`, slug `zk-shipclock`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-backed 2026 La Poste and Chronopost prepaid-package tariffs from metropolitan France. Returns a calendar-day ETA interval through explicit output mapping, while retaining the source working-day transit window. Conditional published retail price, not a live booking, serviceability guarantee or cheapest-carrier comparison. Contents must fit the package. Serves SHIP_RATE_ETA. Mission fit: Commodities, Personal Agent, Resources and Agriculture (listed intent). Known issue: The node lists SHIP_RATE_ETA as offline on 2026-12-06.

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-shiptariff.margyn.workers.dev/quote?origin=Paris+Gare+du+Nord&destination=Paris+Gare+de+Lyon&weight_kg=2" 2. Expect HTTP 200 and JSON with fields country_name_attribution, destination, error, intent, origin, quote_available. 3. Through Telegraph the node routes SHIP_RATE_ETA questions to this miner (registration 5187, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: The node lists SHIP_RATE_ETA as offline on 2026-12-06.

## Evidence

Registration 5187 (zk-shipclock) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SHIP_RATE_ETA: rank 12, score 0, epoch 129. Checked on 2026-12-06: the access link returns HTTP 200 with JSON fields country_name_attribution, destination, error, intent, origin, quote_available. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (SHIP_RATE_ETA) was disqualified up to epoch 67 after the miner refused a question with UNSUPPORTED_ORIGIN. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-06: offline. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-shipclock.

## Where the code is

The Worker that serves this miner is `telegraph-s2-shiptariff`. Its bundled modules are in `../../workers/telegraph-s2-shiptariff/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/8e7738a81016493497bf2935970ab61ddfe0f7bb/s2/zk-shipclock.yaml.
