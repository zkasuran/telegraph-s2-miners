# Code and package security review

Registration `5066`, slug `zk-ghsapub`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Reviews code for vulnerabilities with CWE ids (injection, deserialization, SSRF, weak crypto, hard-coded secrets, XSS, path traversal) and counts the known vulnerabilities of a package version from OSV.dev with aliases counted once. Serves SECURITY_REVIEW. Mission fit: Exchange, Model Economy, Web3 Native and DeFi (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-answers.vercel.app/security-review?target=CVE-2023-38545" 2. Expect HTTP 200 and JSON with fields as_of, attribution, confidence, coverage, cross_check, finding_validation. 3. Through Telegraph the node routes SECURITY_REVIEW questions to this miner (registration 5066, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: testnet only, no production claims.

## Evidence

Registration 5066 (zk-ghsapub) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SECURITY_REVIEW: rank 11, score 0.0024, epoch 132. The node counts 221 requests served by this miner. Checked on 2026-12-06: the access link returns HTTP 200 with JSON fields as_of, attribution, confidence, coverage, cross_check, finding_validation. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-ghsapub.

## Where the code is

This miner is served by the shared answer service `telegraph-answers` (a Vercel function with one route per Intent). Its source is in `../../answers/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-s2-miners/b9f8a5c0a94996cefc03024fbded297b5965a556/answers/descriptors/zk-ghsapub.yaml.
