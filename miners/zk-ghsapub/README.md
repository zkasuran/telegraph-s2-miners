# CodeWire Reviewed Advisory Publication Lookup

Registration `731970`, slug `zk-ghsapub`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-backed review of one standalone published CVE or reviewed GHSA ID. The CVE-associated path verifies a unique reciprocal alias and a published CVE Program record. The no-CVE GHSA path corroborates source descriptions, title, CWE, severity and aliases through OSV and GitHub's public advisory repository, explicitly reporting absent structured CVE aliases without inferring an alias from prose. Serves SECURITY_REVIEW. Mission fit: Exchange, Model Economy, Web3 Native and DeFi (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-code.margyn.workers.dev/security-review?target=CVE-2023-38545" 2. Expect HTTP 200 and JSON with fields as_of, attribution, confidence, coverage, cross_check, finding_validation. 3. Through Telegraph the node routes SECURITY_REVIEW questions to this miner (registration 731970, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 731970 (zk-ghsapub) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SECURITY_REVIEW: rank 4, score 0.1436, epoch 86. The node counts 203 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, confidence, coverage, cross_check, finding_validation. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-ghsapub.

## Where the code is

The Worker that serves this miner is `telegraph-code`. Its bundled modules are in `../../workers/telegraph-code/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/29cfa2fd119c5b027c13ace36743673a401771f4/s2/zk-ghsapub.yaml.
