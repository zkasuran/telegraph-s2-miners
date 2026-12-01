# Verified Media Byte Evidence

Registration `74073`, slug `zk-byte-forensic`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Inspect actual public media bytes and exact publisher asset records, with no generated analysis. Reports SHA-256, file signature, container dimensions, JPEG markers and EXIF, PNG chunks and CRC, WebP chunks or top-level ISO BMFF boxes. Matching NASA Image Library assets also receive verbatim publisher descriptions with attribution. Serves MEDIA_FORENSIC_VERIFY. Mission fit: Conflict Intelligence, Consumer Platform (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-vision.margyn.workers.dev/media-forensic-source?media_url=https%3A%2F%2Fupload.wikimedia.org%2Fwikipedia%2Fcommons%2Fthumb%2F4%2F47%2FPNG_transparency_demonstration_1.png%2F280px-PNG_transparency_demonstration_1.png" 2. Expect HTTP 200 and JSON with fields analysis_method, as_of, confidence, confidence_basis, findings, intent. 3. Through Telegraph the node routes MEDIA_FORENSIC_VERIFY questions to this miner (registration 74073, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 74073 (zk-byte-forensic) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: MEDIA_FORENSIC_VERIFY: rank 16, score 0, epoch 73. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields analysis_method, as_of, confidence, confidence_basis, findings, intent. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (MEDIA_FORENSIC_VERIFY) was disqualified up to epoch 73 after the miner refused a question with an HTTP error. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-byte-forensic.

## Where the code is

The Worker that serves this miner is `telegraph-vision`. Its bundled modules are in `../../workers/telegraph-vision/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/424f52c4cf0a857059d2079f7e79a8e57a83df1e/s2/zk-byte-forensic.yaml.
