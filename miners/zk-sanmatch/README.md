# ZK Official Sanctions Match

Registration `731147`, slug `zk-sanmatch`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Screens names, aliases, wallet addresses and IMO numbers against complete official US OFAC SDN, Consolidated Non-SDN and UK FCDO lists, including UK-implemented UN designations. Returns explicit list-entry evidence and exact canonical fields. Version checks run every 15 minutes with a bounded 24-hour snapshot fallback; known changed lists produce an error until the source index is rebuilt. Serves SANCTIONS_SCREENING_MATCH. Mission fit: Commodities, Conflict Intelligence, Exchange (listed intent). Known issue: The compiled sanctions data is older than the official list, so the miner answers 503 source_changed until it is rebuilt.

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-sanmatch.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes SANCTIONS_SCREENING_MATCH questions to this miner (registration 731147, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: The compiled sanctions data is older than the official list, so the miner answers 503 source_changed until it is rebuilt.

## Evidence

Registration 731147 (zk-sanmatch) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SANCTIONS_SCREENING_MATCH: rank 24, score 0, epoch 68. The node counts 16 requests served by this miner. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-sanmatch.

## Where the code is

The Worker that serves this miner is `telegraph-s2-sanmatch`. Its bundled modules are in `../../workers/telegraph-s2-sanmatch/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/d7b0480ffb36273b52d233c869a6fbbb6b3222f4/s2/zk-sanmatch.yaml.
