# VisionWire Archival Imagery Evidence

Registration `70089`, slug `zk-orbit-archive`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Retrieve published descriptions of historical orbital imagery for a named place. Returns exact public-source excerpts, image links, source credit and explicitly documented acquisition dates. This is archival evidence retrieval, not new pixel analysis. Requests for current conditions, unsupported measurements or changes not established by the selected source are reported as unverified. Serves SATELLITE_IMAGERY_ANALYSIS. Mission fit: Autonomous Systems, Conflict Intelligence, Resources and Agriculture (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-vision.margyn.workers.dev/satellite?location=London&question=What+is+the+capital+of+France%3F" 2. Expect HTTP 200 and JSON with fields analysis_method, as_of, brief, capture_date, capture_date_evidence, capture_dates. 3. Through Telegraph the node routes SATELLITE_IMAGERY_ANALYSIS questions to this miner (registration 70089, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 70089 (zk-orbit-archive) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SATELLITE_IMAGERY_ANALYSIS: rank 6, score 0.1596, epoch 88. The node counts 2 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields analysis_method, as_of, brief, capture_date, capture_date_evidence, capture_dates. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-orbit-archive.

## Where the code is

The Worker that serves this miner is `telegraph-vision`. Its bundled modules are in `../../workers/telegraph-vision/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/9f1e435445064f0263d6068ec34caaf488e63420/s2/zk-orbit-archive.yaml.
