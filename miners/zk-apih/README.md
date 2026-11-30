# GuardWire Source-Backed API Health

Registration `70148`, slug `zk-apih`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Check a caller-named public HTTP(S) endpoint using one manual-redirect GET. Reports the actual HTTP code and header latency in milliseconds, plus separately attributed first-party publisher status where supported. Whole questions and bare hosts with explicit ports and paths are accepted. Serves API_HEALTH_CHECK. Mission fit: Model Economy (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-guard.margyn.workers.dev/api-health?url=https%3A%2F%2Fexample.com" 2. Expect HTTP 200 and JSON with fields as_of, attribution, checked_at, confidence, detail, health_rule. 3. Through Telegraph the node routes API_HEALTH_CHECK questions to this miner (registration 70148, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Supply exactly one public HTTP(S) URL, hostname or supported provider, at most 2048 characters.

## Evidence

Registration 70148 (zk-apih) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: API_HEALTH_CHECK: rank 1, score 0.2446, epoch 87. The node counts 7 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, checked_at, confidence, detail, health_rule. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-apih.

## Where the code is

The Worker that serves this miner is `telegraph-guard`. Its bundled modules are in `../../workers/telegraph-guard/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/ea27a35ab52a5e432988327e8c3ee52d8fbe189f/s2/zk-apih.yaml.
