# AgentAtlas First-Party Agent Documentation

Registration `5198`, slug `zk-agentatlas`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-backed answers to informational questions about AI agent behavior, tool selection, validation, loop limits, memory, orchestration, handoffs, human approval, guardrails, concurrent tools, tracing, compaction and MCP. Retrieves commit-pinned MIT documentation from Pydantic AI and OpenAI Agents SDK using BM25 and explicit query-facet coverage. No generative inference. Serves AGENT_TASK. Mission fit: Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-agentatlas.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes AGENT_TASK questions to this miner (registration 5198, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: The task must be at most 8000 UTF-8 bytes.

## Evidence

Registration 5198 (zk-agentatlas) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: AGENT_TASK: rank 6, score 0.0722, epoch 101. Checked on 2026-12-02: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-agentatlas.

## Where the code is

The Worker that serves this miner is `telegraph-s2-agentatlas`. Its bundled modules are in `../../workers/telegraph-s2-agentatlas/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/50e1ebe544d9b90fa4469f3b9f30bdfa384a2854/s2/zk-agentatlas.yaml.
