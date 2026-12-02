# TaskWire Task Completion

Registration `4413`, slug `taskwire-task-completion`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

TASK_COMPLETION answers for multi-step task queries, produced by a language model at request time. A query is either a question about what makes an agent effective at completing multi-step tasks or itself a concrete task to complete end to end. Serves TASK_COMPLETION. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-task.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes TASK_COMPLETION questions to this miner (registration 4413, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: task is the task to complete or the whole question. A single task, not a batch.

## Evidence

Registration 4413 (taskwire-task-completion) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TASK_COMPLETION: rank 2, score 0.1664, epoch 104. Checked on 2026-12-02: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/taskwire-task-completion.

## Where the code is

The Worker that serves this miner is `telegraph-task`. Its bundled modules are in `../../workers/telegraph-task/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-taskwire-miner/main/taskwire-task-completion.yaml.
