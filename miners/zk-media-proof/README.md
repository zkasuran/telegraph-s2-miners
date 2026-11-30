# Media Provenance Evidence and Integrity

Registration `7312723`, slug `zk-media-proof`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Fetches supported media bytes and reports verified C2PA signature, signed asset-binding and assertion-hash outcomes, with independent source-catalog identity checks and explicit scene-authenticity uncertainty. The primary answer is the evidence-backed summary. Serves MEDIA_AUTHENTICITY_CHECK. Mission fit: Consumer Platform (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-media-origin.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes MEDIA_AUTHENTICITY_CHECK questions to this miner (registration 7312723, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: media_url is at most 2048 characters; media downloads are bounded to 8 MiB.

## Evidence

Registration 7312723 (zk-media-proof) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: MEDIA_AUTHENTICITY_CHECK: rank 13, score 0, epoch 68. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-media-proof.

## Where the code is

The Worker that serves this miner is `telegraph-s2-media-origin`. Its bundled modules are in `../../workers/telegraph-s2-media-origin/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/ccf380a66ecfde5f8220e20fd8aa83fe7f618a9c/s2/zk-media-proof.yaml.
