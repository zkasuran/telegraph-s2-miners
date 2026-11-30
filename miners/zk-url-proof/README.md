# ZK Source-Grounded URL Verdict

Registration `731440`, slug `zk-url-proof`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Keyless read-only URL assessment from the CERT Polska Warning List, Cloudflare malware/phishing DNS, independent Google DNS, live HTTPS and bounded literal response content. Follows HTTP and HTML meta-refresh redirects, checks up to two external form/frame hosts and recognizes the exact published EICAR antivirus test-file bytes without calling the inert test real malware. Serves URL_SCAN_VERDICT. Mission fit: Model Economy (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-net.margyn.workers.dev/url-scan?url=https%3A%2F%2Fexample.com" 2. Expect HTTP 200 and JSON with fields answer, as_of, attribution, cache_valid_until, cache_valid_until_kind, checks. 3. Through Telegraph the node routes URL_SCAN_VERDICT questions to this miner (registration 731440, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 731440 (zk-url-proof) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: URL_SCAN_VERDICT: rank 7, score 0.16095, epoch 87. The node counts 28 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, as_of, attribution, cache_valid_until, cache_valid_until_kind, checks. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-url-proof.

## Where the code is

The Worker that serves this miner is `telegraph-net`. Its bundled modules are in `../../workers/telegraph-net/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/12b5c57a4a3a6a20e9000934f85b38d54405041b/s2/zk-url-proof.yaml.
