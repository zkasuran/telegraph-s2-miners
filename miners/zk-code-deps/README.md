# Code Evidence Dependency Review

Registration `71622`, slug `zk-code-deps`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Review one exact dependency as npm:name@version or pip:name@version. Validate the published registry version then count complete non-withdrawn GitHub-reviewed advisories. Supports scoped npm names. Excludes malware, unreviewed reports and transitive dependencies. Zero records does not certify security. No source code, contracts or arbitrary sites are reviewed. Serves SECURITY_REVIEW. Mission fit: Exchange, Model Economy, Web3 Native and DeFi (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-code-evidence.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes SECURITY_REVIEW questions to this miner (registration 71622, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Input is limited to 512 UTF-8 bytes. At most 15 calls per hour for this descriptor. Both descriptors share a keyless GitHub API source.

## Evidence

Registration 71622 (zk-code-deps) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SECURITY_REVIEW: rank 36, score 0, epoch 61. The node counts 83 requests served by this miner. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-code-deps.

## Where the code is

The Worker that serves this miner is `telegraph-s2-code-evidence`. Its bundled modules are in `../../workers/telegraph-s2-code-evidence/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/951afe44b8917fb1ee24801eaf14b7c4e2f2cede/s2/zk-code-deps.yaml.
