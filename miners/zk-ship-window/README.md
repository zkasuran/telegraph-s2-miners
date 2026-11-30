# Source-Verified US Delivery Windows

Registration `70852`, slug `zk-ship-window`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Reports published FedEx Ground ranges and UPS Ground, 3 Day Select, 2nd Day Air, Next Day Air, Next Day Air Saver and Next Day Air Early upper bounds. Numeric business-day estimates come from licensed public sources, cross-checked with an independent publisher. These are standard service-level windows; lane-specific availability, pickup cutoffs and promised parcel dates are not verified. Serves DELIVERY_WINDOW_VERIFY. Mission fit: Consumer Automation, Consumer Platform (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-ship.margyn.workers.dev/delivery-window-verify?carrier=Chunghwa+Post&route=Boston%2C+MA%2C+USA+to+New+York%2C+NY%2C+USA" 2. Expect HTTP 200 and JSON with fields answer, carrier, confidence, intent, is_estimate, reason_code. 3. Through Telegraph the node routes DELIVERY_WINDOW_VERIFY questions to this miner (registration 70852, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 70852 (zk-ship-window) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: DELIVERY_WINDOW_VERIFY: rank 1, score 0.195, epoch 85. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, carrier, confidence, intent, is_estimate, reason_code. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-ship-window.

## Where the code is

The Worker that serves this miner is `telegraph-ship`. Its bundled modules are in `../../workers/telegraph-ship/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/379c978d717e3b9f1ce07781cd46670f4a433f02/s2/zk-ship-window.yaml.
