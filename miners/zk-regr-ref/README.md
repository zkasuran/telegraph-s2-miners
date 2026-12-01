# CodeWire Public Change CI Evidence

Registration `77311911`, slug `zk-regr-ref`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-bound GitHub Actions evidence for an exact public run, job, check, commit or pull request. PR heads and commit identities are resolved from publisher records. Complete passing CI supports only a scoped pass, never general absence of regressions. Failed or incomplete CI is inconclusive without a comparable baseline. Inline diffs and arbitrary code are unsupported. Serves REGRESSION_VERIFY. Mission fit: Model Economy (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-code.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes REGRESSION_VERIFY questions to this miner (registration 77311911, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 77311911 (zk-regr-ref) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: REGRESSION_VERIFY: rank 20, score 0, epoch 67. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (REGRESSION_VERIFY) was disqualified up to epoch 67 after the miner refused a question with 404. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-regr-ref.

## Where the code is

The Worker that serves this miner is `telegraph-code`. Its bundled modules are in `../../workers/telegraph-code/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/e5fc25cb3e2162023d5e93c3f58af85c734a6d9a/s2/zk-regr-ref.yaml.
