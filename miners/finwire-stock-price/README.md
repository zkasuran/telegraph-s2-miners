# FinWire Stock Price

Registration `5409`, slug `finwire-stock-price`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Latest quote for a listed stock, read live at request time. Answers the STOCK_PRICE intent in one natural sentence with the price and the day change. Stooq's CSV quote is the primary source, with the Yahoo chart endpoint as a fallback that adds the previous close, the day range and the company name. Give it a ticker such as AAPL. Defaults to AAPL when unfilled. No API key, nothing cached that can go stale. Serves STOCK_PRICE_US_EQUITY. Mission fit: Asset Management (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-fin.margyn.workers.dev/stock?symbol=BTC" 2. Expect HTTP 200 and JSON with fields as_of, attribution, blocker, confidence, covered_symbols, intent. 3. Through Telegraph the node routes STOCK_PRICE_US_EQUITY questions to this miner (registration 5409, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: symbol is a ticker such as AAPL, MSFT, TSLA. A whole question or a company name is accepted too. Defaults to AAPL when unfilled.

## Evidence

Registration 5409 (finwire-stock-price) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: STOCK_PRICE_US_EQUITY: rank 7, score 0.717, epoch 67. The node counts 30 requests served by this miner. Checked on 2026-12-04: the access link returns HTTP 200 with JSON fields as_of, attribution, blocker, confidence, covered_symbols, intent. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/finwire-stock-price.

## Where the code is

The Worker that serves this miner is `telegraph-fin`. Its bundled modules are in `../../workers/telegraph-fin/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://gateway.pinata.cloud/ipfs/QmeRGkSbHMmrBfbUtHdgGF8aBvGhps1CSTiUFEQGLa4cbo.
