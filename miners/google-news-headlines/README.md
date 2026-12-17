# News search from Google News

Registration `6372`, slug `google-news-headlines`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Finds the latest news on a topic, entity or event from Google News RSS and summarises the headlines with their outlets and dates without adding claims of its own. Serves NEWS_SEARCH. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers-p2.vercel.app/news?prompt=Write+one+short+sentence+about+rain.&query=climate+change" 2. Expect HTTP 200 and JSON with fields ai_generated, answer, as_of, brief, confidence, found. 3. Through Telegraph the node routes NEWS_SEARCH questions to this miner (registration 6372, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 6372 (google-news-headlines) is active on the Telegraph devnode since 2026-12-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: NEWS_SEARCH: rank 15, score 0.0003, epoch 208. The node counts 1 requests served by this miner. Checked on 2026-12-17: the access link returns HTTP 200 with JSON fields ai_generated, answer, as_of, brief, confidence, found. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/google-news-headlines.

## Where the code is

The Worker that serves this miner is `telegraph-answers-p2`. Its bundled modules are in `../../workers/telegraph-answers-p2/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://telegraph-answers-p2.vercel.app/d/google-news-headlines.yaml.
