# FinWire Currency Exchange (alias)

Registration `6279`, slug `0-finwire-currency-exchange`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Fiat exchange rate between two currencies, read live at request time from the open.er-api.com rates feed. Answers the CURRENCY_EXCHANGE intent: the rate, its inverse and an optional amount conversion, in one natural sentence. Give it a pair such as USD-EUR or a base and a quote. Defaults to USD to EUR when unfilled. No API key, nothing cached that can go stale. Serves CURRENCY_EXCHANGE_CONVERT. Mission fit: Stablecoin (closest fit, the intent is not in a mission list). Tie-break alias of finwire-currency-exchange: the same route and the same answers. The slug starts with 0- so that it sorts before its source when scores tie. Details in aliases/README.md.

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-fin.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes CURRENCY_EXCHANGE_CONVERT questions to this miner (registration 6279, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: from and to are ISO 4217 codes such as USD, EUR, GBP, JPY. A pair like USD-EUR, a whole question or an amount is accepted too. Defaults to USD to EUR when unfilled.

## Evidence

Registration 6279 (0-finwire-currency-exchange) is active on the Telegraph devnode since 2026-12-01, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CURRENCY_EXCHANGE_CONVERT: rank 2, score 0.646666, epoch 208. The node counts 26 requests served by this miner. Checked on 2026-12-17: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/0-finwire-currency-exchange.

## Where the code is

The Worker that serves this miner is `telegraph-fin`. Its bundled modules are in `../../workers/telegraph-fin/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/f53e5fd6924eae533bf673620fc4f53d1c912c37/aliases/0-finwire-currency-exchange.yaml.
