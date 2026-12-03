# GuardWire IP Reputation General

Registration `4913`, slug `zk-iprep-general`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-backed THREAT_IP_REPUTATION_GENERAL for one IPv4 or IPv6 address. Checks Spamhaus DROPv4, DROPv6 and ASN-DROP, dated Tor exit observations, CINS Army and blocklist.de attack-report exports. Conditional blocklist.de SSH and web-login brute-force exports supply publisher-reported categories. Team Cymru DNS supplies origin-AS, BGP-prefix and registry-country context. Findings include source dates and attribution. Serves THREAT_IP_REPUTATION. Mission fit: Model Economy (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-guard.margyn.workers.dev/ip-reputation?ip=8.8.8.8" 2. Expect HTTP 200 and JSON with fields activity_listed, activity_reported, activity_sources, as_name, as_of, asn. 3. Through Telegraph the node routes THREAT_IP_REPUTATION questions to this miner (registration 4913, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 4913 (zk-iprep-general) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: THREAT_IP_REPUTATION: rank 10, score 0.0398, epoch 105. Checked on 2026-12-03: the access link returns HTTP 200 with JSON fields activity_listed, activity_reported, activity_sources, as_name, as_of, asn. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-iprep-general.

## Where the code is

The Worker that serves this miner is `telegraph-guard`. Its bundled modules are in `../../workers/telegraph-guard/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/5db274b720d6e9b6b2db4ca919d57f58488b4e4d/s2/zk-iprep-general.yaml.
