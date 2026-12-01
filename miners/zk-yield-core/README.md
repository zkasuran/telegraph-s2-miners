# VerifyWire Verified Lending Yield

Registration `795372`, slug `zk-yield-core`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Supply APY in basis points from Aave V3 and Compound V3 public contract view calls. Two independent RPC providers must agree on the raw rates at one pinned current block. Annualized constant-rate pool interest excludes reward-token incentives. Aave serves Ethereum, Base, Arbitrum, Optimism and Polygon. Serves CRYPTO_YIELD_RATE. Mission fit: Asset Management, Stablecoin (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes CRYPTO_YIELD_RATE questions to this miner (registration 795372, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 795372 (zk-yield-core) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CRYPTO_YIELD_RATE: rank 14, score 0, epoch 75. The node counts 4 requests served by this miner. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (CRYPTO_YIELD_RATE) was disqualified up to epoch 75 after the miner refused a question with invalid_params. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-yield-core.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/5d897f7495a709a08ba11232034c37be488d4040/s2/zk-yield-core.yaml.
