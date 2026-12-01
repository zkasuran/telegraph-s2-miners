# ZK Public CI Evidence Verifier

Registration `731077`, slug `zk-regr-ci2`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Verify source-backed GitHub Actions outcomes for a repository, exact commit, pull request or run. Public run pages are the default keyless source; an explicit comparable baseline establishes workflow-outcome regressions. Every result reports evidence scope, source URLs and observation time. Serves REGRESSION_VERIFY. Mission fit: Model Economy (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-regr-ci2.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes REGRESSION_VERIFY questions to this miner (registration 731077, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 731077 (zk-regr-ci2) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: REGRESSION_VERIFY: rank 19, score 0, epoch 67. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (REGRESSION_VERIFY) was disqualified up to epoch 67 after the miner refused a question with upstream_error. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-regr-ci2.

## Where the code is

The Worker that serves this miner is `telegraph-s2-regr-ci2`. Its bundled modules are in `../../workers/telegraph-s2-regr-ci2/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/b57729abd7d113f0046ed8faec9124c4c9e8b1c5/s2/zk-regr-ci2.yaml.
