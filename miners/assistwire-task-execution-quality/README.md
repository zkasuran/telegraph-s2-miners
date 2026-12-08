# Task result quality check

Registration `4425`, slug `assistwire-task-execution-quality`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Checks a result against its task fact by fact, using the text in the task and reference text. It grades the result satisfies, partially_satisfies or fails with a 0 to 10 score. Serves TASK_EXECUTION_QUALITY. Mission fit: Autonomous Systems, Mining and Power, Model Economy (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/task-quality?output=The+capital+of+France+is+Paris.&text=The+quick+brown+fox+jumps+over+the+lazy+dog.+It+then+ran+across+the+field+and+rested+under+a+tree." 2. Expect HTTP 200 and JSON with fields as_of, attribution, confidence, headline, intent, model. 3. Through Telegraph the node routes TASK_EXECUTION_QUALITY questions to this miner (registration 4425, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 4425 (assistwire-task-execution-quality) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TASK_EXECUTION_QUALITY: rank 3, score 0.6757, epoch 138. The node counts 104 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 14 calls to it and 14 succeeded. Checked on 2026-12-08: the access link returns HTTP 200 with JSON fields as_of, attribution, confidence, headline, intent, model. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/assistwire-task-execution-quality.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/assistwire-task-execution-quality.yaml.
