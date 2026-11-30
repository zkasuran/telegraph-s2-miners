# CodeWire Published Advisory Review

Registration `731969`, slug `zk-secpub`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-backed review of one standalone CVE or GHSA publication identifier. Retrieves the requested reviewed GitHub advisory through OSV and corroborates its reciprocal CVE alias with the CVE Program's official public repository. Reports the retrieved advisory-identity count, source descriptions, severity, CWE, affected rules and references. Serves SECURITY_REVIEW. Mission fit: Exchange, Model Economy, Web3 Native and DeFi (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-code.margyn.workers.dev/security-review?target=CVE-2023-38545" 2. Expect HTTP 200 and JSON with fields as_of, attribution, confidence, coverage, cross_check, finding_validation. 3. Through Telegraph the node routes SECURITY_REVIEW questions to this miner (registration 731969, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 731969 (zk-secpub) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SECURITY_REVIEW: rank 5, score 0.1435, epoch 86. The node counts 145 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, confidence, coverage, cross_check, finding_validation. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-secpub.

## Where the code is

The Worker that serves this miner is `telegraph-code`. Its bundled modules are in `../../workers/telegraph-code/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/2abce421365d4f19f809a8a4df8ee61b68893038/s2/zk-secpub.yaml.
