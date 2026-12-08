# Image captions and alt text

Registration `4439`, slug `visionwire-image-captioning`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Writes captions and alt text from the pixels of an image URL with a vision model. It verifies the file against an expected SHA-256 when one is given. Serves IMAGE_CAPTIONING. Mission fit: Autonomous Systems, Conflict Intelligence, Consumer Platform (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/caption?image_url=https%3A%2F%2Fupload.wikimedia.org%2Fwikipedia%2Fcommons%2Fthumb%2F4%2F47%2FPNG_transparency_demonstration_1.png%2F280px-PNG_transparency_demonstration_1.png" 2. Expect HTTP 200 and JSON with fields analysis_method, as_of, attribution, caption, image_license, image_license_url. 3. Through Telegraph the node routes IMAGE_CAPTIONING questions to this miner (registration 4439, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 4439 (visionwire-image-captioning) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: IMAGE_CAPTIONING: rank 1, score 0.9926, epoch 142. The node counts 3 requests served by this miner. Checked on 2026-12-08: the access link returns HTTP 200 with JSON fields analysis_method, as_of, attribution, caption, image_license, image_license_url. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/visionwire-image-captioning.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/visionwire-image-captioning.yaml.
