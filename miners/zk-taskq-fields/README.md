# Task Quality Field Preservation

Registration `71074`, slug `zk-taskq-fields`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Assesses a supplied result against its task through the existing MiniMax-backed worker. The separate task and result fields are passed together. This proposal requires the candidate worker and a verified commercial-use licence before registration. Serves TASK_EXECUTION_QUALITY. Mission fit: Autonomous Systems, Mining and Power, Model Economy (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-assist.margyn.workers.dev/task-quality?task=Summarize+the+report+in+one+sentence.&result=exit+code+0%2C+all+tests+passed" 2. Expect HTTP 200 and JSON with fields as_of, attribution, confidence, headline, intent, model. 3. Through Telegraph the node routes TASK_EXECUTION_QUALITY questions to this miner (registration 71074, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 71074 (zk-taskq-fields) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TASK_EXECUTION_QUALITY: rank 3, score 0.1794, epoch 87. The node counts 23 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 13 calls to it and 13 succeeded. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, confidence, headline, intent, model. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-taskq-fields.

## Where the code is

The Worker that serves this miner is `telegraph-assist`. Its bundled modules are in `../../workers/telegraph-assist/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/3236f2d2bd85707ef2304fe5250b5d22ea3c6bb7/s2/zk-taskq-fields.yaml.
