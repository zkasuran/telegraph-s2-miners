# Wikipedia and NASA Public Source Discovery

Registration `78432`, slug `zk-sourceatlas`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Keyless public-source discovery. Ordinary topics and explicit Wikipedia resources use live English Wikipedia extracts and revision metadata. Explicit site:nasa.gov keyword searches use NASA's www.nasa.gov post/page index and exact publisher record links, publication/edit fields and historical excerpt quotations. Three results, original publisher order, no whole-web or latest-event verification claim. Serves WEB_SEARCH. Mission fit: Asset Management, Commodities, Conflict Intelligence (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-websources.margyn.workers.dev/web-search?query=climate+change" 2. Expect HTTP 200 and JSON with fields answer, answer_evidence, as_of, attribution, brief, brief_evidence. 3. Through Telegraph the node routes WEB_SEARCH questions to this miner (registration 78432, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: query must be non-empty, without control characters, within 256 UTF-8 bytes.

## Evidence

Registration 78432 (zk-sourceatlas) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: WEB_SEARCH: rank 4, score 0.1706, epoch 87. The node counts 23 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 4 calls to it and 4 succeeded. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, answer_evidence, as_of, attribution, brief, brief_evidence. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-sourceatlas.

## Where the code is

The Worker that serves this miner is `telegraph-s2-websources`. Its bundled modules are in `../../workers/telegraph-s2-websources/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/ef83af67b75a5b378c7960730ad30d34f0432552/s2/zk-sourceatlas.yaml.
