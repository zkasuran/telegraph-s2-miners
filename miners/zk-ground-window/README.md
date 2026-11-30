# Source-Verified FedEx Ground Window

Registration `70851`, slug `zk-ground-window`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Returns the published FedEx Ground service-level business-day range, with Wikipedia CC BY-SA attribution and a carrier-documentation cross-check. Covers contiguous-US routes and routes to or from Alaska and Hawaii. Explicit US state or verified city/state routes are supported. These are general service estimates, not shipment tracking, ZIP-pair quotes or verification of a promised arrival date. Serves DELIVERY_WINDOW_VERIFY. Mission fit: Consumer Automation, Consumer Platform (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-ship.margyn.workers.dev/delivery-window-verify?carrier=Chunghwa+Post&route=Boston%2C+MA%2C+USA+to+New+York%2C+NY%2C+USA" 2. Expect HTTP 200 and JSON with fields answer, carrier, confidence, intent, is_estimate, reason_code. 3. Through Telegraph the node routes DELIVERY_WINDOW_VERIFY questions to this miner (registration 70851, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 70851 (zk-ground-window) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: DELIVERY_WINDOW_VERIFY: rank 2, score 0.1838, epoch 87. The node counts 2 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, carrier, confidence, intent, is_estimate, reason_code. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-ground-window.

## Where the code is

The Worker that serves this miner is `telegraph-ship`. Its bundled modules are in `../../workers/telegraph-ship/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/3bdb17f5a72fc16b8bc9f7cf3876458bf79b7707/s2/zk-ground-window.yaml.
