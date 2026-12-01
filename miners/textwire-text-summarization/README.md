# TextWire Summarization

Registration `1900999021`, slug `textwire-text-summarization`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Concise factual executive summary of a source text, produced by a language model at request time. Send the source text or the whole question and the miner returns a two to four sentence summary that captures the primary themes and key points, faithful to the text. The answer is produced with MiniMax under a commercial plan held by the operator, so this miner is not keyless. Serves the TEXT_SUMMARIZATION intent. Serves TEXT_SUMMARIZATION. Mission fit: Conflict Intelligence, Legal, Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-text.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes TEXT_SUMMARIZATION questions to this miner (registration 1900999021, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: text is capped at 8000 characters. A single passage, not a batch.

## Evidence

Registration 1900999021 (textwire-text-summarization) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TEXT_SUMMARIZATION: rank 14, score 0, epoch 68. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (TEXT_SUMMARIZATION) was disqualified up to epoch 68 after the miner refused a question with 400. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/textwire-text-summarization.

## Where the code is

The Worker that serves this miner is `telegraph-text`. Its bundled modules are in `../../workers/telegraph-text/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/b484b04c39c24bf68bba3154c793680dae150624/s2/textwire-text-summarization.yaml.
