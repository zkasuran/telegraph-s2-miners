# DraftText source-faithful writing

Registration `789421`, slug `zk-drafttext`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Generates requested writing with GPT-OSS 120B through Cloudflare Workers AI's free daily allocation. Preserves supplied facts when rewriting. No API key or payment path is exposed. Failed or incomplete upstream answers are explicitly unavailable and omit scored fields. Serves TEXT_GENERATION. Mission fit: Personal Agent (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-drafttext.margyn.workers.dev/generate?prompt=Write+one+short+sentence+about+rain." 2. Expect HTTP 200 and JSON with fields as_of, attribution, brief, confidence, confidence_basis, intent. 3. Through Telegraph the node routes TEXT_GENERATION questions to this miner (registration 789421, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Conservative cap of 20 new calls per day; shared free-account capacity can be exhausted earlier. At most one new request per 1.1 seconds per isolate.

## Evidence

Registration 789421 (zk-drafttext) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: TEXT_GENERATION: rank 4, score 0.1341, epoch 87. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, brief, confidence, confidence_basis, intent. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-drafttext.

## Where the code is

The Worker that serves this miner is `telegraph-s2-drafttext`. Its bundled modules are in `../../workers/telegraph-s2-drafttext/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/9e3321137e046eae18a8dec7e77168a88ade8d54/s2/zk-drafttext.yaml.
