# AssistWire Task Execution Quality

Registration `4425`, slug `assistwire-task-execution-quality`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

TASK_EXECUTION_QUALITY answers for queries that supply an agent or job's output together with the task it was given, produced by a language model at request time. Send the task, the output and any rubric or required schema. The miner returns a quality assessment of whether the output did what was asked, meets each criterion, matches the schema, with an overall verdict and the reasons tied to the rubric. Serves TASK_EXECUTION_QUALITY. Mission fit: Autonomous Systems, Mining and Power, Model Economy (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-assist.margyn.workers.dev/task-quality?output=The+capital+of+France+is+Paris.&text=The+quick+brown+fox+jumps+over+the+lazy+dog.+It+then+ran+across+the+field+and+rested+under+a+tree." 2. Expect HTTP 200 and JSON with fields as_of, attribution, confidence, headline, intent, model. 3. Through Telegraph the node routes TASK_EXECUTION_QUALITY questions to this miner (registration 4425, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: text is the task, the output and the rubric. A single execution, not a batch.

## Evidence

Registration 4425 (assistwire-task-execution-quality) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TASK_EXECUTION_QUALITY: rank 4, score 0.7877, epoch 106. The node counts 76 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 14 calls to it and 14 succeeded. Checked on 2026-12-03: the access link returns HTTP 200 with JSON fields as_of, attribution, confidence, headline, intent, model. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/assistwire-task-execution-quality.

## Where the code is

The Worker that serves this miner is `telegraph-assist`. Its bundled modules are in `../../workers/telegraph-assist/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/assistwire-task-execution-quality.yaml.
