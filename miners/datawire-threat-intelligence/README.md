# DataWire Threat Intelligence

Registration `4473`, slug `datawire-threat-intelligence`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

The reputation of an indicator, read live at request time from public threat feeds. A CVE identifier is checked against the CISA Known Exploited Vulnerabilities catalog and enriched with its CVSS base score from the NVD. Serves THREAT_INTELLIGENCE_INDICATOR. Mission fit: Model Economy (closest fit, the intent is not in a mission list). Known issue: The node lists THREAT_INTELLIGENCE_INDICATOR as suspicious on 2026-12-16.

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-data.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes THREAT_INTELLIGENCE_INDICATOR questions to this miner (registration 4473, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: indicator is an IP address, a domain, a URL or a CVE identifier to check. A whole question is accepted too. The node lists THREAT_INTELLIGENCE_INDICATOR as suspicious on 2026-12-16.

## Evidence

Registration 4473 (datawire-threat-intelligence) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: THREAT_INTELLIGENCE_INDICATOR: rank 1, score 0.4489, epoch 67. The node counts 100 requests served by this miner. Checked on 2026-12-16: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/datawire-threat-intelligence.

## Where the code is

The Worker that serves this miner is `telegraph-data`. Its bundled modules are in `../../workers/telegraph-data/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/datawire-threat-intelligence.yaml.
