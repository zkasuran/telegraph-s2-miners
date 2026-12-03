# TradeWire Commerce Purchase Verify

Registration `4489`, slug `tradewire-commerce-purchase-verify`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Verify whether a described purchase or receipt is internally consistent and plausible. Send the purchase, its line items, totals, tax, currency, date, merchant and payment method. The miner first checks the arithmetic it can (line items multiply out, subtotal plus tax equals the total), then returns a clear verdict (verified, discrepancy found, cannot verify or insufficient information) naming the decisive check. Serves COMMERCE_PURCHASE_VERIFY. Mission fit: Consumer Automation (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trade.margyn.workers.dev/purchase-verify?query=climate+change&text=The+quick+brown+fox+jumps+over+the+lazy+dog.+It+then+ran+across+the+field+and+rested+under+a+tree." 2. Expect HTTP 200 and JSON with fields amount, answered_from, as_of, attribution, currency, disclaimer. 3. Through Telegraph the node routes COMMERCE_PURCHASE_VERIFY questions to this miner (registration 4489, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: question is the purchase or receipt to verify, with its figures. A single document, not a batch.

## Evidence

Registration 4489 (tradewire-commerce-purchase-verify) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: COMMERCE_PURCHASE_VERIFY: rank 5, score 0.1073, epoch 105. The node counts 4 requests served by this miner. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields amount, answered_from, as_of, attribution, currency, disclaimer. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/tradewire-commerce-purchase-verify.

## Where the code is

The Worker that serves this miner is `telegraph-trade`. Its bundled modules are in `../../workers/telegraph-trade/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/tradewire-commerce-purchase-verify.yaml.
