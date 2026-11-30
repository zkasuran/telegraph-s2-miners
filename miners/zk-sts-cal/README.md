# ZK Short-Sentence STS Calibration

Registration `73150773`, slug `zk-sts-cal`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Measures BGE-base-en-v1.5 CLS embedding cosine for two English short sentences and separately reports a monotone human-STS-calibrated estimate. Calibration is fitted to 100 public SNLI-derived STS Benchmark dev annotations, never benchmark-answer lookup or generated labels. Domain: English short sentences, at most 500 UTF-8 bytes each. Errors return no substitute score. Serves SEMANTIC_SIMILARITY. Mission fit: Legal (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-text.margyn.workers.dev/similarity-calibrated?text1=A+cat+sat+on+the+mat.&text2=A+feline+rested+on+the+rug." 2. Expect HTTP 200 and JSON with fields as_of, attribution, calibration_domain, calibration_method, calibration_sha256, calibration_training_pairs. 3. Through Telegraph the node routes SEMANTIC_SIMILARITY questions to this miner (registration 73150773, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Each sentence is limited to 500 UTF-8 bytes; no truncation. Each sentence is limited to 500 UTF-8 bytes; no truncation.

## Evidence

Registration 73150773 (zk-sts-cal) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SEMANTIC_SIMILARITY: rank 8, score 0.1384, epoch 87. Checked on 2026-11-30: the access link returns HTTP 200 with JSON fields as_of, attribution, calibration_domain, calibration_method, calibration_sha256, calibration_training_pairs. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-sts-cal.

## Where the code is

The Worker that serves this miner is `telegraph-text`. Its bundled modules are in `../../workers/telegraph-text/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/eebff9df1d6c8cfce5e47935c104d57172ba8a3b/s2/zk-sts-cal.yaml.
