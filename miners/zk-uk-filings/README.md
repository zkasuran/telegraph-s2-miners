# UK-enabled Regulatory Filing Window

Registration `88715`, slug `zk-uk-filings`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Verified Companies House document filings for UK-style legal names, period-filtered SEC filings for SEC names/tickers/CIKs or exact forms and Federal Register searches for ordinary concerns. Each answer identifies one source and date basis. Source failures and explicit SEC constraints never change source. UK counts exclude registrar annotations. Serves REGULATORY_FILING_MONITOR. Mission fit: Asset Management, Institutional Markets, Legal (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-filing.margyn.workers.dev/uk-filings?entity=Apple+Inc&period=2026-Q3" 2. Expect HTTP 200 and JSON with fields as_of, attribution, checked_at, cik, confidence, coverage_complete. 3. Through Telegraph the node routes REGULATORY_FILING_MONITOR questions to this miner (registration 88715, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 88715 (zk-uk-filings) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: REGULATORY_FILING_MONITOR: rank 5, score 0.1497, epoch 87. The node counts 5 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, checked_at, cik, confidence, coverage_complete. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-uk-filings.

## Where the code is

The Worker that serves this miner is `telegraph-s2-filing`. Its bundled modules are in `../../workers/telegraph-s2-filing/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/4c0d4161d978b2c8a2a8712513687f7510820726/s2/zk-uk-filings.yaml.
