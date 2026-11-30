# Commons Forensic, Exact-Byte Publisher Edit Records

Registration `79314`, slug `zk-commonsforensic`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Fetches actual image, audio or video bytes and binds them to Wikimedia Commons catalogue checksums and human-authored file-page revisions. Reports specific publisher-declared edits, with verbatim evidence, artist attribution, licences and retrieval timestamps. Explicit retouching or creator-declared photomontage yields Likely manipulated; missing declarations, mismatches and unavailable sources yield Inconclusive. Serves MEDIA_FORENSIC_VERIFY. Mission fit: Conflict Intelligence, Consumer Platform (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-commonsforensic.margyn.workers.dev/forensic?media_url=https%3A%2F%2Fupload.wikimedia.org%2Fwikipedia%2Fcommons%2Fthumb%2F4%2F47%2FPNG_transparency_demonstration_1.png%2F280px-PNG_transparency_demonstration_1.png" 2. Expect HTTP 200 and JSON with fields as_of, cache, confidence, confidence_basis, findings, media_url. 3. Through Telegraph the node routes MEDIA_FORENSIC_VERIFY questions to this miner (registration 79314, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Public HTTPS media URL without credentials, fragment, custom port or IP literal; at most 4000 characters.

## Evidence

Registration 79314 (zk-commonsforensic) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: MEDIA_FORENSIC_VERIFY: rank 9, score 0.1311, epoch 87. The node counts 4 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, cache, confidence, confidence_basis, findings, media_url. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-commonsforensic.

## Where the code is

The Worker that serves this miner is `telegraph-s2-commonsforensic`. Its bundled modules are in `../../workers/telegraph-s2-commonsforensic/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/aa939ccdc15261be159408b9fe141ae3ef9345c1/s2/zk-commonsforensic.yaml.
