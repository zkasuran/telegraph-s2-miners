# GuardWire API Health Check

Registration `4443`, slug `guardwire-api-health-check`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Health of an HTTP API endpoint, read live at request time. It makes one manual-redirect GET to the URL the caller names and reports whether the host answered, the HTTP status code and the response time in milliseconds. Healthy means the host answered with a status below 400; a 4xx or 5xx is reachable but not healthy and an edge failure is down. Answers the API_HEALTH_CHECK intent. Serves API_HEALTH_CHECK. Mission fit: Model Economy (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-guard.margyn.workers.dev/api-health?url=https%3A%2F%2Fexample.com" 2. Expect HTTP 200 and JSON with fields as_of, attribution, checked_at, confidence, detail, health_rule. 3. Through Telegraph the node routes API_HEALTH_CHECK questions to this miner (registration 4443, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: url is an absolute http or https URL such as https://api.example.com/health. A bare host works too and https is assumed. A whole question is accepted, the URL is read from it.

## Evidence

Registration 4443 (guardwire-api-health-check) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: API_HEALTH_CHECK: rank 10, score 0.4723, epoch 103. The node counts 3 requests served by this miner. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields as_of, attribution, checked_at, confidence, detail, health_rule. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/guardwire-api-health-check.

## Where the code is

The Worker that serves this miner is `telegraph-guard`. Its bundled modules are in `../../workers/telegraph-guard/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/guardwire-api-health-check.yaml.
