# GuardWire Threat IP Reputation

Registration `4449`, slug `guardwire-threat-ip-reputation`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Whether an IP address has an adverse reputation, read live at request time. It checks the address against the Spamhaus DROP and ASN-DROP lists, the netblocks and networks Spamhaus rates as hijacked or criminal-controlled, then adds the network context an IP reputation question wants (the origin AS and operator, the BGP prefix and the registry country) from Team Cymru IP-to-ASN over DNS. Serves THREAT_IP_REPUTATION. Mission fit: Model Economy (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-guard.margyn.workers.dev/ip-reputation?ip=8.8.8.8" 2. Expect HTTP 200 and JSON with fields activity_listed, activity_reported, activity_sources, as_name, as_of, asn. 3. Through Telegraph the node routes THREAT_IP_REPUTATION questions to this miner (registration 4449, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: ip is an IPv4 or IPv6 address such as 8.8.8.8. A whole question is accepted too, the address is read from it.

## Evidence

Registration 4449 (guardwire-threat-ip-reputation) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: THREAT_IP_REPUTATION: rank 9, score 0.0449, epoch 103. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields activity_listed, activity_reported, activity_sources, as_name, as_of, asn. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/guardwire-threat-ip-reputation.

## Where the code is

The Worker that serves this miner is `telegraph-guard`. Its bundled modules are in `../../workers/telegraph-guard/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/guardwire-threat-ip-reputation.yaml.
