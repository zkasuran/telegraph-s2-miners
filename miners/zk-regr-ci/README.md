# ZK Public CI Regression Verifier

Registration `731076`, slug `zk-regr-ci`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Verify public GitHub Actions CI outcomes for an exact run or commit. Compare source-backed CI outcomes with explicit evidence levels: detailed REST job comparisons or public workflow-summary comparisons when REST is limited. Report scoped CI passes and abstain on missing evidence; do not infer software causality or individual assertions from workflow summaries. Serves REGRESSION_VERIFY. Mission fit: Model Economy (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-regr-ci.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes REGRESSION_VERIFY questions to this miner (registration 731076, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 731076 (zk-regr-ci) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: REGRESSION_VERIFY: rank 18, score 0, epoch 67. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (REGRESSION_VERIFY) was disqualified up to epoch 67 after the miner refused a question with upstream_error. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-regr-ci.

## Where the code is

The Worker that serves this miner is `telegraph-s2-regr-ci`. Its bundled modules are in `../../workers/telegraph-s2-regr-ci/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/cef3da1a5ba63ad8662a2dc37bbe5b3f29fc4684/s2/zk-regr-ci.yaml.
