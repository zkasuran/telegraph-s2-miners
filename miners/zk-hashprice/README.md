# Bitcoin Block Hashprice

Registration `71083`, slug `zk-hashprice`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Computes Bitcoin gross expected hashprice at an exact block height in sats per PH/s per day. Reads keyless public block facts from mempool.space and verifies the block header, proof-of-work target and difficulty before answering. Shows the reward, subsidy, fees and formula for audit; no historical USD exchange rate is assumed. Serves MINING_HASHPRICE_VERIFY. Mission fit: Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-hashprice.margyn.workers.dev/hashprice?block_height=840000" 2. Expect HTTP 200 and JSON with fields as_of, attribution, block_hash, block_height, block_reward_sats, block_time. 3. Through Telegraph the node routes MINING_HASHPRICE_VERIFY questions to this miner (registration 71083, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Bitcoin block_height must be an integer from 0 to 100000000; the exact block must exist and its result must fit the intent range.

## Evidence

Registration 71083 (zk-hashprice) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: MINING_HASHPRICE_VERIFY: rank 11, score 0.1448, epoch 87. The node counts 335 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 7 calls to it and 6 succeeded. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, block_hash, block_height, block_reward_sats, block_time. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-hashprice.

## Where the code is

The Worker that serves this miner is `telegraph-s2-hashprice`. Its bundled modules are in `../../workers/telegraph-s2-hashprice/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/91525904fb4095433a2f4b28f07a6fb50af5fc24/s2/zk-hashprice.yaml.
