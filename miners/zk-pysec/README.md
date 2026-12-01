# CodeWire Published Python API Warnings

Registration `719190`, slug `zk-pysec`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-backed partial observations of module-level Python API call syntax, using eleven attributed Bandit 1.8.6 warning rules. Supports imported weak hash/cipher APIs, ECB mode and non-cryptographic random generators alongside existing deserialization, shell, eval/exec, tempfile and TLS warnings. Count means potential observed call-site weaknesses, never verified exploitable vulnerabilities. Serves SECURITY_REVIEW. Mission fit: Exchange, Model Economy, Web3 Native and DeFi (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-code.margyn.workers.dev/security-review?target=CVE-2023-38545" 2. Expect HTTP 200 and JSON with fields as_of, attribution, confidence, coverage, cross_check, finding_validation. 3. Through Telegraph the node routes SECURITY_REVIEW questions to this miner (registration 719190, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Complete target text; one review input, at most 20000 Unicode characters.

## Evidence

Registration 719190 (zk-pysec) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SECURITY_REVIEW: rank 30, score 0, epoch 68. The node counts 158 requests served by this miner. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, confidence, coverage, cross_check, finding_validation. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (SECURITY_REVIEW) was disqualified up to epoch 67 after the miner refused a question with security_review_unavailable. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-pysec.

## Where the code is

The Worker that serves this miner is `telegraph-code`. Its bundled modules are in `../../workers/telegraph-code/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/d62215813b57c49de23a2286e559b6623235e947/s2/zk-pysec.yaml.
