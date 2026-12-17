# FX rate from the Bank of Canada

Registration `6288`, slug `0-fxmix-boc`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Current exchange rate of one US dollar in EUR, CAD or SEK, read from the Bank of Canada Valet API (published CAD per USD, other currencies as a cross rate through CAD). Returns rate (units of the currency per one US dollar), the date of the rates and the source. One of several single-source rate miners of this wallet, each reading a different public source. A currency the source does not list gets a plain refusal. Serves FX_NOW_EUR, FX_NOW_CAD, FX_NOW_SEK. Mission fit: Stablecoin (closest fit, the intent is not in a mission list). Single-source miner: it reads exactly one public source, so that every source family has a miner on the intents the node scores against a reference value. Details in mix/README.md.

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-mix.vercel.app/api/fx/boc?currency=EUR" 2. Expect HTTP 200 and JSON with fields as_of, base, confidence, currency, intent, method. 3. Through Telegraph the node routes FX_NOW_EUR, FX_NOW_CAD, FX_NOW_SEK questions to this miner (registration 6288, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6288 (0-fxmix-boc) is active on the Telegraph devnode since 2026-12-01, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: FX_NOW_CAD: rank 20, score 0.82, epoch 208; FX_NOW_EUR: rank 21, score 0.79, epoch 208; FX_NOW_SEK: rank 24, score 0.79, epoch 208. The node counts 1 requests served by this miner. Checked on 2026-12-17: the access link returns HTTP 200 with JSON fields as_of, base, confidence, currency, intent, method. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/0-fxmix-boc.

## Where the code is

The Worker that serves this miner is `telegraph-mix`. Its bundled modules are in `../../workers/telegraph-mix/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/78ee92e5da5916199500085cb59ae3e0acc99958/mix/descriptors/0-fxmix-boc.yaml.
