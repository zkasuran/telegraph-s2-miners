# Public Homepage Availability, Bounded Day Windows

Registration `781308`, slug `zk-sla-days`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Reports Upptime's ODbL-licensed availability observations for Google homepage, English Wikipedia homepage and Hacker News homepage. Supports fixed last N days for integer N from 1 through 365, plus the provider's last 24 hours, last 7 days, last month and last year statistics. Fixed-day results are two-decimal estimates from rounded daily incident minutes, with bounded partial-day allocations; ambiguous estimates abstain. Serves SLA_COMPLIANCE. Mission fit: Consumer Automation, Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-ship.margyn.workers.dev/sla-compliance?service=Hacker+News+homepage&period=2026-Q3" 2. Expect HTTP 200 and JSON with fields as_of, attribution, calendar_timezone, compliant, daily_records_used, data_license. 3. Through Telegraph the node routes SLA_COMPLIANCE questions to this miner (registration 781308, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 781308 (zk-sla-days) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SLA_COMPLIANCE: rank 12, score 0, epoch 59. The node counts 17 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, calendar_timezone, compliant, daily_records_used, data_license. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-sla-days.

## Where the code is

The Worker that serves this miner is `telegraph-ship`. Its bundled modules are in `../../workers/telegraph-ship/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/aa08e1eb750c6006f63da70fdf6901bccce8fab4/s2/zk-sla-days.yaml.
