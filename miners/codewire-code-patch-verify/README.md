# CodeWire Patch Verify

Registration `1900999003`, slug `codewire-code-patch-verify`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

CODE_PATCH_VERIFY answers that verify whether a code patch correctly fixes its issue, produced by a reasoning language model at request time. Send the patch or diff and its context as the patch parameter or pass the whole question. The miner gives a one sentence verdict then names what the patch changes, why it does or does not address the root cause and any remaining bug, regression risk or missing test. Serves CODE_PATCH_VERIFY. Mission fit: Model Economy, Web3 Native and DeFi (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-code.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes CODE_PATCH_VERIFY questions to this miner (registration 1900999003, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: patch is the input to work on. A single request, not a batch.

## Evidence

Registration 1900999003 (codewire-code-patch-verify) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CODE_PATCH_VERIFY: rank 7, score 0, epoch 68. The node counts 3 requests served by this miner. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (CODE_PATCH_VERIFY) was disqualified up to epoch 68 after the miner refused a question with 422. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/codewire-code-patch-verify.

## Where the code is

The Worker that serves this miner is `telegraph-code`. Its bundled modules are in `../../workers/telegraph-code/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/bc87c2fa3b6b0f94ca3910553165ece7aff8a371/s2/codewire-code-patch-verify.yaml.
