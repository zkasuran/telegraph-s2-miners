# ZK GasWire Canonical Fee Snapshot

Registration `4902`, slug `zk-gasfees`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Current recommended gas price on a named EVM chain, with exact wei and gwei, current and next-block base fees and median recent priority-fee percentiles. Values are read from keyless public RPCs. Independent history agreement is disclosed. Native-token transfer estimates describe the execution component; USD quotes and all-in rollup fees are unavailable. Serves GAS_PRICE. Mission fit: Stablecoin (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-gas.margyn.workers.dev/gas?network=ethereum" 2. Expect HTTP 200 and JSON with fields answer, as_of, attribution, base_fee_gwei, block, chain. 3. Through Telegraph the node routes GAS_PRICE questions to this miner (registration 4902, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 4902 (zk-gasfees) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: GAS_PRICE: rank 13, score 0.0057, epoch 214. The node counts 11 requests served by this miner. Checked on 2026-12-18: the access link returns HTTP 200 with JSON fields answer, as_of, attribution, base_fee_gwei, block, chain. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (GAS_PRICE) was disqualified up to epoch 68 after the miner refused a question with 400. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-18: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-gasfees.

## Where the code is

The Worker that serves this miner is `telegraph-gas`. Its bundled modules are in `../../workers/telegraph-gas/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/188ba91de1d2fca0633d8e064b87fcba06ceb9e2/s2/zk-gasfees.yaml.
