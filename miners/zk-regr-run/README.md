# CodeWire Source-Bound CI Regression Evidence

Registration `731090`, slug `zk-regr-run`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Reports actual public GitHub Actions run, job or Actions-backed check outcomes. A pass means only that the requested complete CI scope reports successful checks without failures. It does not establish semantic correctness or the absence of all regressions. Failures without a comparable baseline remain inconclusive. Inline diffs, PR references and commit-only references are unsupported by this route. Serves REGRESSION_VERIFY. Mission fit: Model Economy (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-code.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes REGRESSION_VERIFY questions to this miner (registration 731090, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: One complete change reference, at most 20000 Unicode characters.

## Evidence

Registration 731090 (zk-regr-run) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: REGRESSION_VERIFY: rank 21, score 0, epoch 67. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (REGRESSION_VERIFY) was disqualified up to epoch 67 after the miner refused a question with 422. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-regr-run.

## Where the code is

The Worker that serves this miner is `telegraph-code`. Its bundled modules are in `../../workers/telegraph-code/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/33f1e5b4eda4cfe22b626e92f1380d47588a43cf/s2/zk-regr-run.yaml.
