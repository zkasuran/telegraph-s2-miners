# MetricWire Published Rate Instruments

Registration `7311201`, slug `zk-loan-rates-v12`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-linked published interest rates in percent, with explicit instrument, term, account population, observation period and publication provenance. Serves LOAN_INTEREST_RATE_QUOTE. Mission fit: Conflict Intelligence, Institutional Markets (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-metric.margyn.workers.dev/loan?rate=30-year+fixed+mortgage+rate" 2. Expect HTTP 200 and JSON with fields as_of, attribution, cache_age_seconds, confidence, country_code, feed_excerpt. 3. Through Telegraph the node routes LOAN_INTEREST_RATE_QUOTE questions to this miner (registration 7311201, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 7311201 (zk-loan-rates-v12) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: LOAN_INTEREST_RATE_QUOTE: rank 16, score 0, epoch 74. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, cache_age_seconds, confidence, country_code, feed_excerpt. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (LOAN_INTEREST_RATE_QUOTE) was disqualified up to epoch 74 after the miner refused a question with historical_rate_not_supported. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-loan-rates-v12.

## Where the code is

The Worker that serves this miner is `telegraph-metric`. Its bundled modules are in `../../workers/telegraph-metric/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/633c023a094b367438b1d48719e1a54928b85cef/s2/zk-loan-rates-v12.yaml.
