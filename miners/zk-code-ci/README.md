# Code Evidence CI

Registration `6054`, slug `zk-code-ci`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Read the reported result of one exact public GitHub Actions run or run attempt. Pass a plain HTTPS github.com OWNER/REPO/actions/runs/ID URL, optionally ending /attempts/N. No code is run by this miner. This checks the selected workflow only and does not prove a defect fix or all repository tests. Serves CODE_PATCH_VERIFY. Mission fit: Model Economy, Web3 Native and DeFi (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-code-evidence.margyn.workers.dev/patch?patch=https%3A%2F%2Fgithub.com%2Ftorvalds%2Flinux%2Factions%2Fruns%2F1" 2. Expect HTTP 200 and JSON with fields as_of, commit, conclusion, confidence, error, intent. 3. Through Telegraph the node routes CODE_PATCH_VERIFY questions to this miner (registration 6054, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: Input is limited to 512 UTF-8 bytes. At most 15 calls per hour for this descriptor. Both descriptors share a keyless GitHub API source.

## Evidence

Registration 6054 (zk-code-ci) is active on the Telegraph devnode since 2026-11-18, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: CODE_PATCH_VERIFY: rank 11, score 0.0724, epoch 104. Checked on 2026-12-02: the access link returns HTTP 200 with JSON fields as_of, commit, conclusion, confidence, error, intent. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (CODE_PATCH_VERIFY) was disqualified up to epoch 67 after the miner refused a question with invalid_input. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-03: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-code-ci.

## Where the code is

The Worker that serves this miner is `telegraph-s2-code-evidence`. Its bundled modules are in `../../workers/telegraph-s2-code-evidence/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/4184b788bc9845ca6b0787d8354c6ddcd90c9064/s2/zk-code-ci.yaml.
