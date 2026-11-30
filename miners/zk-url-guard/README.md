# GuardWire Source-Backed URL Safety

Registration `771353`, slug `zk-url-guard`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

URL safety findings from the active CERT Polska Warning List and public Cloudflare and Quad9 security DNS compared with their unfiltered resolvers. Counts flagging databases, not transport warnings; distinguishes missing source coverage from zero detections. Checks exact hostnames and listed ancestors under CERT Polska's documented rule. Serves URL_SAFE. Mission fit: Consumer Automation, Consumer Platform, Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-guard.margyn.workers.dev/url-safe?url=https%3A%2F%2Fexample.com" 2. Expect HTTP 200 and JSON with fields answer, as_of, detection_scope_complete, detections, flagged_by, https. 3. Through Telegraph the node routes URL_SAFE questions to this miner (registration 771353, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 771353 (zk-url-guard) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: URL_SAFE: rank 3, score 0.1368, epoch 87. The node counts 54 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 1 calls to it and 1 succeeded. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, as_of, detection_scope_complete, detections, flagged_by, https. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-url-guard.

## Where the code is

The Worker that serves this miner is `telegraph-guard`. Its bundled modules are in `../../workers/telegraph-guard/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/57b480c3b5e83189718a94620d07a2547ccf6ea7/s2/zk-url-guard.yaml.
