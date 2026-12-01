# AgentRef Sourced Agent Behavior

Registration `7312087`, slug `zk-agentref`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Keyless, deterministic documentation retrieval for autonomous AI agent behavior, tool selection, ReAct loops, planning, memory, failure handling, termination and multi-agent collaboration. Answers use excerpts from commit-pinned Hugging Face smolagents and Microsoft AutoGen documentation, with attribution and capture time. Serves AGENT_TASK. Mission fit: Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-agentref.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes AGENT_TASK questions to this miner (registration 7312087, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: The task parameter must contain at most 8000 UTF-8 bytes.

## Evidence

Registration 7312087 (zk-agentref) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: AGENT_TASK: rank 13, score 0, epoch 68. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (AGENT_TASK) was disqualified up to epoch 68 after the miner refused a question with NO_DOCUMENTED_MATCH. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-agentref.

## Where the code is

The Worker that serves this miner is `telegraph-s2-agentref`. Its bundled modules are in `../../workers/telegraph-s2-agentref/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/548f87db9b886fdaf823d5db63cdbd1f7d01d054/s2/zk-agentref.yaml.
