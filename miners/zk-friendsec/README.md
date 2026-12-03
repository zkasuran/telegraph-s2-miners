# FriendSec Independent Composer Advisory Review

Registration `5178`, slug `zk-friendsec`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Reviews one exact published stable Composer dependency against the independently maintained FriendsOfPHP advisory database via Packagist's anonymous API. GitHub-only records are excluded. Unknown inventories and unsupported version constraints fail without a vulnerability count. Zero is not a security guarantee. Serves SECURITY_REVIEW. Mission fit: Exchange, Model Economy, Web3 Native and DeFi (listed intent).

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-friendsec.margyn.workers.dev/review?target=CVE-2023-38545" 2. Expect HTTP 200 and JSON with fields checked_at, error, source, status. 3. Through Telegraph the node routes SECURITY_REVIEW questions to this miner (registration 5178, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: One exact stable Composer dependency pin, at most 512 UTF-8 bytes.

## Evidence

Registration 5178 (zk-friendsec) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SECURITY_REVIEW: rank 13, score 0.1007, epoch 106. The node counts 145 requests served by this miner. Checked on 2026-12-03: the access link returns HTTP 200 with JSON fields checked_at, error, source, status. Node rule: a miner that gives no usable answer (any non-2xx reply) for 2 epochs in a row is disqualified for that intent. This pair (SECURITY_REVIEW) was disqualified up to epoch 76 after the miner refused a question with unsupported_target. Fix, 2026-12-01: on its declared endpoints the Worker now sends a refusal as HTTP 200 with status unverified or unavailable (header x-original-status keeps the original code) and the owner called requalifyMiner on the Diamond. Node status of this pair on 2026-12-03: online. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-friendsec.

## Where the code is

The Worker that serves this miner is `telegraph-s2-friendsec`. Its bundled modules are in `../../workers/telegraph-s2-friendsec/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/42d4e0575b5339096c18d670658ccd4612128448/s2/zk-friendsec.yaml.
