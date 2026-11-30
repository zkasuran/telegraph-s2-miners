# CodeWire Code Review

Registration `1900999004`, slug `codewire-code-review`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

CODE_REVIEW answers that review code and report its issues, produced by a language model at request time. Send the code as the code parameter or pass the whole question. The miner states whether the code is correct then names each bug, security flaw, performance problem and style issue by its technical term with the concrete fix, covering correctness, security, performance and clarity. Serves CODE_REVIEW. Mission fit: Exchange, Model Economy (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-code.margyn.workers.dev/code-review" 2. Expect HTTP 200 and JSON with fields answer_produced, endpoint, input, intent, method, service. 3. Through Telegraph the node routes CODE_REVIEW questions to this miner (registration 1900999004, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: code is the input to work on. A single request, not a batch.

## Evidence

Registration 1900999004 (codewire-code-review) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CODE_REVIEW: rank 4, score 0.1878, epoch 87. The node counts 22 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer_produced, endpoint, input, intent, method, service. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/codewire-code-review.

## Where the code is

The Worker that serves this miner is `telegraph-code`. Its bundled modules are in `../../workers/telegraph-code/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/0e3802547e011e85a085b6202aff732e8c708e9a/s2/codewire-code-review.yaml.
