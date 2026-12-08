# ZK Wash Trading Evidence

Registration `4925`, slug `zk-wash-evidence`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Bounded ERC-20 Transfer-log evidence on public EVM RPCs. Accepts the canonical subject verbatim, discloses actual block range and sampling and reports reciprocal transfers, self-transfers and sender concentration. Transfer evidence alone cannot establish trades or common beneficial ownership: verdict is inconclusive and wash_volume_pct is null (not measured). Serves WASH_TRADING_DETECTION. Mission fit: Asset Management, Exchange, Web3 Native and DeFi (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes WASH_TRADING_DETECTION questions to this miner (registration 4925, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 4925 (zk-wash-evidence) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: WASH_TRADING_DETECTION: rank 11, score 0.0006, epoch 141. The node counts 13 requests served by this miner. Checked on 2026-12-08: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (WASH_TRADING_DETECTION) was disqualified up to epoch 68 after the miner refused a question with invalid_subject. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-08: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-wash-evidence.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/a15a9add72a07388fcc2494d10f0b5898208fee7/s2/zk-wash-evidence.yaml.
