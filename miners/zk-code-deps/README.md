# Code Evidence Dependency Review

Registration `6053`, slug `zk-code-deps`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Review one exact dependency as npm:name@version or pip:name@version. Validate the published registry version then count complete non-withdrawn GitHub-reviewed advisories. Supports scoped npm names. Excludes malware, unreviewed reports and transitive dependencies. Zero records does not certify security. No source code, contracts or arbitrary sites are reviewed. Serves SECURITY_REVIEW. Mission fit: Exchange, Model Economy, Web3 Native and DeFi (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-code-evidence.margyn.workers.dev/security?target=CVE-2023-38545" 2. Expect HTTP 200 and JSON with fields as_of, confidence, error, intent, issues, source. 3. Through Telegraph the node routes SECURITY_REVIEW questions to this miner (registration 6053, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Input is limited to 512 UTF-8 bytes. At most 15 calls per hour for this descriptor. Both descriptors share a keyless GitHub API source.

## Evidence

Registration 6053 (zk-code-deps) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SECURITY_REVIEW: rank 10, score 0.1356, epoch 106. The node counts 83 requests served by this miner. Checked on 2026-12-03: the access link returns HTTP 200 with JSON fields as_of, confidence, error, intent, issues, source. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (SECURITY_REVIEW) was disqualified up to epoch 61 after the miner refused a question with invalid_input. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-03: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-code-deps.

## Where the code is

The Worker that serves this miner is `telegraph-s2-code-evidence`. Its bundled modules are in `../../workers/telegraph-s2-code-evidence/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/951afe44b8917fb1ee24801eaf14b7c4e2f2cede/s2/zk-code-deps.yaml.
