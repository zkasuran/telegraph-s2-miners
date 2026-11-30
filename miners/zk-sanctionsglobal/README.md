# ZK Official Sanctions Name Match

Registration `731150`, slug `zk-sanctionsglobal`. Telegraph devnode (Ethereum Sepolia testnet). Wallet `0x8b22...5287`.

## What it does

Source-backed screening of complete published names, aliases, wallets and IMO identifiers against official US OFAC SDN and Non-SDN, UK FCDO, EU and Canadian autonomous lists. Order-independent bounded typo review, native canonical fields and explicit source freshness. Serves SANCTIONS_SCREENING_MATCH. Mission fit: Commodities, Conflict Intelligence, Exchange (listed intent). Known issue: The compiled sanctions data is older than an official list, so the miner answers 503 source_changed until it is rebuilt.

## How to run it

Prerequisites: none. The miner is a keyless public HTTPS service. 1. Call it: curl "https://telegraph-s2-sanctionsplus.margyn.workers.dev/" 2. Expect a JSON answer; the endpoint and parameters are in the descriptor. 3. Through Telegraph the node routes SANCTIONS_SCREENING_MATCH questions to this miner (registration 731150, minimum price 0.01 test USDC per request). Network: Ethereum Sepolia testnet. Cost: a direct call is free. Known limits: The compiled sanctions data is older than an official list, so the miner answers 503 source_changed until it is rebuilt.

## Evidence

Registration 731150 (zk-sanctionsglobal) is active on the Telegraph devnode since 2026-11-17, wallet 0x8b22...5287, Ethereum Sepolia testnet. Node scoring record: SANCTIONS_SCREENING_MATCH: rank 31, score 0, epoch 68. The node counts 15 requests served by this miner. Checked on 2026-11-30: the access link is the service index and returns HTTP 200. Descriptor and Worker code: https://github.com/zkasuran/telegraph-s2-miners/tree/main/miners/zk-sanctionsglobal.

## Where the code is

The Worker that serves this miner is `telegraph-s2-sanctionsplus`. Its bundled modules are in `../../workers/telegraph-s2-sanctionsplus/`.
`descriptor.yaml` in this folder is the node's record of the miner. The descriptor file the node registered is https://raw.githubusercontent.com/zkasuran/telegraph-catalog-miners/75f706fe110fe9d78fcbe6a44ffab6d9b2c823a1/s2/zk-sanctionsglobal.yaml.
