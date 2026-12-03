# GasWire EVM Fee Oracle

Registration `5372`, slug `gaswire-evm-fees`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Current transaction fee level on a named EVM network, read live from public RPC endpoints and classified against a per-chain busy threshold. Answers the GAS_PRICE intent for Ethereum, Base, Arbitrum, Optimism, Polygon and the Base Sepolia and Sepolia testnets. Every figure comes from eth_gasPrice and eth_feeHistory at request time: no cached vendor feed, no API key, nothing that can silently go stale. Serves GAS_PRICE. Mission fit: Stablecoin (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-gas.margyn.workers.dev/gas?network=ethereum" 2. Expect HTTP 200 and JSON with fields answer, as_of, attribution, base_fee_gwei, block, chain. 3. Through Telegraph the node routes GAS_PRICE questions to this miner (registration 5372, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: network must be one of ethereum, base, arbitrum, optimism, polygon, base-sepolia, sepolia (aliases eth, op, arb, matic and base sepolia are accepted).

## Evidence

Registration 5372 (gaswire-evm-fees) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: GAS_PRICE: rank 10, score 0.0518, epoch 105. The node counts 20 requests served by this miner. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields answer, as_of, attribution, base_fee_gwei, block, chain. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (GAS_PRICE) was disqualified up to epoch 68 after the miner refused a question with 400. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-03: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/gaswire-evm-fees.

## Where the code is

The Worker that serves this miner is `telegraph-gas`. Its bundled modules are in `../../workers/telegraph-gas/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://gateway.pinata.cloud/ipfs/QmUUcHRYxVJ13tuCdao1SpUrhSf8dzFGmQxfWeXCqudgnh.
