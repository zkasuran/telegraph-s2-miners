# MetricWire Loan Interest Rate Quote

Registration `1900999011`, slug `metricwire-loan-interest-rate-quote`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

A country's bank lending interest rate, the national benchmark a loan is priced against, read live from World Bank Open Data (CC BY 4.0). The deposit rate, the real interest rate and the lending-deposit spread travel alongside it. The answer states plainly that this is the national rate, not a quote for an individual loan, because no keyless commercial-clean source of a personalised retail quote exists. Serves LOAN_INTEREST_RATE_QUOTE. Mission fit: Conflict Intelligence, Institutional Markets (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-metric.margyn.workers.dev/loan" 2. Expect HTTP 200 and JSON with fields as_of, attribution, cache_age_seconds, confidence, content_note, country. 3. Through Telegraph the node routes LOAN_INTEREST_RATE_QUOTE questions to this miner (registration 1900999011, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: country is a name or ISO code such as US, India or BR. A whole question is accepted too. Defaults to the United States. The figure is a national benchmark lending rate, not a personalised loan quote.

## Evidence

Registration 1900999011 (metricwire-loan-interest-rate-quote) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: LOAN_INTEREST_RATE_QUOTE: rank 12, score 0.0909, epoch 87. The node counts 1 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, cache_age_seconds, confidence, content_note, country. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/metricwire-loan-interest-rate-quote.

## Where the code is

The Worker that serves this miner is `telegraph-metric`. Its bundled modules are in `../../workers/telegraph-metric/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/fe34485422ee89f7981656ef6a23dd4f1b5a1c50/s2/metricwire-loan-interest-rate-quote.yaml.
