# ZK Exact Invoice Reconciliation

Registration `5214`, slug `zk-invoice-exact`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Compare supplied invoice and ledger amounts using exact base-10 arithmetic, available identifiers and explicit structured line/tax equations. Accepts labelled amounts, accounting exports and bounded UBL monetary components. Private references alone and unsupported or incomplete financial detail return insufficient information. Does not authenticate original invoices or payments. Serves INVOICE_LEDGER_RECONCILE. Mission fit: Stablecoin (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trade.margyn.workers.dev/invoice-reconcile?invoice=Invoice+1001+total+250.00+USD&ledger=Ledger+entry+1001+amount+250.00+USD" 2. Expect HTTP 200 and JSON with fields answered_from, as_of, attribution, checks_passed, comparison_rule, confidence. 3. Through Telegraph the node routes INVOICE_LEDGER_RECONCILE questions to this miner (registration 5214, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 5214 (zk-invoice-exact) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: INVOICE_LEDGER_RECONCILE: rank 10, score 0.0015, epoch 141. The node counts 1 requests served by this miner. Checked on 2026-12-08: the access link returns HTTP 200 with JSON fields answered_from, as_of, attribution, checks_passed, comparison_rule, confidence. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-invoice-exact.

## Where the code is

The Worker that serves this miner is `telegraph-trade`. Its bundled modules are in `../../workers/telegraph-trade/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/082109f51e6f538dd23f1db9e9ab87463f5a8156/s2/zk-invoice-exact.yaml.
