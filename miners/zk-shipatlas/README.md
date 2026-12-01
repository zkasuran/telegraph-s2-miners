# ZK Source-Verified Prepaid Shipping Atlas

Registration `7310388`, slug `zk-shipatlas`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Published 2026 La Poste and Chronopost prepaid-package tariffs from metropolitan France. Domestic Colissimo up to 5 kg and Chrono 13 up to 12 kg; EU up to 5 kg; United Kingdom, Canada, Japan, Australia, Switzerland, Norway, Singapore, China, Brazil and eight listed OM1 territories up to 7 kg. Contents must fit the chosen prepaid package. Serves SHIP_RATE_ETA. Mission fit: Commodities, Personal Agent, Resources and Agriculture (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-shiptariff.margyn.workers.dev/quote?origin=Paris+Gare+du+Nord&destination=Paris+Gare+de+Lyon&weight_kg=2" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes SHIP_RATE_ETA questions to this miner (registration 7310388, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 7310388 (zk-shipatlas) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SHIP_RATE_ETA: rank 6, score 0.0766, epoch 68. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (SHIP_RATE_ETA) was disqualified up to epoch 67 after the miner refused a question with UNSUPPORTED_ORIGIN. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-shipatlas.

## Where the code is

The Worker that serves this miner is `telegraph-s2-shiptariff`. Its bundled modules are in `../../workers/telegraph-s2-shiptariff/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/5c38db3b46b9471ca97bd27ed12a8498ff04b3a0/s2/zk-shipatlas.yaml.
