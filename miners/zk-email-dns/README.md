# GuardWire Canonical Email DNS

Registration `772354`, slug `zk-email-dns`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Looks up the exact DNS name and record type requested for EMAIL_SECURITY_GENERAL. Reports lookup_ok directly from observed DNS status, including NOERROR with no answers and NXDOMAIN. Preserves underscore service labels, uses two public DNS resolvers and includes timestamped source responses. Published DNS configuration is not a verification of an individual email or an absence-of-threat verdict. Serves EMAIL_SECURITY. Mission fit: Model Economy (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-guard.margyn.workers.dev/email-security?domain=example.com&record_type=MX" 2. Expect HTTP 200 and JSON with fields Status, answer, as_of, attribution, authority, cache_hit. 3. Through Telegraph the node routes EMAIL_SECURITY questions to this miner (registration 772354, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 772354 (zk-email-dns) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: EMAIL_SECURITY: rank 2, score 0.1835, epoch 86. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields Status, answer, as_of, attribution, authority, cache_hit. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-email-dns.

## Where the code is

The Worker that serves this miner is `telegraph-guard`. Its bundled modules are in `../../workers/telegraph-guard/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/ea7c6c67c2a161d5424a64a51fd89de7b4bebcbf/s2/zk-email-dns.yaml.
