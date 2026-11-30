# Bitcoin Coinbase-Proven Hashprice

Registration `74183`, slug `zk-hp-proof`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Bitcoin single-block gross expected hashprice at an exact mainnet block height, in sats per PH/s per day. Computes from the block reward and compact target. Checks header SHA256d and proof of work, an independent canonical height, serialized coinbase txid and coinbase Merkle inclusion. No exchange rate, daily average or pool payout is assumed. Unverified data is unavailable. Serves MINING_HASHPRICE_VERIFY. Mission fit: Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-metric.margyn.workers.dev/hashprice?block_height=840000" 2. Expect HTTP 200 and JSON with fields as_of, attribution, block_hash, block_height, block_reward_sats, block_time. 3. Through Telegraph the node routes MINING_HASHPRICE_VERIFY questions to this miner (registration 74183, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 74183 (zk-hp-proof) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: MINING_HASHPRICE_VERIFY: rank 9, score 0.1478, epoch 87. The node counts 2 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, block_hash, block_height, block_reward_sats, block_time. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-hp-proof.

## Where the code is

The Worker that serves this miner is `telegraph-metric`. Its bundled modules are in `../../workers/telegraph-metric/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/c951d1e0307658c83ed794a412e450376f1903e1/s2/zk-hp-proof.yaml.
