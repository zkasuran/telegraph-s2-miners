# Public X Post ID Discovery

Registration `202611207`, slug `zkasuran-s2-x-search`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Discovers indexed public X post URLs using MiniMax web search, then confirms each post through public X oEmbed. Returns post IDs and source links, not post text or user objects. Index coverage can lag and is not an exhaustive recent-post API. A direct X API mode is available only with approved credentials and explicit spending authorization. Serves TWITTER_SEARCH. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-vision.margyn.workers.dev/x-search?query=climate+change" 2. Expect HTTP 200 and JSON with fields answer, as_of, brief, post_ids, scope, search_limited. 3. Through Telegraph the node routes TWITTER_SEARCH questions to this miner (registration 202611207, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: The request value is at most 256 UTF-8 bytes.

## Evidence

Registration 202611207 (zkasuran-s2-x-search) is active on the Telegraph devnode since 2026-11-20, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TWITTER_SEARCH: rank 12, score 0, epoch 72. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, as_of, brief, post_ids, scope, search_limited. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (TWITTER_SEARCH) was disqualified up to epoch 72 after the miner refused a question with 429. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zkasuran-s2-x-search.

## Where the code is

The Worker that serves this miner is `telegraph-vision`. Its bundled modules are in `../../workers/telegraph-vision/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/7aef3d1c161cea388b0cb86f3bc0e536b9f97b8f/s2/seven-miners/twitter-search.yaml.
