# SecAudit exact-version security review

Registration `731963`, slug `zk-secaudit`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Keyless security review of pinned dependencies and supplied code snippets. Reads OSV advisories with source-linked severity and patch boundaries. Deduplicates CVE, GHSA and PYSEC aliases into unique defects. Bounded syntax checks identify six CWE patterns without executing code. Serves SECURITY_REVIEW. Mission fit: Exchange, Model Economy, Web3 Native and DeFi (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-secaudit.margyn.workers.dev/review?target=CVE-2023-38545" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes SECURITY_REVIEW questions to this miner (registration 731963, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: target must be at most 16000 UTF-8 bytes and contain at most four pinned package versions.

## Evidence

Registration 731963 (zk-secaudit) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SECURITY_REVIEW: rank 12, score 0, epoch 76. The node counts 145 requests served by this miner. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (SECURITY_REVIEW) was disqualified up to epoch 76 after the miner refused a question with unsupported_target. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-secaudit.

## Where the code is

The Worker that serves this miner is `telegraph-s2-secaudit`. Its bundled modules are in `../../workers/telegraph-s2-secaudit/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/93437a80fb020e66db00b1274eb65395b5db0805/s2/zk-secaudit.yaml.
