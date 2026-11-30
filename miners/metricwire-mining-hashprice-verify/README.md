# MetricWire Mining Hashprice Verify

Registration `1900999013`, slug `metricwire-mining-hashprice-verify`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Bitcoin hashprice, the daily USD revenue per unit of hashrate. It is derived from live public Bitcoin network stats (mempool.space, with blockstream.info as a fallback) and the Kraken BTC price: daily network revenue, the block subsidy plus fees over the last 144 blocks, times the BTC price, divided by the network hashrate. The hashprice is reported per TH/s and per PH/s per day, with the hashrate, difficulty and BTC price. Serves MINING_HASHPRICE_VERIFY. Mission fit: Mining and Power (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-metric.margyn.workers.dev/hashprice" 2. Expect HTTP 200 and JSON with fields as_of, attribution, block_hash, block_height, block_reward_sats, block_time. 3. Through Telegraph the node routes MINING_HASHPRICE_VERIFY questions to this miner (registration 1900999013, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: No parameter is required. The hashprice is a single network-wide figure for Bitcoin, derived live. A whole question is accepted and ignored beyond confirming it asks about Bitcoin hashprice.

## Evidence

Registration 1900999013 (metricwire-mining-hashprice-verify) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: MINING_HASHPRICE_VERIFY: rank 10, score 0.1478, epoch 87. The node counts 44 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, block_hash, block_height, block_reward_sats, block_time. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/metricwire-mining-hashprice-verify.

## Where the code is

The Worker that serves this miner is `telegraph-metric`. Its bundled modules are in `../../workers/telegraph-metric/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/0cdd93280cd187a5aeb54f669df448f9b6ef8be7/s2/metricwire-mining-hashprice-verify.yaml.
