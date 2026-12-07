# VerifyWire FX Now (alias)

Registration `6280`, slug `0-verifywire-fx-now`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Live mid-market rate for a named currency pair, with no amount to convert. A fiat pair is the European Central Bank reference fixing read from Frankfurter, a daily mid with no bid-ask spread. A crypto pair against the dollar is the Kraken public order book, so the mid and the bid-ask spread are both live reads. Answers the FX_NOW intent. No API key, nothing cached that can go stale. Serves FX_NOW_CAD, FX_NOW_EUR, FX_NOW_SEK. Mission fit: Stablecoin (closest fit, the intent is not in a mission list). Tie-break alias of verifywire-fx-now: the same route and the same answers. The slug starts with 0- so that it sorts before its source when scores tie. Details in aliases/README.md. Known issue: The node lists FX_NOW_EUR as offline, FX_NOW_SEK as offline on 2026-12-07.

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes FX_NOW_CAD, FX_NOW_EUR, FX_NOW_SEK questions to this miner (registration 6280, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: base and quote are currency codes such as EUR, USD, GBP or a crypto symbol such as BTC or ETH. A pair like EUR/USD or a whole question is accepted too. Defaults to EUR/USD when unfilled. The node lists FX_NOW_EUR as offline, FX_NOW_SEK as offline on 2026-12-07.

## Evidence

Registration 6280 (0-verifywire-fx-now) is active on the Telegraph devnode since 2026-12-01, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: FX_NOW_EUR: rank 1, score 1, epoch 138; FX_NOW_SEK: rank 1, score 1, epoch 138; FX_NOW_CAD: rank 13, score 0.61, epoch 138. The node counts 13 requests served by this miner. Checked on 2026-12-07: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/0-verifywire-fx-now.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/f53e5fd6924eae533bf673620fc4f53d1c912c37/aliases/0-verifywire-fx-now.yaml.
