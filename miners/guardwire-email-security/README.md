# Email security posture

Registration `4445`, slug `guardwire-email-security`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Audits a domain's SPF, DKIM, DMARC, MTA-STS and TLS-RPT records and its MX provider through Cloudflare DNS over HTTPS and scores the posture out of 100. Serves EMAIL_SECURITY. Mission fit: Model Economy (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/email-security?domain=example.com" 2. Expect HTTP 200 and JSON with fields Status, as_of, attribution, cache_ttl_seconds, confidence, confidence_basis. 3. Through Telegraph the node routes EMAIL_SECURITY questions to this miner (registration 4445, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 4445 (guardwire-email-security) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: EMAIL_SECURITY: rank 13, score 0.8734, epoch 131. The node counts 8 requests served by this miner. Checked on 2026-12-06: the access link returns HTTP 200 with JSON fields Status, as_of, attribution, cache_ttl_seconds, confidence, confidence_basis. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/guardwire-email-security.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/guardwire-email-security.yaml.
