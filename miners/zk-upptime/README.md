# Upptime Public HTTP Availability

Registration `781307`, slug `zk-upptime`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Reports published availability statistics from Upptime's ODbL-licensed public HTTP monitoring history for Google homepage, English Wikipedia homepage and Hacker News homepage. Scope is the named homepage from one monitor, not every product of a provider or customer-specific contractual SLA telemetry. Serves SLA_COMPLIANCE. Mission fit: Consumer Automation, Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-ship.margyn.workers.dev/sla-compliance?service=Hacker+News+homepage&period=2026-Q3" 2. Expect HTTP 200 and JSON with fields as_of, attribution, calendar_timezone, compliant, daily_records_used, data_license. 3. Through Telegraph the node routes SLA_COMPLIANCE questions to this miner (registration 781307, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 781307 (zk-upptime) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SLA_COMPLIANCE: rank 10, score 0.1332, epoch 83. The node counts 19 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, calendar_timezone, compliant, daily_records_used, data_license. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-upptime.

## Where the code is

The Worker that serves this miner is `telegraph-ship`. Its bundled modules are in `../../workers/telegraph-ship/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/931945d3fe312f64b6e0f4a0e5ed3ef10d2259d5/s2/zk-upptime.yaml.
