# TeleWire Datacenter Telemetry Verify

Registration `4457`, slug `telewire-datacenter-telemetry-verify`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Datacenter telemetry check, answered by a language model at request time over the data in the request. Serves DATACENTER_TELEMETRY_VERIFY. Mission fit: Autonomous Systems, Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-tele.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes DATACENTER_TELEMETRY_VERIFY questions to this miner (registration 4457, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: question is the telemetry readings and the expected range. Passing the whole question verbatim works too. A single passage, not a batch.

## Evidence

Registration 4457 (telewire-datacenter-telemetry-verify) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: DATACENTER_TELEMETRY_VERIFY: rank 1, score 0.3226, epoch 102. Checked on 2026-12-02: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/telewire-datacenter-telemetry-verify.

## Where the code is

The Worker that serves this miner is `telegraph-tele`. Its bundled modules are in `../../workers/telegraph-tele/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/telewire-datacenter-telemetry-verify.yaml.
