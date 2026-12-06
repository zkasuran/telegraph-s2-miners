# GuardWire Server Uptime Monitor

Registration `4448`, slug `guardwire-server-uptime-monitor`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Whether a server is up right now, read live at request time. It makes one manual-redirect request to the host the caller names and reports whether it answered, the HTTP status code and the response time in milliseconds. A Cloudflare Worker holds no history, so this is a point-in-time availability check and the answer says so rather than claiming an uptime percentage it cannot measure. Answers the SERVER_UPTIME_MONITOR intent. Serves SERVER_UPTIME_MONITOR. Mission fit: Consumer Automation, Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-guard.margyn.workers.dev/uptime?url=https%3A%2F%2Fexample.com" 2. Expect HTTP 200 and JSON with fields answer, as_of, attribution, availability_rule, availability_status, available. 3. Through Telegraph the node routes SERVER_UPTIME_MONITOR questions to this miner (registration 4448, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: url is an absolute http or https URL such as https://example.com. A bare host such as example.com works too with https assumed. A whole question is accepted, the host is read from it.

## Evidence

Registration 4448 (guardwire-server-uptime-monitor) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SERVER_UPTIME_MONITOR: rank 12, score 0.0066, epoch 132. The node counts 2 requests served by this miner. Checked on 2026-12-06: the access link returns HTTP 200 with JSON fields answer, as_of, attribution, availability_rule, availability_status, available. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/guardwire-server-uptime-monitor.

## Where the code is

The Worker that serves this miner is `telegraph-guard`. Its bundled modules are in `../../workers/telegraph-guard/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/guardwire-server-uptime-monitor.yaml.
