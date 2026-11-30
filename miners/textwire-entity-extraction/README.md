# TextWire Entity Extraction

Registration `1900999015`, slug `textwire-entity-extraction`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Named entity extraction for a text, produced by a language model at request time. Send the text and the miner returns the people, organizations, locations and dates it names, grouped by type, with real character offsets computed against the source. The answer is produced with MiniMax under a commercial plan held by the operator, so this miner is not keyless. Serves the ENTITY_EXTRACTION intent. Serves ENTITY_EXTRACTION. Mission fit: Asset Management (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-text.margyn.workers.dev/entities" 2. Expect HTTP 200 and JSON with fields as_of, confidence, intent, summary. 3. Through Telegraph the node routes ENTITY_EXTRACTION questions to this miner (registration 1900999015, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: text is capped at 8000 characters. A single passage, not a batch.

## Evidence

Registration 1900999015 (textwire-entity-extraction) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: ENTITY_EXTRACTION: rank 6, score 0.1136, epoch 87. The node counts 3 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, confidence, intent, summary. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/textwire-entity-extraction.

## Where the code is

The Worker that serves this miner is `telegraph-text`. Its bundled modules are in `../../workers/telegraph-text/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/750c0bc0e287af2c4104c8bc56d7150042bbe3df/s2/textwire-entity-extraction.yaml.
