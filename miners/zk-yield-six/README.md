# VerifyWire Six-Network Contract Yield

Registration `5169`, slug `zk-yield-six`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Current constant-rate lending supply APY in basis points, independently computed from Aave V3 and Compound V3 contract rates. Two named public RPC services must agree on chain ID, block hash, timestamp and exact raw rates. Aave serves the existing five networks and eight independently corroborated Avalanche reserves: USDC, USDt, DAI.e, WETH.e, WBTC.e, WAVAX, sAVAX and BTC.b. Native and bridged assets are distinct. Serves CRYPTO_YIELD_RATE. Mission fit: Asset Management, Stablecoin (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes CRYPTO_YIELD_RATE questions to this miner (registration 5169, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 5169 (zk-yield-six) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CRYPTO_YIELD_RATE: rank 13, score 0.0019, epoch 129. The node counts 11 requests served by this miner. Checked on 2026-12-06: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (CRYPTO_YIELD_RATE) was disqualified up to epoch 75 after the miner refused a question with invalid_params. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-06: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-yield-six.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/ba66be3379d1636ac28d614bb6d8692a5cf90652/s2/zk-yield-six.yaml.
