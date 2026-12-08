# TeleWire Cloud Resource Usage

Registration `4456`, slug `telewire-cloud-resource-usage`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Cloud resource usage figure, computed by a language model at request time over the data in the request. Cloud usage is account-private, so the readings are supplied in the question (utilisation, cost, request counts, instance counts, storage or network) and the miner returns the single figure asked for, stated at full precision and rounded, with one sentence of context against any stated capacity or budget. Serves CLOUD_RESOURCE_USAGE. Mission fit: Mining and Power, Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-tele.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes CLOUD_RESOURCE_USAGE questions to this miner (registration 4456, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: question is the usage data and the figure to report. Passing the whole question verbatim works too. A single passage, not a batch.

## Evidence

Registration 4456 (telewire-cloud-resource-usage) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CLOUD_RESOURCE_USAGE: rank 10, score 0.0015, epoch 142. The node counts 1 requests served by this miner. Checked on 2026-12-08: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/telewire-cloud-resource-usage.

## Where the code is

The Worker that serves this miner is `telegraph-tele`. Its bundled modules are in `../../workers/telegraph-tele/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/telewire-cloud-resource-usage.yaml.
