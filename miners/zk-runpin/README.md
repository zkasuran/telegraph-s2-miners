# Requested Attempt-Pinned CI Evidence

Registration `74008118`, slug `zk-runpin`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Read the exact requested public GitHub workflow run and attempt. Return its recorded conclusion, native passed boolean, full commit SHA and pipeline URL. Public CI execution records do not prove semantic patch correctness. Supports GitHub run URLs, including ?attempt=N and /attempts/N; missing evidence is an HTTP error. Serves CODE_PATCH_VERIFY. Mission fit: Model Economy, Web3 Native and DeFi (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-code.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes CODE_PATCH_VERIFY questions to this miner (registration 74008118, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: One complete public CI target per request, at most 20000 characters.

## Evidence

Registration 74008118 (zk-runpin) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CODE_PATCH_VERIFY: rank 26, score 0, epoch 67. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (CODE_PATCH_VERIFY) was disqualified up to epoch 67 after the miner refused a question with unsupported_patch. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-runpin.

## Where the code is

The Worker that serves this miner is `telegraph-code`. Its bundled modules are in `../../workers/telegraph-code/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/e1be0ef7f0b48b1ce35f8f57b0689f0193f6a1bc/s2/zk-runpin.yaml.
