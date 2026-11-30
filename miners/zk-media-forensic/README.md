# Media Evidence Forensic

Registration `70203`, slug `zk-media-forensic`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Keyless image provenance and signed-byte integrity checks using the C2PA Rust WASM SDK. Reads the supplied JPEG or PNG, verifies embedded signatures and hashes and extracts bounded EXIF/XMP declarations. An invalid signature, absent provenance or an untrusted signer does not establish a fake scene; those cases are inconclusive. Serves MEDIA_FORENSIC_VERIFY. Mission fit: Conflict Intelligence, Consumer Platform (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-media.margyn.workers.dev/forensic?media_url=https%3A%2F%2Fupload.wikimedia.org%2Fwikipedia%2Fcommons%2Fthumb%2F4%2F47%2FPNG_transparency_demonstration_1.png%2F280px-PNG_transparency_demonstration_1.png" 2. Expect HTTP 200 and JSON with fields as_of, confidence, confidence_basis, findings, scope, source. 3. Through Telegraph the node routes MEDIA_FORENSIC_VERIFY questions to this miner (registration 70203, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Direct HTTPS JPEG or PNG image, up to 1 MiB, on raw.githubusercontent.com, spec.c2pa.org, upload.wikimedia.org or images-assets.nasa.gov; no redirects.

## Evidence

Registration 70203 (zk-media-forensic) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: MEDIA_FORENSIC_VERIFY: rank 8, score 0.1376, epoch 87. The node counts 6 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, confidence, confidence_basis, findings, scope, source. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-media-forensic.

## Where the code is

The Worker that serves this miner is `telegraph-s2-media`. Its bundled modules are in `../../workers/telegraph-s2-media/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/9e3321137e046eae18a8dec7e77168a88ade8d54/s2/zk-media-forensic.yaml.
