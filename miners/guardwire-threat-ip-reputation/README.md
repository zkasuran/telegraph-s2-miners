# IP and domain threat reputation

Registration `4449`, slug `guardwire-threat-ip-reputation`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-bounded reputation assessments for IP addresses, domains and URLs. It checks Spamhaus DROP, FireHOL level 1, the Tor exit list, blocklist.de, abuse.ch Feodo Tracker, Emerging Threats and CINS Army, reads the ASN from RIPEstat and keeps to the dates and limits of any publication quoted in the request. Serves THREAT_IP_REPUTATION. Mission fit: Model Economy (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/ip-reputation?ip=8.8.8.8" 2. Expect HTTP 200 and JSON with fields activity_listed, activity_reported, activity_sources, as_name, as_of, asn. 3. Through Telegraph the node routes THREAT_IP_REPUTATION questions to this miner (registration 4449, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 4449 (guardwire-threat-ip-reputation) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: THREAT_IP_REPUTATION: rank 6, score 0.0026, epoch 129. Checked on 2026-12-06: the access link returns HTTP 200 with JSON fields activity_listed, activity_reported, activity_sources, as_name, as_of, asn. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/guardwire-threat-ip-reputation.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/guardwire-threat-ip-reputation.yaml.
