# ZK La Poste Prepaid Shipping Tariffs

Registration `4898`, slug `zk-shiptariff`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-grounded 2026 La Poste retail prepaid-package price and indicative ETA. Metropolitan France origins to metropolitan France or EU countries, up to 5 kg. Quotes the fully priced Boite M or L package, assuming contents fit; not ordinary weight-based postage, cheapest-carrier comparison or an account-specific booking quote. Serves SHIP_RATE_ETA. Mission fit: Commodities, Personal Agent, Resources and Agriculture (listed intent). Known issue: The node lists SHIP_RATE_ETA as offline on 2026-12-16.

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-shiptariff.margyn.workers.dev/quote?origin=Paris+Gare+du+Nord&destination=Paris+Gare+de+Lyon&weight_kg=2" 2. Expect HTTP 200 and JSON with fields country_name_attribution, destination, error, intent, origin, quote_available. 3. Through Telegraph the node routes SHIP_RATE_ETA questions to this miner (registration 4898, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: The node lists SHIP_RATE_ETA as offline on 2026-12-16.

## Evidence

Registration 4898 (zk-shiptariff) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SHIP_RATE_ETA: rank 1, score 0.3861, epoch 199. Checked on 2026-12-16: the access link returns HTTP 200 with JSON fields country_name_attribution, destination, error, intent, origin, quote_available. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (SHIP_RATE_ETA) was disqualified up to epoch 72 after the miner refused a question with UNSUPPORTED_DESTINATION. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-16: offline. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-shiptariff.

## Where the code is

The Worker that serves this miner is `telegraph-s2-shiptariff`. Its bundled modules are in `../../workers/telegraph-s2-shiptariff/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/8f354a3c3b6276af530517786af045746e484580/s2/zk-shiptariff.yaml.
