# Source-Verified Whole-Day Availability Durations

Registration `781346`, slug `zk-sla-elapsed`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Keyless public monitoring availability for Google homepage, English Wikipedia homepage, Hacker News homepage and the GitHub API root. Explicit elapsed durations in whole days, hours, minutes or seconds are normalized to supported day periods. Results are published statistics or estimates from source-rounded daily incident minutes, with dates, source revisions, precision and ODbL attribution. Serves SLA_COMPLIANCE. Mission fit: Consumer Automation, Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-ship.margyn.workers.dev/sla-compliance?service=Hacker+News+homepage&period=2026-Q3" 2. Expect HTTP 200 and JSON with fields as_of, attribution, calendar_timezone, compliant, daily_records_used, data_license. 3. Through Telegraph the node routes SLA_COMPLIANCE questions to this miner (registration 781346, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 781346 (zk-sla-elapsed) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SLA_COMPLIANCE: rank 6, score 0, epoch 68. The node counts 17 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, calendar_timezone, compliant, daily_records_used, data_license. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (SLA_COMPLIANCE) was disqualified up to epoch 68 after the miner refused a question with unsupported_measurement. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-sla-elapsed.

## Where the code is

The Worker that serves this miner is `telegraph-ship`. Its bundled modules are in `../../workers/telegraph-ship/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/1ca750f801227de8920210ab8141acb7bd88e89c/s2/zk-sla-elapsed.yaml.
