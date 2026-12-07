# NewsWire Top Headlines

Registration `5398`, slug `newswire-headlines`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Top current news headlines for a topic or category, read live from Google News RSS at request time. Name a topic such as bitcoin, ai or elections and it returns the single leading headline in one sentence, then the top five with source and publish date. With no topic it falls back to the Google News top-stories feed. No API key, nothing cached that can go stale. Serves NEWS_HEADLINES. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-news.margyn.workers.dev/headlines?topic=technology" 2. Expect HTTP 200 and JSON with fields articles, as_of, attribution, confidence, coverage, headline. 3. Through Telegraph the node routes NEWS_HEADLINES questions to this miner (registration 5398, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: topic is a subject or category such as bitcoin, technology or "world news". A whole question is accepted too. An empty topic returns top stories.

## Evidence

Registration 5398 (newswire-headlines) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: NEWS_HEADLINES: rank 14, score 0.0046, epoch 137. The node counts 1 requests served by this miner. Checked on 2026-12-07: the access link returns HTTP 200 with JSON fields articles, as_of, attribution, confidence, coverage, headline. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/newswire-headlines.

## Where the code is

The Worker that serves this miner is `telegraph-news`. Its bundled modules are in `../../workers/telegraph-news/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://gateway.pinata.cloud/ipfs/QmezW3wHpNXhrzRg79CQDmYhrckxZq8DyfBLSTvypPGQ2c.
