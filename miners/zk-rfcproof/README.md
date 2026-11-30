# RFCProof Text Provenance

Registration `731294`, slug `zk-rfcproof`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Independently sourced RFC Editor quotation verification. Matches the whole supplied passage against unmodified published IETF RFC text and an independently fetched byte-identical HJP mirror. Reports evidence-scoped wording authenticity and abstains from unsupported authorship, originality, AI detection and attribution judgments. Serves TEXT_AUTHENTICITY_CHECK. Mission fit: Consumer Platform (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-rfcproof.margyn.workers.dev/authenticity?text=The+quick+brown+fox+jumps+over+the+lazy+dog.+It+then+ran+across+the+field+and+rested+under+a+tree." 2. Expect HTTP 200 and JSON with fields as_of, checked_at, confidence, confidence_scope, corpus_size, intent. 3. Through Telegraph the node routes TEXT_AUTHENTICITY_CHECK questions to this miner (registration 731294, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: One text passage or complete quotation question; maximum 8000 characters.

## Evidence

Registration 731294 (zk-rfcproof) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TEXT_AUTHENTICITY_CHECK: rank 8, score 0.1742, epoch 87. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, checked_at, confidence, confidence_scope, corpus_size, intent. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-rfcproof.

## Where the code is

The Worker that serves this miner is `telegraph-s2-rfcproof`. Its bundled modules are in `../../workers/telegraph-s2-rfcproof/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/9a46e48ce72fb367e243de53356a164e597ffb02/s2/zk-rfcproof.yaml.
