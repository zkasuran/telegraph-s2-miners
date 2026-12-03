# VisionWire Satellite Imagery Analysis

Registration `4442`, slug `visionwire-satellite-imagery`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Describe what a satellite or aerial image shows: land use, vegetation, water, built structures, roads and any visible change, construction or damage. Send the image URL or the whole question. The miner answers the specific question and states that quantitative indices need multi-band data a single visible-light image does not carry. Serves SATELLITE_IMAGERY_ANALYSIS. Mission fit: Autonomous Systems, Conflict Intelligence, Resources and Agriculture (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-vision.margyn.workers.dev/satellite?image_url=https%3A%2F%2Fupload.wikimedia.org%2Fwikipedia%2Fcommons%2Fthumb%2F4%2F47%2FPNG_transparency_demonstration_1.png%2F280px-PNG_transparency_demonstration_1.png" 2. Expect HTTP 200 and JSON with fields as_of, confidence, detail, intent, media_url, summary. 3. Through Telegraph the node routes SATELLITE_IMAGERY_ANALYSIS questions to this miner (registration 4442, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: image_url is a public URL to the satellite or aerial image. A whole question carrying the URL is accepted too.

## Evidence

Registration 4442 (visionwire-satellite-imagery) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SATELLITE_IMAGERY_ANALYSIS: rank 13, score 0.0359, epoch 108. The node counts 1 requests served by this miner. Checked on 2026-12-03: the access link returns HTTP 200 with JSON fields as_of, confidence, detail, intent, media_url, summary. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/visionwire-satellite-imagery.

## Where the code is

The Worker that serves this miner is `telegraph-vision`. Its bundled modules are in `../../workers/telegraph-vision/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/master/visionwire-satellite-imagery.yaml.
