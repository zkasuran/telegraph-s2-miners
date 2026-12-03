# VerifyWire FX Now

Registration `4433`, slug `verifywire-fx-now`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Live mid-market rate for a named currency pair, with no amount to convert. A fiat pair is the European Central Bank reference fixing read from Frankfurter, a daily mid with no bid-ask spread. A crypto pair against the dollar is the Kraken public order book, so the mid and the bid-ask spread are both live reads. Answers the FX_NOW intent. No API key, nothing cached that can go stale. Serves FX_NOW_CAD, FX_NOW_EUR, FX_NOW_SEK. Mission fit: Stablecoin (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes FX_NOW_CAD, FX_NOW_EUR, FX_NOW_SEK questions to this miner (registration 4433, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: base and quote are currency codes such as EUR, USD, GBP or a crypto symbol such as BTC or ETH. A pair like EUR/USD or a whole question is accepted too. Defaults to EUR/USD when unfilled.

## Evidence

Registration 4433 (verifywire-fx-now) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: FX_NOW_CAD: rank 10, score 0.96, epoch 105; FX_NOW_EUR: rank 11, score 0.99, epoch 105; FX_NOW_SEK: rank 15, score 0.93, epoch 105. The node counts 33 requests served by this miner. Checked on 2026-12-03: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/verifywire-fx-now.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/verifywire-fx-now.yaml.
