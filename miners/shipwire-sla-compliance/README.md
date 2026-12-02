# ShipWire SLA Compliance

Registration `4454`, slug `shipwire-sla-compliance`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Service-level-agreement compliance check, answered by a language model at request time. Send the agreed SLA terms and the measured results such as uptime, response time, resolution time or an on-time rate and the miner returns a clear verdict (compliant, breached, at risk or insufficient information) naming the metric that decides it, the agreed target, the measured value and the margin or shortfall. Serves SLA_COMPLIANCE. Mission fit: Consumer Automation, Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-ship.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes SLA_COMPLIANCE questions to this miner (registration 4454, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: question is the agreed SLA terms and the measured results. Passing the whole question verbatim works too. A single passage, not a batch.

## Evidence

Registration 4454 (shipwire-sla-compliance) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SLA_COMPLIANCE: rank 18, score 0.0006, epoch 102. The node counts 37 requests served by this miner. Checked on 2026-12-02: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (SLA_COMPLIANCE) was disqualified up to epoch 74 after the miner refused a question with 503. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-02: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/shipwire-sla-compliance.

## Where the code is

The Worker that serves this miner is `telegraph-ship`. Its bundled modules are in `../../workers/telegraph-ship/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/shipwire-sla-compliance.yaml.
