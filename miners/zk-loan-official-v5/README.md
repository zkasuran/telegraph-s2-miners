# ZK Official Published Loan Benchmarks

Registration `720055`, slug `zk-loan-official-v5`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Reads the named published rate in annual percent with its source and actual observation date. Serves LOAN_INTEREST_RATE_QUOTE. Mission fit: Conflict Intelligence, Institutional Markets (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-metric.margyn.workers.dev/loan?rate=30-year+fixed+mortgage+rate" 2. Expect HTTP 200 and JSON with fields as_of, attribution, cache_age_seconds, confidence, country_code, feed_excerpt. 3. Through Telegraph the node routes LOAN_INTEREST_RATE_QUOTE questions to this miner (registration 720055, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 720055 (zk-loan-official-v5) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: LOAN_INTEREST_RATE_QUOTE: rank 1, score 0.2171, epoch 87. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, cache_age_seconds, confidence, country_code, feed_excerpt. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-loan-official-v5.

## Where the code is

The Worker that serves this miner is `telegraph-metric`. Its bundled modules are in `../../workers/telegraph-metric/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/764f69ec9535418b646383bae58172c4fade328e/s2/zk-loan-official-v5.yaml.
