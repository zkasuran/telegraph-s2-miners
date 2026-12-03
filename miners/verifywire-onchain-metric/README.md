# VerifyWire Onchain Metric Verify

Registration `4435`, slug `verifywire-onchain-metric`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

A specific value read from a blockchain node at a stated block height or latest, which is what marks this intent apart from a plain lookup. Serves a raw contract view call, a storage slot, a token balance held by an address, plus a transaction's gas used with its first Transfer log amount, each anchored to the block it was read at. Read over public RPC on Ethereum, Base, Arbitrum, Optimism and Polygon. Serves ONCHAIN_METRIC_VERIFY. Mission fit: Asset Management, Exchange, Stablecoin (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes ONCHAIN_METRIC_VERIFY questions to this miner (registration 4435, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: name a metric by its parameters. A view call needs to and data, a storage read needs address and slot, a token balance needs token and holder, a transaction metric needs hash. block is a height or latest and defaults to latest. chain defaults to ethereum.

## Evidence

Registration 4435 (verifywire-onchain-metric) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: ONCHAIN_METRIC_VERIFY: rank 14, score 0.0483, epoch 105. The node counts 11 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 1 calls to it and 0 succeeded. Checked on 2026-12-03: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/verifywire-onchain-metric.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/verifywire-onchain-metric.yaml.
