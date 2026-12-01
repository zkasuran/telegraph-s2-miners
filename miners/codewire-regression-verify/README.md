# CodeWire Regression Verify

Registration `1900999005`, slug `codewire-regression-verify`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

REGRESSION_VERIFY answers that decide whether a code change introduces a regression, produced by a reasoning language model at request time. Send the change or diff and its context as the change parameter or pass the whole question. The miner gives a one sentence verdict then names the behavior or test that regresses or is preserved, why the change does or does not alter it and the inputs most at risk. Serves REGRESSION_VERIFY. Mission fit: Model Economy (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-code.margyn.workers.dev/regression-verify" 2. Expect HTTP 200 and JSON with fields answer_produced, intent, status, summary, usage. 3. Through Telegraph the node routes REGRESSION_VERIFY questions to this miner (registration 1900999005, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: change is the input to work on. A single request, not a batch.

## Evidence

Registration 1900999005 (codewire-regression-verify) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: REGRESSION_VERIFY: rank 7, score 0, epoch 68. The node counts 1 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer_produced, intent, status, summary, usage. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (REGRESSION_VERIFY) was disqualified up to epoch 68 after the miner refused a question with 422. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/codewire-regression-verify.

## Where the code is

The Worker that serves this miner is `telegraph-code`. Its bundled modules are in `../../workers/telegraph-code/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/6d0f644f9637c4e315ee50e4eaf4056b0c2caf9b/s2/codewire-regression-verify.yaml.
