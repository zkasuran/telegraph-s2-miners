# AgentGraph Source-Backed Agent Behavior

Registration `5201`, slug `zk-agentgraph`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Answers English informational questions about agent tool choice, autonomous workflows, schemas, planning, delegation, memory, approval, replay, retries, call limits, context compression and MCP primitives. Extracts licensed, commit-pinned LangChain/LangGraph documentation and MCP specification prose using section-aware retrieval and adjacent-source context. Serves AGENT_TASK. Mission fit: Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-agentgraph.margyn.workers.dev/agent-task?task=Summarize+the+report+in+one+sentence." 2. Expect HTTP 200 and JSON with fields as_of, brief, error, method, result, source. 3. Through Telegraph the node routes AGENT_TASK questions to this miner (registration 5201, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: The task must be at most 8000 UTF-8 bytes.

## Evidence

Registration 5201 (zk-agentgraph) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: AGENT_TASK: rank 5, score 0.1365, epoch 104. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields as_of, brief, error, method, result, source. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (AGENT_TASK) was disqualified up to epoch 64 after the miner refused a question with NO_DOCUMENTED_MATCH. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-03: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-agentgraph.

## Where the code is

The Worker that serves this miner is `telegraph-s2-agentgraph`. Its bundled modules are in `../../workers/telegraph-s2-agentgraph/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/48cc826f17ddd5eece60ec8aca130fa1de11f7e8/s2/zk-agentgraph.yaml.
