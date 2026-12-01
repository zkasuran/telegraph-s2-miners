# PatchProof, Exact-Commit Public CI Verification

Registration `7312047`, slug `zk-patchproof`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Verifies the observed CI result of the requested public patch, with exact commit SHA, CI URL, source timestamps and evidence digests. Supports GitHub commit and pull request checks, GitHub Actions runs, CircleCI builds and GitLab pipelines. GitHub requests are best-effort under its keyless shared-IP hourly quota. Serves CODE_PATCH_VERIFY. Mission fit: Model Economy, Web3 Native and DeFi (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-patchproof.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes CODE_PATCH_VERIFY questions to this miner (registration 7312047, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 7312047 (zk-patchproof) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CODE_PATCH_VERIFY: rank 7, score 0.0011, epoch 67. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (CODE_PATCH_VERIFY) was disqualified up to epoch 64 after the miner refused a question with invalid_patch. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code). The owner then called requalifyMiner on the Diamond. Node status of this pair on 2026-12-01: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-patchproof.

## Where the code is

The Worker that serves this miner is `telegraph-s2-patchproof`. Its bundled modules are in `../../workers/telegraph-s2-patchproof/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/59a094a53bf300ddc7cb4177fd517400c48883b2/s2/zk-patchproof.yaml.
