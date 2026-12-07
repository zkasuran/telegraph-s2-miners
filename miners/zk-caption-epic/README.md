# Verified Published Image Captions

Registration `4897`, slug `zk-caption-epic`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Retrieve a published description for an exact public image in Wikimedia Commons, the NASA Image and Video Library or NASA EPIC natural/enhanced archives. Returns publisher text and provenance; no generated captions or inferred scene details. Unsupported images abstain. EPIC captions are brief camera-origin statements with the source observation time, not detailed alt text. Serves IMAGE_CAPTIONING. Mission fit: Autonomous Systems, Conflict Intelligence, Consumer Platform (listed intent). Known issue: The node lists IMAGE_CAPTIONING as offline on 2026-12-07.

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-vision.margyn.workers.dev/caption-source" 2. Expect HTTP 200 and JSON with fields analysis_method, as_of, caption, intent, media_url, reason_code. 3. Through Telegraph the node routes IMAGE_CAPTIONING questions to this miner (registration 4897, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: The node lists IMAGE_CAPTIONING as offline on 2026-12-07.

## Evidence

Registration 4897 (zk-caption-epic) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: IMAGE_CAPTIONING: rank 1, score 0.9956, epoch 138. Checked on 2026-12-07: the access link returns HTTP 200 with JSON fields analysis_method, as_of, caption, intent, media_url, reason_code. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (IMAGE_CAPTIONING) was disqualified up to epoch 68 after the miner refused a question with no_matching_licensed_description. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-08: offline. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-caption-epic.

## Where the code is

The Worker that serves this miner is `telegraph-vision`. Its bundled modules are in `../../workers/telegraph-vision/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/ec39373b4532a8b80dc8df93a97c04575e8ec13f/s2/zk-caption-epic.yaml.
