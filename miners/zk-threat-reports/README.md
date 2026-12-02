# DataWire Cited Threat Indicators

Registration `5155`, slug `zk-threat-reports`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Assess whether an exact IP, domain, URL, file hash, CVE or actor is reported as a threat by permitted public sources. Current IP/domain feeds, CISA KEV, MITRE ATT&CK groups and selected dated Microsoft MSTIC malware reports. Report-backed answers cite the exact source record and date. Historical infrastructure alerts and their expiration do not establish current activity. Serves THREAT_INTELLIGENCE_INDICATOR. Mission fit: Model Economy (closest fit, the intent is not in a mission list). Known issue: The node lists THREAT_INTELLIGENCE_INDICATOR as suspicious on 2026-12-02.

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-data.margyn.workers.dev/threat?indicator=8.8.8.8" 2. Expect HTTP 200 and JSON with fields as_of, attribution, confidence, coverage_complete, drop_metadata, evidence. 3. Through Telegraph the node routes THREAT_INTELLIGENCE_INDICATOR questions to this miner (registration 5155, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: The node lists THREAT_INTELLIGENCE_INDICATOR as suspicious on 2026-12-02.

## Evidence

Registration 5155 (zk-threat-reports) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: THREAT_INTELLIGENCE_INDICATOR: rank 3, score 0.44885, epoch 67. The node counts 14 requests served by this miner. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields as_of, attribution, confidence, coverage_complete, drop_metadata, evidence. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-threat-reports.

## Where the code is

The Worker that serves this miner is `telegraph-data`. Its bundled modules are in `../../workers/telegraph-data/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/daab81cfb5fc4dd6707573737dc6de3dd33d4ca5/s2/zk-threat-reports.yaml.
