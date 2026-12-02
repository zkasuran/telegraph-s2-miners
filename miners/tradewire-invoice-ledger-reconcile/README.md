# TradeWire Invoice Ledger Reconcile

Registration `4491`, slug `tradewire-invoice-ledger-reconcile`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Reconcile an invoice against a purchase order, a ledger entry or a payment record. Send the invoice total with the purchase order or ledger amount and any line items. The miner computes the variance and checks the totals, then returns a clear verdict (reconciled, discrepancy found, cannot reconcile or insufficient information) naming any mismatch in amount, quantity, line items or reference. Serves INVOICE_LEDGER_RECONCILE. Mission fit: Stablecoin (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trade.margyn.workers.dev/invoice-reconcile?query=climate+change&text=The+quick+brown+fox+jumps+over+the+lazy+dog.+It+then+ran+across+the+field+and+rested+under+a+tree." 2. Expect HTTP 200 and JSON with fields answered_from, as_of, attribution, checks_passed, confidence, discrepancies. 3. Through Telegraph the node routes INVOICE_LEDGER_RECONCILE questions to this miner (registration 4491, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: question is the invoice and the purchase order or ledger to reconcile it against. A single pair, not a batch.

## Evidence

Registration 4491 (tradewire-invoice-ledger-reconcile) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: INVOICE_LEDGER_RECONCILE: rank 7, score 0.3244, epoch 102. The node counts 24 requests served by this miner. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields answered_from, as_of, attribution, checks_passed, confidence, discrepancies. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/tradewire-invoice-ledger-reconcile.

## Where the code is

The Worker that serves this miner is `telegraph-trade`. Its bundled modules are in `../../workers/telegraph-trade/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/tradewire-invoice-ledger-reconcile.yaml.
