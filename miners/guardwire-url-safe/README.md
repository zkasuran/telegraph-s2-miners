# GuardWire URL Safety Check

Registration `4450`, slug `guardwire-url-safe`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Whether a URL is safe to visit, read live at request time. It makes one manual-redirect GET to the URL the caller names and returns a safety verdict with a 0 to 1 risk score, drawn from the transport checks that can be made keylessly: whether the host answers, whether it is served over valid HTTPS and where it redirects. It is honest about that scope. Serves URL_SAFE. Mission fit: Consumer Automation, Consumer Platform, Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-guard.margyn.workers.dev/url-safe?url=https%3A%2F%2Fexample.com" 2. Expect HTTP 200 and JSON with fields answer, as_of, detection_scope_complete, detections, flagged_by, https. 3. Through Telegraph the node routes URL_SAFE questions to this miner (registration 4450, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: url is an absolute http or https URL such as https://example.com. A bare host works too and https is assumed. A whole question is accepted, the URL is read from it.

## Evidence

Registration 4450 (guardwire-url-safe) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: URL_SAFE: rank 5, score 0.3018, epoch 104. The node counts 25 requests served by this miner. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields answer, as_of, detection_scope_complete, detections, flagged_by, https. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/guardwire-url-safe.

## Where the code is

The Worker that serves this miner is `telegraph-guard`. Its bundled modules are in `../../workers/telegraph-guard/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/guardwire-url-safe.yaml.
