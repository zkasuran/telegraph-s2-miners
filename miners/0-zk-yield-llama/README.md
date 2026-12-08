# DeFi pool APY from DefiLlama

Registration `6342`, slug `0-zk-yield-llama`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Current APY and TVL of a DeFi pool named by project, asset and chain, from the DefiLlama yields index (15,000 pools: lending, staking, liquidity). Matches the highest-TVL pool when several share the name. Mechanism questions are answered by a language model. Serves CRYPTO_YIELD_RATE. Mission fit: Asset Management, Stablecoin (listed intent). Single-source miner: it reads exactly one public source, so that every source family has a miner on the intents the node scores against a reference value. Details in mix/README.md.

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/yield?chain=ethereum&project=aave-v3&prompt=Write+one+short+sentence+about+rain.&query=climate+change&symbol=BTC" 2. Expect HTTP 200 and JSON with fields answer, apy_base_percent, apy_mean_30d_percent, apy_percent, apy_reward_percent, as_of. 3. Through Telegraph the node routes CRYPTO_YIELD_RATE questions to this miner (registration 6342, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6342 (0-zk-yield-llama) is active on the Telegraph devnode since 2026-12-05, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CRYPTO_YIELD_RATE: rank 11, score 0.0017, epoch 136. The node counts 24 requests served by this miner. Checked on 2026-12-08: the access link returns HTTP 200 with JSON fields answer, apy_base_percent, apy_mean_30d_percent, apy_percent, apy_reward_percent, as_of. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/0-zk-yield-llama.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/f7c3770f9df7b15838776a3633519e9513eb8b40/answers/descriptors/0-zk-yield-llama.yaml.
