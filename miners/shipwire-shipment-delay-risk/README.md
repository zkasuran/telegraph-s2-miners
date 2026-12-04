# ShipWire Shipment Delay Risk

Registration `4453`, slug `shipwire-shipment-delay-risk`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Delay-risk assessment for a described shipment, answered by a language model at request time. Send the lane, the carrier, the promised window and any conditions such as weather, port congestion or a customs hold and the miner returns a clear verdict (low risk, elevated risk, high risk or insufficient information) with one or two sentences naming the factors that drive it. Serves SHIPMENT_DELAY_RISK. Mission fit: Resources and Agriculture (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-ship.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes SHIPMENT_DELAY_RISK questions to this miner (registration 4453, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: question is the shipment and the conditions to assess. Passing the whole question verbatim works too. A single passage, not a batch.

## Evidence

Registration 4453 (shipwire-shipment-delay-risk) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SHIPMENT_DELAY_RISK: rank 3, score 0.8991, epoch 117. The node counts 1 requests served by this miner. Checked on 2026-12-04: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/shipwire-shipment-delay-risk.

## Where the code is

The Worker that serves this miner is `telegraph-ship`. Its bundled modules are in `../../workers/telegraph-ship/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/shipwire-shipment-delay-risk.yaml.
