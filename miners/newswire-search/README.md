# NewsWire News Search

Registration `5399`, slug `newswire-search`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

The most relevant recent article for a search query, read live at request time. Google News RSS search is the primary source and the HackerNews Algolia API is a tech fallback when Google News returns nothing. It returns the top match in one sentence, then the top five results with source, link and date. No API key, nothing cached that can go stale. Serves NEWS_SEARCH. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-news.margyn.workers.dev/news?query=climate+change" 2. Expect HTTP 200 and JSON with fields answer, articles, as_of, attribution, brief, catalog_fallbacks. 3. Through Telegraph the node routes NEWS_SEARCH questions to this miner (registration 5399, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: query is a search phrase such as "ai regulation" or "opensource funding". A whole question is accepted too. An empty query defaults to technology.

## Evidence

Registration 5399 (newswire-search) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: NEWS_SEARCH: rank 14, score 0.0004, epoch 108. The node counts 429 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 26 calls to it and 26 succeeded. Checked on 2026-12-03: the access link returns HTTP 200 with JSON fields answer, articles, as_of, attribution, brief, catalog_fallbacks. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/newswire-search.

## Where the code is

The Worker that serves this miner is `telegraph-news`. Its bundled modules are in `../../workers/telegraph-news/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://gateway.pinata.cloud/ipfs/QmU72P1SMK5xZZiK736pppv1FdhY2oMGve2K758Aox4WqZ.
