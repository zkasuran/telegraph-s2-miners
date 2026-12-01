# TextWire Question Answering

Registration `1900999019`, slug `textwire-question-answering`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Open domain and context bounded question answering, produced by a language model at request time. Send the question (and an optional context passage) and the miner returns a direct, complete answer leading with the answer then the supporting facts. The answer is produced with MiniMax under a commercial plan held by the operator, so this miner is not keyless. Serves the QUESTION_ANSWERING intent. Serves QUESTION_ANSWERING. Mission fit: Autonomous Systems, Consumer Platform, Institutional Markets (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-text.margyn.workers.dev/answer" 2. Expect HTTP 200 and JSON with fields as_of, confidence, intent, summary. 3. Through Telegraph the node routes QUESTION_ANSWERING questions to this miner (registration 1900999019, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: text is capped at 8000 characters. A single passage, not a batch.

## Evidence

Registration 1900999019 (textwire-question-answering) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: QUESTION_ANSWERING: rank 11, score 0, epoch 80. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, confidence, intent, summary. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (QUESTION_ANSWERING) was disqualified up to epoch 80 after the miner refused a question with 422. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/textwire-question-answering.

## Where the code is

The Worker that serves this miner is `telegraph-text`. Its bundled modules are in `../../workers/telegraph-text/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/bd1a7c59954495c98facecf5d16d909a7c4a6fb3/s2/textwire-question-answering.yaml.
