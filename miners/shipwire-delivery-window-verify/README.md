# ShipWire Delivery Window Verify

Registration `4452`, slug `shipwire-delivery-window-verify`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Delivery-window check for a described order, answered by a language model at request time. Send the promised or claimed window and the facts around it such as the dispatch time, the service level, the destination and any disruption and the miner returns a clear verdict (consistent, inconsistent, at risk or insufficient information) with the reason and the window the facts actually support. Serves DELIVERY_WINDOW_VERIFY. Mission fit: Consumer Automation, Consumer Platform (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-ship.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes DELIVERY_WINDOW_VERIFY questions to this miner (registration 4452, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: question is the promised window and the facts around it. Passing the whole question verbatim works too. A single passage, not a batch.

## Evidence

Registration 4452 (shipwire-delivery-window-verify) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: DELIVERY_WINDOW_VERIFY: rank 5, score 0.2521, epoch 105. The node counts 2 requests served by this miner. Checked on 2026-12-03: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/shipwire-delivery-window-verify.

## Where the code is

The Worker that serves this miner is `telegraph-ship`. Its bundled modules are in `../../workers/telegraph-ship/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/shipwire-delivery-window-verify.yaml.
