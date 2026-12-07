# Published loan and benchmark interest rates

Registration `5041`, slug `zk-loan-published`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Published interest rates in percent from their publishers: average interest rates on US Treasury securities (Fiscal Data), SOFR, the effective federal funds rate, prime, 15 and 30 year mortgage averages, auto, personal and credit card rates (Federal Reserve G.19), Treasury yields, the discount rate and the ECB and SONIA rates. Serves LOAN_INTEREST_RATE_QUOTE. Mission fit: Conflict Intelligence, Institutional Markets (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/loan?rate=30-year+fixed+mortgage+rate" 2. Expect HTTP 200 and JSON with fields as_of, attribution, cache_age_seconds, confidence, country_code, feed_excerpt. 3. Through Telegraph the node routes LOAN_INTEREST_RATE_QUOTE questions to this miner (registration 5041, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 5041 (zk-loan-published) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: LOAN_INTEREST_RATE_QUOTE: rank 2, score 0.4325, epoch 138. The node counts 6 requests served by this miner. Checked on 2026-12-07: the access link returns HTTP 200 with JSON fields as_of, attribution, cache_age_seconds, confidence, country_code, feed_excerpt. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-loan-published.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/zk-loan-published.yaml.
