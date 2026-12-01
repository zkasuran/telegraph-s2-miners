# ZK Source-Verified Event and Set Outcomes

Registration `752053`, slug `zk-event-sets-g53`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Resolve supported complete public event propositions from fetched and attributed source records. Covers existing verified event archives and eight 2024/2025 Wimbledon/French Open singles finals with full-final set counts, straight sets and individual set winners. Preserve edition, division, finalists, negation and all conditions. Unsupported events or conditions return unresolved. Serves EVENT_OUTCOME_RESOLUTION. Mission fit: Asset Management, Conflict Intelligence, Resources and Agriculture (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-trade.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes EVENT_OUTCOME_RESOLUTION questions to this miner (registration 752053, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 752053 (zk-event-sets-g53) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: EVENT_OUTCOME_RESOLUTION: rank 27, score 0, epoch 68. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (EVENT_OUTCOME_RESOLUTION) was disqualified up to epoch 68 after the miner refused a question with 404. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-event-sets-g53.

## Where the code is

The Worker that serves this miner is `telegraph-trade`. Its bundled modules are in `../../workers/telegraph-trade/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/78dac025514a858c8f3a41439d01731d10cc11d1/s2/zk-event-sets-g53.yaml.
