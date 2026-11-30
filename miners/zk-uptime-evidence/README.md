# GuardWire Uptime Evidence

Registration `791352`, slug `zk-uptime-evidence`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

One public HTTP(S) endpoint observation plus attributable official provider status and incident evidence when supported. Accepts the caller's full question and optional explicit URL; never substitutes an unrelated provider for a target. Reports immediate HTTP status, time to response headers, redirect scope and worker vantage. Serves SERVER_UPTIME_MONITOR. Mission fit: Consumer Automation, Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-guard.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes SERVER_UPTIME_MONITOR questions to this miner (registration 791352, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 791352 (zk-uptime-evidence) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SERVER_UPTIME_MONITOR: rank 1, score 0.3343, epoch 87. The node counts 5 requests served by this miner. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-uptime-evidence.

## Where the code is

The Worker that serves this miner is `telegraph-guard`. Its bundled modules are in `../../workers/telegraph-guard/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/3def443d904707c9e8b970dd1986e5851ae00f85/s2/zk-uptime-evidence.yaml.
