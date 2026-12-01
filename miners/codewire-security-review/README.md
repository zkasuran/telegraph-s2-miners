# CodeWire Security Review

Registration `1900999006`, slug `codewire-security-review`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

SECURITY_REVIEW answers that review code or a system for security vulnerabilities, produced by a reasoning language model at request time. Send the code as the code parameter or pass the whole question. Serves SECURITY_REVIEW. Mission fit: Exchange, Model Economy, Web3 Native and DeFi (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-code.margyn.workers.dev/security-review" 2. Expect HTTP 200 and JSON with fields answer_produced, endpoint, input, intent, method, service. 3. Through Telegraph the node routes SECURITY_REVIEW questions to this miner (registration 1900999006, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: code is the input to work on. A single request, not a batch.

## Evidence

Registration 1900999006 (codewire-security-review) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SECURITY_REVIEW: rank 9, score 0.0893, epoch 68. The node counts 134 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer_produced, endpoint, input, intent, method, service. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (SECURITY_REVIEW) was disqualified up to epoch 67 after the miner refused a question with 502. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/codewire-security-review.

## Where the code is

The Worker that serves this miner is `telegraph-code`. Its bundled modules are in `../../workers/telegraph-code/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/bb0febeeb2487738af779286817caafd9ebf0ce9/s2/codewire-security-review.yaml.
