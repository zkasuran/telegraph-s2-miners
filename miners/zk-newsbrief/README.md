# ZK Licensed News Headlines

Registration `730281`, slug `zk-newsbrief`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Dated headlines for a topic or region from licensed Global Voices, NASA, European Commission and NIST public feeds. At most three RSS pages each for Global Voices and NASA. Default publication window is the past 14 days; explicit today requests use UTC today. No unrelated fallback or invented news. Serves NEWS_HEADLINES. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-news.margyn.workers.dev/headlines?topic=technology" 2. Expect HTTP 200 and JSON with fields articles, as_of, attribution, confidence, coverage, headline. 3. Through Telegraph the node routes NEWS_HEADLINES questions to this miner (registration 730281, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Topic or region must be at most 120 characters.

## Evidence

Registration 730281 (zk-newsbrief) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: NEWS_HEADLINES: rank 9, score 0.147, epoch 87. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields articles, as_of, attribution, confidence, coverage, headline. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-newsbrief.

## Where the code is

The Worker that serves this miner is `telegraph-news`. Its bundled modules are in `../../workers/telegraph-news/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/6a9c1afa3ec23344834cd74ee38a8681e5eed771/s2/zk-newsbrief.yaml.
