# Code generation from a task description

Registration `6336`, slug `0-zk-code-llm`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Writes a working function for the task in the question. It uses the name and signature the task gives and keeps to the example asserts it states. Python 3.11 by default. Serves CODE_GENERATION. Mission fit: Autonomous Systems, Model Economy, Personal Agent (listed intent). Single-source miner: it reads exactly one public source, so that every source family has a miner on the intents the node scores against a reference value. Details in mix/README.md.

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/code?prompt=Write+one+short+sentence+about+rain.&query=climate+change" 2. Expect HTTP 200 and JSON with fields answer, as_of, confidence, found, reason, reason_code. 3. Through Telegraph the node routes CODE_GENERATION questions to this miner (registration 6336, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6336 (0-zk-code-llm) is active on the Telegraph devnode since 2026-12-05, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CODE_GENERATION: rank 2, score 0.9849, epoch 142. Checked on 2026-12-08: the access link returns HTTP 200 with JSON fields answer, as_of, confidence, found, reason, reason_code. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/0-zk-code-llm.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/f7c3770f9df7b15838776a3633519e9513eb8b40/answers/descriptors/0-zk-code-llm.yaml.
