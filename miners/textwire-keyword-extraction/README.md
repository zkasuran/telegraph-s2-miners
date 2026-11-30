# TextWire Keyword Extraction

Registration `1900999017`, slug `textwire-keyword-extraction`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Representative topical keywords and keyphrases for a body of text, produced by a language model at request time. Send the text and the miner returns a comma separated list of the eight to fifteen most central terms, ordered by importance. The answer is produced with MiniMax under a commercial plan held by the operator, so this miner is not keyless. Serves the KEYWORD_EXTRACTION intent. Serves KEYWORD_EXTRACTION. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-text.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes KEYWORD_EXTRACTION questions to this miner (registration 1900999017, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: text is capped at 8000 characters. A single passage, not a batch.

## Evidence

Registration 1900999017 (textwire-keyword-extraction) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: KEYWORD_EXTRACTION: rank 9, score 0.1126, epoch 87. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/textwire-keyword-extraction.

## Where the code is

The Worker that serves this miner is `telegraph-text`. Its bundled modules are in `../../workers/telegraph-text/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/d5252526815bc558b87a20c62eefcb272ddc3f5f/s2/textwire-keyword-extraction.yaml.
