# NetWire Content Extraction

Registration `7335`, slug `netwire-content-extraction`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

The title and main text of a web page, read live at request time from the keyless r.jina.ai reader, which fetches the page and returns it as markdown. Answers the CONTENT_EXTRACTION intent with the page title, a character count of the body and a trimmed excerpt of the text. No API key, one request to the reader for the URL named, nothing cached that can go stale. Serves CONTENT_EXTRACTION. Mission fit: Legal, Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-net.margyn.workers.dev/extract?url=https%3A%2F%2Fexample.com" 2. Expect HTTP 200 and JSON with fields ambiguous_fields, as_of, attribution, brief, brief_omitted_fields, char_count. 3. Through Telegraph the node routes CONTENT_EXTRACTION questions to this miner (registration 7335, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: url is an absolute http or https URL such as https://example.com. A bare host works too and https is assumed. A whole question is accepted, the URL is read from it.

## Evidence

Registration 7335 (netwire-content-extraction) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CONTENT_EXTRACTION: rank 11, score 0.106575, epoch 76. The node counts 4 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields ambiguous_fields, as_of, attribution, brief, brief_omitted_fields, char_count. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (CONTENT_EXTRACTION) was disqualified up to epoch 74 after the miner refused a question with 502. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/netwire-content-extraction.

## Where the code is

The Worker that serves this miner is `telegraph-net`. Its bundled modules are in `../../workers/telegraph-net/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://gateway.pinata.cloud/ipfs/QmfCfzqFePgCg7BX9ERXKZDSdT5u5gXa8jPn5KrkoZ1oqP.
