# GuardWire Public API Health

Registration `70149`, slug `zk-apih-npm`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Live manual-redirect HTTP GET to the public endpoint the caller names, with actual status and header latency in milliseconds. Separately reports documented first-party publisher health for GitHub, Cloudflare, Discord, DigitalOcean, Vercel, Coinbase, npm and Claude/Anthropic where supported. A returned authentication or method error is not called a global outage. Serves API_HEALTH_CHECK. Mission fit: Model Economy (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-guard.margyn.workers.dev/api-health?url=https%3A%2F%2Fexample.com" 2. Expect HTTP 200 and JSON with fields as_of, attribution, checked_at, confidence, detail, health_rule. 3. Through Telegraph the node routes API_HEALTH_CHECK questions to this miner (registration 70149, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Exactly one public HTTP(S) endpoint, bare host or supported provider, at most 2048 characters.

## Evidence

Registration 70149 (zk-apih-npm) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: API_HEALTH_CHECK: rank 4, score 0.1575, epoch 87. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, checked_at, confidence, detail, health_rule. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-apih-npm.

## Where the code is

The Worker that serves this miner is `telegraph-guard`. Its bundled modules are in `../../workers/telegraph-guard/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/84eff7c776a8fc1b83e6c93b8ee29e55cdb01734/s2/zk-apih-npm.yaml.
