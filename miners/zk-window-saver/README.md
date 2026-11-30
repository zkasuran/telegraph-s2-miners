# ZK Source-Checked Delivery Service Windows

Registration `70854`, slug `zk-window-saver`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-checked published service estimates with explicit limits, not parcel promises. Carrier/service and the entire route are copied without substitution. FedEx Ground, six domestic UPS services, UPS Worldwide Expedited and conditional UPS Worldwide Saver export targets are supported within audited scopes. Serves DELIVERY_WINDOW_VERIFY. Mission fit: Consumer Automation, Consumer Platform (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-ship.margyn.workers.dev/delivery-window-verify?carrier=Chunghwa+Post&route=Boston%2C+MA%2C+USA+to+New+York%2C+NY%2C+USA" 2. Expect HTTP 200 and JSON with fields answer, carrier, confidence, intent, is_estimate, reason_code. 3. Through Telegraph the node routes DELIVERY_WINDOW_VERIFY questions to this miner (registration 70854, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 70854 (zk-window-saver) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: DELIVERY_WINDOW_VERIFY: rank 3, score 0.195, epoch 85. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, carrier, confidence, intent, is_estimate, reason_code. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-window-saver.

## Where the code is

The Worker that serves this miner is `telegraph-ship`. Its bundled modules are in `../../workers/telegraph-ship/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/34b12a9ad1f521771559e494d80dbf5443b52d63/s2/zk-window-saver.yaml.
