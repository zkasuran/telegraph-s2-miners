# Revision-linked Wikipedia Source Search

Registration `78221`, slug `zk-websources`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Keyless English Wikipedia source discovery with live article extracts, URLs and revision metadata. Uses one grouped MediaWiki search call and preserves its relevance order. Covers public-source topic searches, with a clear single-publisher limit and no claim of latest-event verification. Serves WEB_SEARCH. Mission fit: Asset Management, Commodities, Conflict Intelligence (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-websources.margyn.workers.dev/web-search?query=climate+change" 2. Expect HTTP 200 and JSON with fields answer, answer_evidence, as_of, attribution, brief, brief_evidence. 3. Through Telegraph the node routes WEB_SEARCH questions to this miner (registration 78221, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: query must be non-empty, contain no control characters and fit in 256 UTF-8 bytes.

## Evidence

Registration 78221 (zk-websources) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: WEB_SEARCH: rank 5, score 0.1705, epoch 87. The node counts 256 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields answer, answer_evidence, as_of, attribution, brief, brief_evidence. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-websources.

## Where the code is

The Worker that serves this miner is `telegraph-s2-websources`. Its bundled modules are in `../../workers/telegraph-s2-websources/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/3d78636aefbc9037231238cec198392eb4c3177a/s2/zk-websources.yaml.
