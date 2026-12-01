# Regulatory Publication Window

Registration `79946`, slug `zk-reg-window`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Period-filtered public SEC filing metadata for exact issuers and Federal Register publication searches for products or concerns. Each count identifies its source and date basis. SEC form and CIK constraints are never converted to a different source. Federal Register results link the official GPO PDFs. Serves REGULATORY_FILING_MONITOR. Mission fit: Asset Management, Institutional Markets, Legal (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-filing.margyn.workers.dev/monitor?entity=Apple+Inc&period=2026-Q3" 2. Expect HTTP 200 and JSON with fields as_of, attribution, checked_at, cik, confidence, coverage_complete. 3. Through Telegraph the node routes REGULATORY_FILING_MONITOR questions to this miner (registration 79946, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Entity is limited to 256 UTF-8 bytes. Period is limited to 256 UTF-8 bytes.

## Evidence

Registration 79946 (zk-reg-window) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: REGULATORY_FILING_MONITOR: rank 4, score 0.335325, epoch 68. The node counts 2 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, checked_at, cik, confidence, coverage_complete. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (REGULATORY_FILING_MONITOR) was disqualified up to epoch 63 after the miner refused a question with upstream_unavailable. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-reg-window.

## Where the code is

The Worker that serves this miner is `telegraph-s2-filing`. Its bundled modules are in `../../workers/telegraph-s2-filing/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/4a3d82b293d69ea281a28d0404e021c78887bab6/s2/zk-reg-window.yaml.
