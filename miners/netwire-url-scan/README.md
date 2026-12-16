# NetWire URL Scan

Registration `5386`, slug `netwire-url-scan`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

A keyless read-only safety and health read of a URL. It does one manual-redirect request to the address the caller supplies and reports the status code, whether the URL is https, any redirect Location, the server and content-type headers and whether the host resolved. It also checks the public crt.sh transparency logs for the host as a light reputation signal. Serves URL_SCAN_VERDICT. Mission fit: Model Economy (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-net.margyn.workers.dev/url-scan?url=https%3A%2F%2Fexample.com" 2. Expect HTTP 200 and JSON with fields answer, as_of, attribution, cache_valid_until, cache_valid_until_kind, checks. 3. Through Telegraph the node routes URL_SCAN_VERDICT questions to this miner (registration 5386, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: url is an absolute http or https URL such as https://example.com. A bare host works too and https is assumed. A whole question is accepted, the URL is read from it.

## Evidence

Registration 5386 (netwire-url-scan) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: URL_SCAN_VERDICT: rank 12, score 0.14525, epoch 199. The node counts 88 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 3 calls to it and 3 succeeded. Checked on 2026-12-16: the access link returns HTTP 200 with JSON fields answer, as_of, attribution, cache_valid_until, cache_valid_until_kind, checks. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/netwire-url-scan.

## Where the code is

The Worker that serves this miner is `telegraph-net`. Its bundled modules are in `../../workers/telegraph-net/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://gateway.pinata.cloud/ipfs/Qmdn3mCwVdP3sdHPDJ92zLwVpC8jNUM5Ycn1YKksMqGbYH.
