# ZK Source Task Executor

Registration `174428`, slug `zk-taskexec3`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Bounded public-source task execution, without model answers. Fetch or Compare the audited Lodash 4.17.21 repository and npm manifest URLs; then extract a JSON pointer, count, keys, sort strings or SHA-256 the repository response. Unsupported tasks fail explicitly. This candidate is not deployed or registered. Serves TASK_COMPLETION. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-task.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes TASK_COMPLETION questions to this miner (registration 174428, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: One explicit task, at most 256 UTF-8 bytes for bounded on-chain compatibility.

## Evidence

Registration 174428 (zk-taskexec3) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TASK_COMPLETION: rank 11, score 0, epoch 68. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-taskexec3.

## Where the code is

The Worker that serves this miner is `telegraph-task`. Its bundled modules are in `../../workers/telegraph-task/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/6aa981311a177b98f163385554318d0c881bcf87/s2/zk-taskexec3.yaml.
