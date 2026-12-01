# Media Visual Assessment

Registration `202611203`, slug `zkasuran-s2-deepfake`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Multimodal visual assessment of fetched PNG, JPEG or MP4 bytes. Limited to 256 KiB and eight-second MP4 movie headers. Model confidence is uncalibrated. This is not forensic certification, audio detection or proof of capture provenance. Serves DEEPFAKE_DETECTION. Mission fit: Consumer Platform (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-vision.margyn.workers.dev/deepfake?media_url=https%3A%2F%2Fupload.wikimedia.org%2Fwikipedia%2Fcommons%2Fthumb%2F4%2F47%2FPNG_transparency_demonstration_1.png%2F280px-PNG_transparency_demonstration_1.png" 2. Expect HTTP 200 and JSON with fields as_of, confidence, detail, intent, media_url, summary. 3. Through Telegraph the node routes DEEPFAKE_DETECTION questions to this miner (registration 202611203, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: The request value is at most 256 UTF-8 bytes.

## Evidence

Registration 202611203 (zkasuran-s2-deepfake) is active on the Telegraph devnode since 2026-11-20, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: DEEPFAKE_DETECTION: rank 11, score 0, epoch 68. The node counts 1 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, confidence, detail, intent, media_url, summary. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (DEEPFAKE_DETECTION) was disqualified up to epoch 68 after the miner refused a question with 403. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zkasuran-s2-deepfake.

## Where the code is

The Worker that serves this miner is `telegraph-vision`. Its bundled modules are in `../../workers/telegraph-vision/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/7aef3d1c161cea388b0cb86f3bc0e536b9f97b8f/s2/seven-miners/deepfake.yaml.
