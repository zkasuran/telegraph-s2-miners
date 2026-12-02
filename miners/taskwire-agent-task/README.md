# TaskWire Agent Task

Registration `4412`, slug `taskwire-agent-task`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

AGENT_TASK answers for autonomous AI agent queries, produced by a language model at request time. A query is either a question about how an agent behaves and decides (tool use, planning, multi-step autonomy) or itself a task for the agent to carry out. Send the question or the task and the miner returns a direct answer to a behavior question or the concrete end to end plan for a task, covering every aspect the query raises. Serves AGENT_TASK. Mission fit: Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-task.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes AGENT_TASK questions to this miner (registration 4412, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: task is the task to plan or the whole question. A single task, not a batch.

## Evidence

Registration 4412 (taskwire-agent-task) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: AGENT_TASK: rank 4, score 0.0965, epoch 103. The node counts 4 requests served by this miner. Checked on 2026-12-02: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/taskwire-agent-task.

## Where the code is

The Worker that serves this miner is `telegraph-task`. Its bundled modules are in `../../workers/telegraph-task/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-taskwire-miner/main/taskwire-agent-task.yaml.
