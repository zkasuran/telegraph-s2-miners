# Cross-Checked Domestic and International Delivery Windows

Registration `70853`, slug `zk-window-intl`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Reports published FedEx Ground and six UPS domestic service bounds, plus the UPS Worldwide Expedited international service range, from licensed public data independently cross-checked with carrier or publisher documentation. These are conditional standard service estimates, never lane availability verification, tracking results or promised parcel arrival dates. No model generates facts. Serves DELIVERY_WINDOW_VERIFY. Mission fit: Consumer Automation, Consumer Platform (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-ship.margyn.workers.dev/delivery-window-verify?carrier=Chunghwa+Post&route=Boston%2C+MA%2C+USA+to+New+York%2C+NY%2C+USA" 2. Expect HTTP 200 and JSON with fields answer, carrier, confidence, intent, is_estimate, reason_code. 3. Through Telegraph the node routes DELIVERY_WINDOW_VERIFY questions to this miner (registration 70853, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 70853 (zk-window-intl) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: DELIVERY_WINDOW_VERIFY: rank 2, score 0.195, epoch 85. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, carrier, confidence, intent, is_estimate, reason_code. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-window-intl.

## Where the code is

The Worker that serves this miner is `telegraph-ship`. Its bundled modules are in `../../workers/telegraph-ship/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/df74f25de9fd70c7d5e76f50937b69f89a02db69/s2/zk-window-intl.yaml.
