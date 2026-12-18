# Question answering from Wikipedia

Registration `6369`, slug `wikipedia-question-answering`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Answers factual questions from the introductions of the matching English Wikipedia articles and established knowledge. The first sentence gives the answer and the next ones name the source. Serves QUESTION_ANSWERING. Mission fit: Autonomous Systems, Consumer Platform, Institutional Markets (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers-p2.vercel.app/qa-wiki?prompt=Write+one+short+sentence+about+rain.&query=climate+change" 2. Expect HTTP 200 and JSON with fields ai_generated, answer, as_of, brief, confidence, found. 3. Through Telegraph the node routes QUESTION_ANSWERING questions to this miner (registration 6369, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6369 (wikipedia-question-answering) is active on the Telegraph devnode since 2026-12-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: QUESTION_ANSWERING: rank 2, score 0.9939, epoch 214. The node counts 1 requests served by this miner. Checked on 2026-12-18: the access link returns HTTP 200 with JSON fields ai_generated, answer, as_of, brief, confidence, found. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/wikipedia-question-answering.

## Where the code is

The Worker that serves this miner is `telegraph-answers-p2`. Its bundled modules are in `../../workers/telegraph-answers-p2/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://telegraph-answers-p2.vercel.app/d/wikipedia-question-answering.yaml.
