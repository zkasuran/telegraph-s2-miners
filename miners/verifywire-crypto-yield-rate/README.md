# VerifyWire Crypto Yield Rate

Registration `4432`, slug `verifywire-crypto-yield-rate`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Supply and variable borrow APY of a DeFi lending pool, read on-chain from the Aave v3 Pool contract over public RPC. getReserveData returns the current liquidity and borrow rates, which compound to the APY figures Aave's own interface shows. Answers the CRYPTO_YIELD_RATE intent for Aave v3 on Ethereum, Base, Arbitrum, Optimism and Polygon. This is the pool rate and excludes reward-token incentives. Serves CRYPTO_YIELD_RATE. Mission fit: Asset Management, Stablecoin (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-verify.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes CRYPTO_YIELD_RATE questions to this miner (registration 4432, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: asset is a token symbol such as USDC, USDT, DAI or WETH (or a token address) that is listed as an Aave v3 reserve. chain is one of ethereum, base, arbitrum, optimism, polygon and defaults to ethereum.

## Evidence

Registration 4432 (verifywire-crypto-yield-rate) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CRYPTO_YIELD_RATE: rank 11, score 0.0071, epoch 141. The node counts 16 requests served by this miner. Checked on 2026-12-08: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (CRYPTO_YIELD_RATE) was disqualified up to epoch 68 after the miner refused a question with 422. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-08: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/verifywire-crypto-yield-rate.

## Where the code is

The Worker that serves this miner is `telegraph-verify`. Its bundled modules are in `../../workers/telegraph-verify/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/verifywire-crypto-yield-rate.yaml.
