# CodeWire Code Review Request Contract

Registration `7310045`, slug `zk-codereview`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

CodeWire's existing MiniMax-powered review service with an explicit GET request contract. Supply inline source code in the code query parameter. This service returns review prose in summary; it does not emit canonical verdict or findings fields, does not fetch links and has no independently validated general-review truth source. The model is accessed using the operator's commercial plan. Serves CODE_REVIEW. Mission fit: Exchange, Model Economy (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-code.margyn.workers.dev/code-review?code=def+add%28a%2C+b%29%3A%0A++++return+a+%2B+b%0A" 2. Expect HTTP 200 and JSON with fields as_of, attribution, confidence, headline, intent, model. 3. Through Telegraph the node routes CODE_REVIEW questions to this miner (registration 7310045, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: code is the input to work on. A single request, not a batch.

## Evidence

Registration 7310045 (zk-codereview) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CODE_REVIEW: rank 6, score 0.176, epoch 87. The node counts 367 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, confidence, headline, intent, model. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-codereview.

## Where the code is

The Worker that serves this miner is `telegraph-code`. Its bundled modules are in `../../workers/telegraph-code/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/549b17b7ed95bcd13d150637104bfb8b1b293022/s2/zk-codereview.yaml.
