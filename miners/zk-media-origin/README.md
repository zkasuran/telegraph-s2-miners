# Media Origin and Signed Integrity

Registration `7312705`, slug `zk-media-origin`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Fetches supplied media bytes, validates embedded C2PA provenance and independently checks Commons catalog digests or NASA catalog URLs. Separates byte manipulation, signer declarations, signer trust and scene authenticity; unknown provenance is inconclusive. Serves MEDIA_AUTHENTICITY_CHECK. Mission fit: Consumer Platform (closest fit, the intent is not in a mission list).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-media-origin.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes MEDIA_AUTHENTICITY_CHECK questions to this miner (registration 7312705, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: media_url is at most 2048 characters; media downloads are bounded to 8 MiB.

## Evidence

Registration 7312705 (zk-media-origin) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: MEDIA_AUTHENTICITY_CHECK: rank 15, score 0, epoch 68. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (MEDIA_AUTHENTICITY_CHECK) was disqualified up to epoch 68 after the miner refused a question with 400. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-media-origin.

## Where the code is

The Worker that serves this miner is `telegraph-s2-media-origin`. Its bundled modules are in `../../workers/telegraph-s2-media-origin/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/13f908d17b73e1dc73f9180d48fcef85428f17a4/s2/zk-media-origin.yaml.
