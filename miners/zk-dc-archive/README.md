# ZK Datacenter Historical Measurement Archive

Registration `71362`, slug `zk-dc-archive`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-backed historical measurements: Empa OCP server, Zenodo 11372221 Tables 1 and 5; AAU server-room electrical channels, Zenodo 21262042 idle period 1 (58202 source timestamps, three channels). Requires explicit archive/condition identification. Reports measured power in kW, with CPU temperatures only for Empa. Serves DATACENTER_TELEMETRY_VERIFY. Mission fit: Autonomous Systems, Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-tele.margyn.workers.dev/datacenter-telemetry-archive?facility=Empa" 2. Expect HTTP 200 and JSON with fields as_of, facility, intent, model_used, ok, source. 3. Through Telegraph the node routes DATACENTER_TELEMETRY_VERIFY questions to this miner (registration 71362, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Single explicit historical condition, not live facility telemetry.

## Evidence

Registration 71362 (zk-dc-archive) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: DATACENTER_TELEMETRY_VERIFY: rank 8, score 0, epoch 74. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, facility, intent, model_used, ok, source. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (DATACENTER_TELEMETRY_VERIFY) was disqualified up to epoch 74 after the miner refused a question with an HTTP error. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-dc-archive.

## Where the code is

The Worker that serves this miner is `telegraph-tele`. Its bundled modules are in `../../workers/telegraph-tele/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/5db274b720d6e9b6b2db4ca919d57f58488b4e4d/s2/zk-dc-archive.yaml.
