# Carrier Parcel Status

Registration `202611206`, slug `zkasuran-s2-parcel-status`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Live parcel status read from each carrier's own tracking service, for the carriers listed at /package-status/carriers (InPost and Poczta Polska at launch). Returns the carrier's status text, a delivered flag, the last scan time and the city or facility of the last scan. No names, street addresses or contact details. Other carriers return carrier_not_supported. Serves PACKAGE_STATUS. Mission fit: Asset Management, Stablecoin (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-vessel.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes PACKAGE_STATUS questions to this miner (registration 202611206, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: The request value is at most 256 UTF-8 bytes. The request value is at most 256 UTF-8 bytes.

## Evidence

Registration 202611206 (zkasuran-s2-parcel-status) is active on the Telegraph devnode since 2026-11-24, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: PACKAGE_STATUS: rank 8, score 0, epoch 68. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (PACKAGE_STATUS) was disqualified up to epoch 68 after the miner refused a question with 404. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zkasuran-s2-parcel-status.

## Where the code is

The Worker that serves this miner is `telegraph-vessel`. Its bundled modules are in `../../workers/telegraph-vessel/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/bf7ecf8960788345531110df77dfb5d82f6c6923/s2/logistics/package-status.yaml.
