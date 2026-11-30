# CodeWire Code Generation

Registration `1900999002`, slug `codewire-code-generation`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

CODE_GENERATION answers that write working code for a request, produced by a language model at request time. Send the request as the spec parameter or pass the whole question. The miner returns one sentence saying what the code does then the complete code in a single fenced block, implementing every requirement the request names. Serves CODE_GENERATION. Mission fit: Autonomous Systems, Model Economy, Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-code.margyn.workers.dev/code-gen" 2. Expect HTTP 200 and JSON with fields as_of, confidence, summary. 3. Through Telegraph the node routes CODE_GENERATION questions to this miner (registration 1900999002, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: spec is the input to work on. A single request, not a batch.

## Evidence

Registration 1900999002 (codewire-code-generation) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CODE_GENERATION: rank 6, score 0.1162, epoch 87. The node counts 6 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, confidence, summary. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/codewire-code-generation.

## Where the code is

The Worker that serves this miner is `telegraph-code`. Its bundled modules are in `../../workers/telegraph-code/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/ba2d13b8445fdf19837ba40e44a485a4b2ec57f9/s2/codewire-code-generation.yaml.
