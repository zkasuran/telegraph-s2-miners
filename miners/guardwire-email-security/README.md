# GuardWire Email Security Check

Registration `4445`, slug `guardwire-email-security`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

A domain's email-authentication posture, read live at request time over DNS-over-HTTPS. It reads the domain's own published records (SPF, DMARC with its policy, MX, MTA-STS, TLS-RPT and the DNSSEC authenticated-data flag), probes the common DKIM selectors, then states an overall posture (strong, moderate, weak or none) covering each aspect in one answer. Answers the EMAIL_SECURITY intent. No API key. Serves EMAIL_SECURITY. Mission fit: Model Economy (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-guard.margyn.workers.dev/email-security?domain=example.com" 2. Expect HTTP 200 and JSON with fields Status, as_of, attribution, cache_ttl_seconds, confidence, confidence_basis. 3. Through Telegraph the node routes EMAIL_SECURITY questions to this miner (registration 4445, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: domain is a domain such as example.com. A full URL or a whole question is accepted too, the domain is read from it.

## Evidence

Registration 4445 (guardwire-email-security) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: EMAIL_SECURITY: rank 7, score 0.4762, epoch 106. The node counts 8 requests served by this miner. Checked on 2026-12-03: the access link returns HTTP 200 with JSON fields Status, as_of, attribution, cache_ttl_seconds, confidence, confidence_basis. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/guardwire-email-security.

## Where the code is

The Worker that serves this miner is `telegraph-guard`. Its bundled modules are in `../../workers/telegraph-guard/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/guardwire-email-security.yaml.
