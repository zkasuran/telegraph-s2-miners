# ETH to USDC execution route

Registration `5227`, slug `zk-routeflex`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Prices selling ETH for USDC on Ethereum mainnet at the requested size from ParaSwap, KyberSwap and the Uniswap V3 QuoterV2, names the best venue and reports the amount out and the price impact. Serves OPTIMAL_EXECUTION_ROUTE. Mission fit: Web3 Native and DeFi (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/route?pair=ETH%2FUSDC" 2. Expect HTTP 200 and JSON with fields amount_out, answer, as_of, block_hash, block_number, confirmed_sources. 3. Through Telegraph the node routes OPTIMAL_EXECUTION_ROUTE questions to this miner (registration 5227, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 5227 (zk-routeflex) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: OPTIMAL_EXECUTION_ROUTE: rank 10, score 0.0027, epoch 199. The node counts 21 requests served by this miner. Checked on 2026-12-16: the access link returns HTTP 200 with JSON fields amount_out, answer, as_of, block_hash, block_number, confirmed_sources. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-routeflex.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/zk-routeflex.yaml.
