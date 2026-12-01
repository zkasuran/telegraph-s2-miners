# GitHub Component Uptime Research Candidate

Registration `781306`, slug `zk-gh-uptime`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Unregistered research candidate for provider-reported GitHub component availability. Returns the published Statuspage uptime percentage for last 30, 60 or 90 days, with source URL and reported timeline dates. These rounded, component-state-based figures are not customer-specific contractual SLA compliance. A target and compliance decision remain unavailable when no applicable agreement is supplied. Serves SLA_COMPLIANCE. Mission fit: Consumer Automation, Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-ship.margyn.workers.dev/sla-compliance?service=Hacker+News+homepage&period=2026-Q3" 2. Expect HTTP 200 and JSON with fields as_of, attribution, calendar_timezone, compliant, daily_records_used, data_license. 3. Through Telegraph the node routes SLA_COMPLIANCE questions to this miner (registration 781306, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 781306 (zk-gh-uptime) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SLA_COMPLIANCE: rank 5, score 0, epoch 68. The node counts 17 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, calendar_timezone, compliant, daily_records_used, data_license. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (SLA_COMPLIANCE) was disqualified up to epoch 68 after the miner refused a question with unsupported_measurement. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-gh-uptime.

## Where the code is

The Worker that serves this miner is `telegraph-ship`. Its bundled modules are in `../../workers/telegraph-ship/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/40a4bdec74f6eb421a3793b4d26dcb137d511fef/s2/zk-gh-uptime.yaml.
