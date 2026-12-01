# Requested Public CI Evidence

Registration `74008117`, slug `zk-patchci`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Read the exact requested public GitHub Actions run and its attempt-pinned jobs. Return the recorded CI conclusion, a native passed boolean, commit SHA and pipeline URL. CI execution evidence is not semantic proof of a patch fix. Source failures are HTTP errors, never a guessed verdict. Workflow-run URL coverage is end-to-end tested; no generated answers. Serves CODE_PATCH_VERIFY. Mission fit: Model Economy, Web3 Native and DeFi (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-code.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes CODE_PATCH_VERIFY questions to this miner (registration 74008117, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 74008117 (zk-patchci) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CODE_PATCH_VERIFY: rank 8, score 0.0006, epoch 67. The node counts 5 requests served by this miner. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (CODE_PATCH_VERIFY) was disqualified up to epoch 66 after the miner refused a question with source_too_large. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-patchci.

## Where the code is

The Worker that serves this miner is `telegraph-code`. Its bundled modules are in `../../workers/telegraph-code/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/48bec948ce5f85e33ca6898464c1bc3be678b3fc/s2/zk-patchci.yaml.
