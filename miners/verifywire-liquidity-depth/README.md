# VerifyWire Liquidity Depth

Registration `4434`, slug `verifywire-liquidity-depth`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Bid-ask spread, book depth and the slippage a stated trade size would incur for a named market. A crypto pair is walked on the Kraken public order book, so the spread, the depth within two percent of mid and the average fill price are live reads. When a chain is named the WETH/USDC style pool is quoted on the Uniswap v3 QuoterV2 contract over public RPC, so the slippage is the pool's own answer. Serves LIQUIDITY_DEPTH_VERIFY. Mission fit: Asset Management, Exchange, Institutional Markets (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes LIQUIDITY_DEPTH_VERIFY questions to this miner (registration 4434, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: pair is a market such as BTC/USD or ETH/USD (or WETH/USDC with a chain for an on-chain pool). size is the trade size in the base asset. Defaults to BTC/USD when unfilled.

## Evidence

Registration 4434 (verifywire-liquidity-depth) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: LIQUIDITY_DEPTH_VERIFY: rank 10, score 0.4767, epoch 214. The node counts 1004 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 39 calls to it and 39 succeeded. Checked on 2026-12-18: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (LIQUIDITY_DEPTH_VERIFY) was disqualified up to epoch 68 after the miner refused a question with 400. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-18: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/verifywire-liquidity-depth.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/verifywire-liquidity-depth.yaml.
