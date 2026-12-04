# ShipWire General Shipment Delay Evidence

Registration `5274`, slug `zk-ship-risk-general`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

SHIPMENT_DELAY_RISK_GENERAL routing configuration for the existing ShipWire worker. Verified public port calls and supported carrier advisories return source evidence and its limits. Vessel arrival times do not establish a shipment delivery commitment, a calibrated delay probability or a risk grade. Serves SHIPMENT_DELAY_RISK. Mission fit: Resources and Agriculture (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-ship.margyn.workers.dev/shipment-delay-risk?shipment=Parcel+2+kg+from+Taipei+to+Kaohsiung" 2. Expect HTTP 200 and JSON with fields as_of, attribution, intent, model, source, summary. 3. Through Telegraph the node routes SHIPMENT_DELAY_RISK questions to this miner (registration 5274, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 5274 (zk-ship-risk-general) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SHIPMENT_DELAY_RISK: rank 6, score 0.1158, epoch 117. The node counts 1 requests served by this miner. Checked on 2026-12-04: the access link returns HTTP 200 with JSON fields as_of, attribution, intent, model, source, summary. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-ship-risk-general.

## Where the code is

The Worker that serves this miner is `telegraph-ship`. Its bundled modules are in `../../workers/telegraph-ship/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/bff0a22369c58b949e0d830210e73d9bc737cc10/s2/zk-ship-risk-general.yaml.
