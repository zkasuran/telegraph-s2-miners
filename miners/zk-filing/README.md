# Filing Window

Registration `77131`, slug `zk-filing`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Keyless SEC filing counts for named issuers and explicit filing-date windows. Returns all matching form titles and live filing-metadata links with acceptance times and accession numbers. Reads SEC submissions and any intersecting history files; refuses incomplete coverage. Serves REGULATORY_FILING_MONITOR. Mission fit: Asset Management, Institutional Markets, Legal (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-filing.margyn.workers.dev/filings?entity=Apple+Inc&period=2026-Q3" 2. Expect HTTP 200 and JSON with fields as_of, attribution, checked_at, cik, confidence, coverage_complete. 3. Through Telegraph the node routes REGULATORY_FILING_MONITOR questions to this miner (registration 77131, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Entity and period are limited to 256 UTF-8 bytes each. Search windows are limited to ten years, three history files and 500 matching filings.

## Evidence

Registration 77131 (zk-filing) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: REGULATORY_FILING_MONITOR: rank 5, score 0.3339, epoch 68. The node counts 788 requests served by this miner. In the 24 hours to 2026-11-30 the node routed 1 calls to it and 1 succeeded. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, checked_at, cik, confidence, coverage_complete. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (REGULATORY_FILING_MONITOR) was disqualified up to epoch 63 after the miner refused a question with upstream_unavailable. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-filing.

## Where the code is

The Worker that serves this miner is `telegraph-s2-filing`. Its bundled modules are in `../../workers/telegraph-s2-filing/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/f4a671fa035354ef4920799282a451b0ce770dee/s2/zk-filing.yaml.
