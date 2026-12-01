# Short Video Visual Assessment

Registration `202611204`, slug `zkasuran-s2-video-check`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Multimodal assessment of fetched short MP4 bytes, sampled at one frame per second. At most 256 KiB and eight seconds in the movie header. Audio and forensic provenance are not evaluated; model confidence is uncalibrated. Serves VIDEO_VERIFICATION. Mission fit: Consumer Platform (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-vision.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes VIDEO_VERIFICATION questions to this miner (registration 202611204, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: The request value is at most 256 UTF-8 bytes.

## Evidence

Registration 202611204 (zkasuran-s2-video-check) is active on the Telegraph devnode since 2026-11-20, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: VIDEO_VERIFICATION: rank 12, score 0, epoch 68. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (VIDEO_VERIFICATION) was disqualified up to epoch 68 after the miner refused a question with 403. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zkasuran-s2-video-check.

## Where the code is

The Worker that serves this miner is `telegraph-vision`. Its bundled modules are in `../../workers/telegraph-vision/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/7aef3d1c161cea388b0cb86f3bc0e536b9f97b8f/s2/seven-miners/video-verification.yaml.
