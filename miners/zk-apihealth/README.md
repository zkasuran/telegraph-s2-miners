# GuardWire Public API Health

Registration `70147`, slug `zk-apihealth`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Check exactly one caller-supplied public HTTP(S) API endpoint with a live manual-redirect GET. Reports immediate HTTP status and time to headers in milliseconds, plus explicitly attributed official provider API component status where supported. Returned endpoint diagnostics are separate facts. Serves API_HEALTH_CHECK. Mission fit: Model Economy (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-guard.margyn.workers.dev/api-health?url=https%3A%2F%2Fexample.com" 2. Expect HTTP 200 and JSON with fields as_of, attribution, checked_at, confidence, detail, health_rule. 3. Through Telegraph the node routes API_HEALTH_CHECK questions to this miner (registration 70147, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 70147 (zk-apihealth) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: API_HEALTH_CHECK: rank 9, score 0.1193, epoch 87. The node counts 15 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, checked_at, confidence, detail, health_rule. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-apihealth.

## Where the code is

The Worker that serves this miner is `telegraph-guard`. Its bundled modules are in `../../workers/telegraph-guard/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/0df59419a25b67c341ac2185ab1e8ee1f52a9e65/s2/zk-apihealth.yaml.
