# ZK Literal Document Extraction

Registration `731403`, slug `zk-extract-g4`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Extract literal requested fields from text, HTML, JSON, XML/Atom, CSV/TSV, Markdown or an explicit public HTTP(S) document URL. HTML heading, table and preformatted-code collections preserve source order; code preserves whitespace. JSON dot paths, wildcard paths and RFC6901 pointers are supported. Every value has source evidence. Missing and ambiguous scalar fields remain null. Serves CONTENT_EXTRACTION. Mission fit: Legal, Personal Agent (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-net.margyn.workers.dev/extract" 2. Expect HTTP 200 and JSON with fields ambiguous_fields, as_of, attribution, brief, brief_omitted_fields, char_count. 3. Through Telegraph the node routes CONTENT_EXTRACTION questions to this miner (registration 731403, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 731403 (zk-extract-g4) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CONTENT_EXTRACTION: rank 5, score 0.1533, epoch 86. The node counts 24 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields ambiguous_fields, as_of, attribution, brief, brief_omitted_fields, char_count. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-extract-g4.

## Where the code is

The Worker that serves this miner is `telegraph-net`. Its bundled modules are in `../../workers/telegraph-net/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/8943f921688caddb529db270653f1dcdf87df3d1/s2/zk-extract-g4.yaml.
