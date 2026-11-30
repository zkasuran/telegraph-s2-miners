# AgentGraph Source-Backed Agent Behavior

Registration `7312097`, slug `zk-agentgraph`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Answers English informational questions about agent tool choice, autonomous workflows, schemas, planning, delegation, memory, approval, replay, retries, call limits, context compression and MCP primitives. Extracts licensed, commit-pinned LangChain/LangGraph documentation and MCP specification prose using section-aware retrieval and adjacent-source context. Serves AGENT_TASK. Mission fit: Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-agentgraph.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes AGENT_TASK questions to this miner (registration 7312097, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: The task must be at most 8000 UTF-8 bytes.

## Evidence

Registration 7312097 (zk-agentgraph) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: AGENT_TASK: rank 6, score 0.3381, epoch 68. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-agentgraph.

## Where the code is

The Worker that serves this miner is `telegraph-s2-agentgraph`. Its bundled modules are in `../../workers/telegraph-s2-agentgraph/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/48cc826f17ddd5eece60ec8aca130fa1de11f7e8/s2/zk-agentgraph.yaml.
