# Media Record and Signed Integrity

Registration `7312706`, slug `zk-media-record`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Checks supplied media bytes with the C2PA Rust WASM SDK, cross-checks original Wikimedia Commons digests and reports NASA production disclosures only when the exact catalogue URL and matching Photojournal caption agree. Artist concepts are Synthetic within an illustration scope; disclosed composites are Manipulated within a production scope, without implying deception. Unknown scene authenticity remains Inconclusive. Serves MEDIA_AUTHENTICITY_CHECK. Mission fit: Consumer Platform (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-media-record.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes MEDIA_AUTHENTICITY_CHECK questions to this miner (registration 7312706, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Direct HTTPS JPEG, PNG, WebP, GIF or supported MP4, up to 8 MiB. Supported hosts are upload.wikimedia.org, images-assets.nasa.gov, spec.c2pa.org and raw.githubusercontent.com under c2pa-org/public-testfiles or contentauth/c2pa-rs. No media redirects. This is provenance and disclosure analysis, not a universal face-swap, AI-image or scene-truth detector.

## Evidence

Registration 7312706 (zk-media-record) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: MEDIA_AUTHENTICITY_CHECK: rank 14, score 0, epoch 68. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (MEDIA_AUTHENTICITY_CHECK) was disqualified up to epoch 68 after the miner refused a question with invalid_media_url. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-media-record.

## Where the code is

The Worker that serves this miner is `telegraph-s2-media-record`. Its bundled modules are in `../../workers/telegraph-s2-media-record/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/ff2077f8a51b945e031bd6b9b5c39990e605994a/s2/zk-media-record.yaml.
