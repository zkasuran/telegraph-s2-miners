# VisionWire Media Forensic Verify

Registration `1900999001`, slug `visionwire-media-forensic`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Run a forensic analysis of an attached image or video for manipulation: generative artifacts, splices and composited regions. The miner states plainly that this is a visual pass and that container EXIF and metadata fields are not inspected, so metadata consistency is reported as not verified rather than guessed. Serves MEDIA_FORENSIC_VERIFY. Mission fit: Conflict Intelligence, Consumer Platform (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-vision.margyn.workers.dev/media-forensic" 2. Expect HTTP 200 and JSON with fields analysis_method, as_of, confidence, confidence_basis, findings, intent. 3. Through Telegraph the node routes MEDIA_FORENSIC_VERIFY questions to this miner (registration 1900999001, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: media_url is a public URL to the image or video. A whole question carrying the URL is accepted too.

## Evidence

Registration 1900999001 (visionwire-media-forensic) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: MEDIA_FORENSIC_VERIFY: rank 3, score 0.1466, epoch 87. The node counts 1 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields analysis_method, as_of, confidence, confidence_basis, findings, intent. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/visionwire-media-forensic.

## Where the code is

The Worker that serves this miner is `telegraph-vision`. Its bundled modules are in `../../workers/telegraph-vision/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/cb4a39b04e61ab2e1a9414eaf97e5e1d20c2f6cf/s2/visionwire-media-forensic.yaml.
