# DraftFast source-faithful writing

Registration `789430`, slug `zk-draftfast`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Formats fully specified supplied source text mechanically, preserving complete wording and punctuation. Other short writing tasks use GPT-OSS 120B through the shared Cloudflare Workers AI free allocation. Local processing is disclosed with model: null. Busy, exhausted or invalid upstream replies are explicitly unavailable and omit scored fields. Serves TEXT_GENERATION. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-drafttext.margyn.workers.dev/generate?prompt=Write+one+short+sentence+about+rain." 2. Expect HTTP 200 and JSON with fields as_of, attribution, brief, confidence, confidence_basis, intent. 3. Through Telegraph the node routes TEXT_GENERATION questions to this miner (registration 789430, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: At most one new request per 1.1 seconds per isolate. prompt must be no more than 4096 UTF-8 bytes.

## Evidence

Registration 789430 (zk-draftfast) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TEXT_GENERATION: rank 7, score 0.1331, epoch 87. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, brief, confidence, confidence_basis, intent. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-draftfast.

## Where the code is

The Worker that serves this miner is `telegraph-s2-drafttext`. Its bundled modules are in `../../workers/telegraph-s2-drafttext/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/28580d96e4fb6306b691ba75c9d3aad42fbc89b7/s2/zk-draftfast.yaml.
