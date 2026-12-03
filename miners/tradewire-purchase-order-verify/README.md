# TradeWire Purchase Order Verify

Registration `4493`, slug `tradewire-purchase-order-verify`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Verify a purchase order. Send the PO with its line items, quantities, unit prices, line totals, subtotal, tax, shipping and grand total. Serves PURCHASE_ORDER_VERIFY. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trade.margyn.workers.dev/po-verify?query=climate+change&text=The+quick+brown+fox+jumps+over+the+lazy+dog.+It+then+ran+across+the+field+and+rested+under+a+tree." 2. Expect HTTP 200 and JSON with fields amount, answered_from, as_of, attribution, checks_passed, disclaimer. 3. Through Telegraph the node routes PURCHASE_ORDER_VERIFY questions to this miner (registration 4493, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: question is the purchase order to verify, with its figures. A single document, not a batch.

## Evidence

Registration 4493 (tradewire-purchase-order-verify) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: PURCHASE_ORDER_VERIFY: rank 2, score 0.0977, epoch 105. The node counts 3 requests served by this miner. Checked on 2026-12-03: the access link returns HTTP 200 with JSON fields amount, answered_from, as_of, attribution, checks_passed, disclaimer. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/tradewire-purchase-order-verify.

## Where the code is

The Worker that serves this miner is `telegraph-trade`. Its bundled modules are in `../../workers/telegraph-trade/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/tradewire-purchase-order-verify.yaml.
