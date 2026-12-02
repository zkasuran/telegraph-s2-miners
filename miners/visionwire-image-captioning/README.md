# VisionWire Image Captioning

Registration `4439`, slug `visionwire-image-captioning`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Generate a concise descriptive alt-text caption of the primary subjects and the scene in an attached image. Send the image URL or the whole question. The answer is produced with MiniMax (MiniMax-M3.1-Flash-Preview), a multimodal model, under a commercial plan held by the operator, so this miner is not keyless. It reads the attached media and returns a genuine analysis with a calibrated confidence and an honest hedge. Serves IMAGE_CAPTIONING. Mission fit: Autonomous Systems, Conflict Intelligence, Consumer Platform (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-vision.margyn.workers.dev/caption?image_url=https%3A%2F%2Fupload.wikimedia.org%2Fwikipedia%2Fcommons%2Fthumb%2F4%2F47%2FPNG_transparency_demonstration_1.png%2F280px-PNG_transparency_demonstration_1.png" 2. Expect HTTP 200 and JSON with fields analysis_method, as_of, attribution, caption, image_license, image_license_url. 3. Through Telegraph the node routes IMAGE_CAPTIONING questions to this miner (registration 4439, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: image_url is a public URL to the image. A whole question carrying the URL is accepted too.

## Evidence

Registration 4439 (visionwire-image-captioning) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: IMAGE_CAPTIONING: rank 4, score 0.9684, epoch 104. The node counts 3 requests served by this miner. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields analysis_method, as_of, attribution, caption, image_license, image_license_url. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/visionwire-image-captioning.

## Where the code is

The Worker that serves this miner is `telegraph-vision`. Its bundled modules are in `../../workers/telegraph-vision/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/visionwire-image-captioning.yaml.
