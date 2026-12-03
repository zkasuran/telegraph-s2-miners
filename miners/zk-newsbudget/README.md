# NewsWire Verified News Search

Registration `4963`, slug `zk-newsbudget`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Search dated reports from Global Voices, Wikinews, NASA, the European Commission, NIST and GOV.UK. Return fetched publisher quotes, original links, available bylines and source-specific licences. Verify original government publication dates before selecting up to five reports. Recent direct matches precede background mentions and explicitly dated archives. Serves NEWS_SEARCH. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-news.margyn.workers.dev/news?query=climate+change" 2. Expect HTTP 200 and JSON with fields answer, articles, as_of, attribution, brief, catalog_fallbacks. 3. Through Telegraph the node routes NEWS_SEARCH questions to this miner (registration 4963, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Search query is at most 200 Unicode characters.

## Evidence

Registration 4963 (zk-newsbudget) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: NEWS_SEARCH: rank 15, score 0.0004, epoch 108. The node counts 15 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 7 calls to it and 7 succeeded. Checked on 2026-12-03: the access link returns HTTP 200 with JSON fields answer, articles, as_of, attribution, brief, catalog_fallbacks. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-newsbudget.

## Where the code is

The Worker that serves this miner is `telegraph-news`. Its bundled modules are in `../../workers/telegraph-news/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/1cc445b473e4ff5fdc22537dfc2b56ca96cfd9ae/s2/zk-newsbudget.yaml.
