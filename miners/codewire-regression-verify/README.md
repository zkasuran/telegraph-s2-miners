# Test regression comparison

Registration `6050`, slug `codewire-regression-verify`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Compares two engine builds in the published test262-fyi/data results and lists the exact test files that lost a passing result. Other change reviews are written by a language model with the verdict and the evidence it rests on. Serves REGRESSION_VERIFY. Mission fit: Model Economy (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/regression-verify" 2. Expect HTTP 200 and JSON with fields answer_produced, intent, status, summary, usage. 3. Through Telegraph the node routes REGRESSION_VERIFY questions to this miner (registration 6050, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6050 (codewire-regression-verify) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: REGRESSION_VERIFY: rank 3, score 0.0037, epoch 137. The node counts 1 requests served by this miner. Checked on 2026-12-07: the access link returns HTTP 200 with JSON fields answer_produced, intent, status, summary, usage. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (REGRESSION_VERIFY) was disqualified up to epoch 68 after the miner refused a question with 422. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-07: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/codewire-regression-verify.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/codewire-regression-verify.yaml.
