# SecWire Source-Verified CVSS v3

Registration `5021`, slug `zk-cvss`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Look up one CVE and return its NVD-published CVSS v3 base score, severity, original vulnerability description, publication date and references. Prefer v3.1 to v3.0 and the NVD primary assessment within that version. Independently fetch the CVE Program record via CIRCL and disclose differing assessments. Source failures, rejected identifiers and missing v3 scores are explicit HTTP errors. Serves CVE_LOOKUP_CVSS. Mission fit: Model Economy (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-sec.margyn.workers.dev/cve?cve_id=CVE-2023-38545" 2. Expect HTTP 200 and JSON with fields as_of, attribution, confidence, cross_check, cve_id, cvss_assessments. 3. Through Telegraph the node routes CVE_LOOKUP_CVSS questions to this miner (registration 5021, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 5021 (zk-cvss) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CVE_LOOKUP_CVSS: rank 11, score 0.129133, epoch 104. The node counts 4 requests served by this miner. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields as_of, attribution, confidence, cross_check, cve_id, cvss_assessments. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-cvss.

## Where the code is

The Worker that serves this miner is `telegraph-sec`. Its bundled modules are in `../../workers/telegraph-sec/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/4a86e4ffd6718bc46d860dfb74e1bded3ad2e0f7/s2/zk-cvss.yaml.
